<div align="center">
  <h1>📡 WiFiSense AI</h1>
  <p><strong>Through-Wall Human Detection & Presence Analytics via Wi-Fi CSI</strong></p>
</div>

---

## 📖 Overview

**WiFiSense AI** is an advanced hardware-software integration that utilizes standard Wi-Fi Channel State Information (CSI) to detect human movement and presence without the use of cameras, wearables, or specialized radar equipment. 

By analyzing the minute subcarrier amplitude fluctuations caused by human bodies interacting with ambient RF signals, the system provides high-fidelity, real-time spatial awareness.

### 🌟 Key Features
* **Through-Wall Detection:** Penetrates standard interior walls using 2.4 GHz 802.11 Wi-Fi signals.
* **Euclidean Distance Classifier:** Accurately distinguishes between "Idle", "Human Present", and "Human Movement" states by comparing live CSI waveforms against a rolling environmental baseline.
* **Crowd Estimation:** Approximates the number of people within the detection radius based on signal variance and multi-path disruption.
* **Live Telemetry Dashboard:** A stunning, low-latency React HUD that visualizes raw subcarrier waveforms, signal quality (RSSI), and Euclidean distance metrics in real-time.

---

## 🏗️ System Architecture

The project consists of three distinct layers working in unison:

### 1. Hardware Edge (ESP32 Firmware)
* **Transmitter (`ESP32_Transmitter.ino`):** Broadcasts continuous UDP packets at 50Hz to flood the environment with a predictable RF baseline.
* **Receiver (`ESP32_Receiver.ino`):** Operates in station mode, extracting raw CSI subcarrier data (real and imaginary pairs) from the transmitter's packets and streaming it via high-speed serial.

### 2. Processing Pipeline (Python Bridge)
* **`csi_processor_main.py`:** Reads the raw serial stream, calculates subcarrier amplitudes, and applies a Euclidean distance algorithm against a dynamic background model to classify movement. It pushes JSON state updates to the backend at 10Hz.

### 3. Full-Stack Web Application (Node.js + React)
* **Backend (`server.ts`):** An Express & WebSocket server that receives HTTP POST requests from the Python bridge and broadcasts live telemetry to all connected web clients.
* **Frontend (Vite + React):** A modern, glassmorphic UI displaying the 3D environment, live waveform charts, signal metrics, and confidence intervals.

---

## 🚀 Quick Start Guide

### Prerequisites
* 2× ESP32 microcontrollers (ESP32-S3 recommended)
* Node.js (v18+)
* Python 3.9+ with `pyserial`, `numpy`, and `requests`

### 1. Flash the Hardware
1. Upload `ESP32_Transmitter.ino` to the first board. Ensure it is powered.
2. Upload `ESP32_Receiver.ino` to the second board and connect it via USB to your host machine.

### 2. Start the Application
Install dependencies and launch the backend/frontend servers concurrently:
```bash
npm install
npm run dev
```

### 3. Initialize the CSI Processor
In a new terminal, launch the Python processing engine (it will automatically detect the COM port and begin streaming data to the dashboard):
```bash
python src/scripts/csi_processor_main.py
```

### 4. View the Dashboard
Open your browser and navigate to `http://localhost:5173`. The system will take a few seconds to calibrate the environmental baseline before live detection begins.

---
*Built with React, Vite, Node.js, Python, and ESP-IDF.*
