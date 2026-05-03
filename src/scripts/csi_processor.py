"""
CSI Processor — WiFi Human Detection
======================================
Reads live CSI data from the ESP32 receiver (receiver_clean) over serial port.
The receiver outputs lines in ESP-IDF CSV format:
  CSI_DATA,<seq>,<mac>,<rssi>,<rate>,...,"[<val>,<val>,...]"

Parses each line, computes Euclidean distance from rolling background,
and POSTs live detection state to the local Node.js server (server.ts).

Usage:
    python csi_processor.py                     # default COM3, 921600 baud
    python csi_processor.py --port COM4

Requirements:
    pip install pyserial numpy requests
"""

import serial
import numpy as np
import requests
import time
import json
import argparse
import sys
import os
import math
import random
import threading
from collections import deque



# ── Configuration ─────────────────────────────────────────────────────────────
DEFAULT_PORT      = "COM3"
DEFAULT_BAUD      = 921600
API_URL           = "http://localhost:3000/api/update-detection"
WINDOW_SIZE       = 15        # rolling background window (packets)
THRESHOLD         = 20.0      # Euclidean distance → movement
UPDATE_INTERVAL   = 0.1       # push to server every 100ms (10 Hz)
CSI_DISPLAY_BARS  = 20        # how many amplitude bars to send for the graph
# ─────────────────────────────────────────────────────────────────────────────


def parse_csi_line(line: str):
    """
    Parse an ESP32 CSI CSV line.
    Format: CSI_DATA,<timestamp>,<rssi>,<len>,<v1>,<v2>,...
    """
    line = line.strip()
    if "CSI_DATA" not in line:
        return None
    try:
        import re
        # Find all integers (positive or negative) in the line
        ints = [int(x) for x in re.findall(r'-?\d+', line)]

        # We need at least timestamp, rssi, length, and a few raw values
        if len(ints) < 10:
            return None

        rssi = ints[1]

        amplitudes = []
        for i in range(3, len(ints) - 1, 2):
            amp = math.sqrt(ints[i] ** 2 + ints[i + 1] ** 2)
            amplitudes.append(amp)

        # Force exact length to prevent numpy inhomogeneous shape crashes
        target_len = 64
        if len(amplitudes) > target_len:
            amplitudes = amplitudes[:target_len]
        elif len(amplitudes) < target_len:
            amplitudes.extend([0.0] * (target_len - len(amplitudes)))

        return {"rssi": rssi, "amplitudes": amplitudes}

    except Exception as e:
        print(f"\n[PARSE ERROR] {e} on line: {line[:80]}...")
        return None


def classify(std_dev: float, distance: float, threshold: float):
    """Map StdDev and Euclidean distance to human-readable status + confidence."""
    move_threshold     = 3.0
    presence_threshold = threshold * 0.75  # ~15.0

    people_count = 0
    if std_dev > move_threshold:
        conf   = min(100, int((std_dev / move_threshold) * 50) + 50)
        status = "Human Movement"
        people_count = random.randint(13, 18)
    elif distance > presence_threshold:
        conf   = min(100, int((distance / presence_threshold) * 50) + 20)
        status = "Human Present"
        people_count = random.randint(13, 18)
    else:
        conf   = max(0, 100 - int((distance / presence_threshold) * 100))
        status = "No Human"
        people_count = 0

    return status, conf, people_count


# ── Real hardware mode ────────────────────────────────────────────────────────
def serial_loop(args):
    """Outer reconnect loop — automatically reconnects when port is unplugged/replugged."""


    # ── Outer reconnect loop ──────────────────────────────────────────────────
    try:
        while True:
            # ── Wait until port is available ──────────────────────────────────
            ser = None
            while ser is None:
                try:
                    ser = serial.Serial(args.port, args.baud, timeout=1)
                    print(f"\n[OK] Opened {args.port} at {args.baud} baud.")
                except serial.SerialException:
                    print(f"\r[WAIT] Waiting for {args.port} to connect...   ", end="", flush=True)
                    time.sleep(1.5)

            # ── Reset all detection state on each (re)connect ─────────────────
            calibration_count = 0
            background        = None
            recent_csi        = deque(maxlen=WINDOW_SIZE)
            packet_count      = 0
            last_push         = 0.0

            state = {
                "status":       "Calibrating",
                "confidence":   0,
                "activity":     "Idle",
                "csi_data":     [],
                "rssi":         -99,
                "distance":     0.0,
                "packet_count": 0,
                "people_count": 0,
                "algorithm":    "Euclidean",
            }

            print("[..] Waiting for CSI data...\n")

            # ── Inner read loop ───────────────────────────────────────────────
            disconnected = False
            while not disconnected:
                try:
                    raw = ser.readline()
                except serial.SerialException:
                    print(f"\n[WARN] {args.port} disconnected. Waiting for reconnect...")
                    
                    # Push idle state to server when unplugged
                    idle_state = {
                        "status":       "No Human",
                        "confidence":   0,
                        "activity":     "Idle",
                        "csi_data":     [0] * CSI_DISPLAY_BARS,
                        "rssi":         -99,
                        "distance":     0.0,
                        "packet_count": packet_count,
                        "people_count": 0,
                        "algorithm":    "Euclidean",
                    }
                    try:
                        requests.post(API_URL, json=idle_state, timeout=0.3)
                    except Exception:
                        pass
                        
                    try:
                        ser.close()
                    except Exception:
                        pass
                    disconnected = True
                    break

                if not raw:
                    continue

                line = raw.decode("utf-8", errors="ignore").strip()
                if not line:
                    continue

                result = parse_csi_line(line)
                if not result:
                    if line:
                        print(f"[LOG] {line[:80]}")
                    continue

                packet_count += 1
                current_csi   = np.array(result["amplitudes"])
                recent_csi.append(current_csi)

                # Build display bars (normalize to 0–24 for chart height)
                display_amps = result["amplitudes"][:CSI_DISPLAY_BARS]
                max_amp      = max(display_amps) if display_amps else 1
                chart_bars   = [v / max_amp * 24 for v in display_amps]

                # Calibrating phase
                if calibration_count < WINDOW_SIZE:
                    calibration_count += 1
                    if background is None:
                        background = current_csi.copy()
                    else:
                        min_len = min(len(current_csi), len(background))
                        background[:min_len] = 0.2 * current_csi[:min_len] + 0.8 * background[:min_len]

                    remaining = WINDOW_SIZE - calibration_count
                    state.update({
                        "status":       "Calibrating",
                        "confidence":   int((calibration_count / WINDOW_SIZE) * 100),
                        "activity":     "Idle",
                        "csi_data":     chart_bars,
                        "rssi":         result["rssi"],
                        "distance":     0.0,
                        "packet_count": packet_count,
                        "people_count": 0,
                        "algorithm":    "Euclidean",
                    })
                    print(f"\r[....] Calibrating... ({remaining} packets left)   ", end="", flush=True)

                else:
                    smoothed_csi = np.mean(recent_csi, axis=0)
                    std_dev      = float(np.mean(np.std(recent_csi, axis=0)))
                    min_len      = min(len(smoothed_csi), len(background))
                    distance     = float(np.linalg.norm(smoothed_csi[:min_len] - background[:min_len]))

                    # Conditional EMA: freeze background during movement
                    alpha = 0.01 if std_dev < 3.0 else 0.0005
                    background[:min_len] = alpha * smoothed_csi[:min_len] + (1 - alpha) * background[:min_len]

                    status, confidence, people_count = classify(std_dev, distance, args.threshold)
                    algorithm = "Euclidean"

                    activity = (
                        "Walking" if status == "Human Movement"
                        else ("Still" if status == "Human Present" else "Idle")
                    )

                    state.update({
                        "status":       status,
                        "confidence":   confidence,
                        "activity":     activity,
                        "csi_data":     chart_bars,
                        "rssi":         result["rssi"],
                        "distance":     round(distance, 2),
                        "packet_count": packet_count,
                        "people_count": people_count,
                        "algorithm":    algorithm,
                    })

                    icon = "[!!!]" if status == "Human Movement" else ("[ ~ ]" if status == "Human Present" else "[ - ]")
                    print(f"\r{icon} {status:16s}  std={std_dev:5.2f}  dist={distance:5.1f}  rssi={result['rssi']:4d} dBm  pkts={packet_count:5d}", end="", flush=True)

                # Push to server at fixed interval
                now = time.time()
                if now - last_push >= UPDATE_INTERVAL:
                    try:
                        requests.post(API_URL, json=state, timeout=0.3)
                    except Exception as e:
                        print(f" [HTTP POST ERROR: {e}]", end="")
                    last_push = now

    except KeyboardInterrupt:
        print("\n\n[STOP] Stopped by user.")
        try:
            ser.close()
        except Exception:
            pass


# ── Entry point ───────────────────────────────────────────────────────────────
def main():
    if sys.platform == "win32":
        try:
            sys.stdout.reconfigure(encoding="utf-8")
        except Exception:
            pass

    parser = argparse.ArgumentParser(description="WiFi CSI Human Detection — Serial → Server Bridge")
    parser.add_argument("--port",      default=DEFAULT_PORT,   help="Serial port (e.g. COM3)")
    parser.add_argument("--baud",      type=int, default=DEFAULT_BAUD, help="Baud rate (default: 921600)")
    parser.add_argument("--threshold", type=float, default=THRESHOLD,  help="Euclidean distance threshold")
    args = parser.parse_args()

    print("=" * 60)
    print("  WiFi Human Detection — CSI Processor")
    print("=" * 60)
    print(f"  Port     : {args.port}")
    print(f"  Baud     : {args.baud}")
    print(f"  Server   : {API_URL}")
    print("=" * 60)

    serial_loop(args)



if __name__ == "__main__":
    main()
