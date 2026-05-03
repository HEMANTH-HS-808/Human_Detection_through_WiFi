/*
 * ESP32 Wi-Fi CSI Receiver
 *
 * Captures real Channel State Information (CSI) from incoming Wi-Fi packets
 * sent by ESP32_Transmitter and streams the parsed subcarrier amplitudes
 * over Serial (921600 baud) in CSV format:
 *
 *   CSI_DATA,<timestamp_ms>,<rssi>,<len>,<s0_real>,<s0_imag>,...
 *
 * Compatible with csi_processor.py Euclidean-distance movement detector.
 *
 * Requirements:
 *   - ESP-IDF / Arduino-ESP32 with Wi-Fi CSI support enabled
 *   - Partition scheme with at least 4 MB flash
 *   - Both boards on the same channel / SSID
 */

#include <Arduino.h>
#include "esp_wifi.h"
#include "esp_event.h"
#include "nvs_flash.h"

// ── Configuration ────────────────────────────────────────────────────────────
#define WIFI_SSID      "CSI_NET"        // Must match transmitter AP
#define WIFI_CHANNEL   1                // Must match transmitter channel
#define SERIAL_BAUD    921600
// ─────────────────────────────────────────────────────────────────────────────

static void csi_callback(void *ctx, wifi_csi_info_t *data) {
    if (!data || !data->buf) return;

    const wifi_pkt_rx_ctrl_t &rx = data->rx_ctrl;
    uint32_t ts = (uint32_t)millis();
    int8_t  rssi = rx.rssi;
    uint16_t len  = data->len;          // bytes: 2 bytes per subcarrier (re + im)

    // Header
    Serial.printf("CSI_DATA,%u,%d,%u", ts, rssi, len);

    // Subcarrier pairs  [real, imag] stored as consecutive int8_t bytes
    int num_pairs = len / 2;
    for (int i = 0; i < num_pairs; i++) {
        int8_t re = (int8_t)data->buf[2 * i];
        int8_t im = (int8_t)data->buf[2 * i + 1];
        Serial.printf(",%d,%d", re, im);
    }

    Serial.println();
}

static void wifi_event_handler(void *arg, esp_event_base_t base,
                               int32_t id, void *data) {
    if (base == WIFI_EVENT && id == WIFI_EVENT_STA_START) {
        esp_wifi_connect();
    } else if (base == WIFI_EVENT && id == WIFI_EVENT_STA_DISCONNECTED) {
        esp_wifi_connect();   // auto-reconnect
    }
}

void setup() {
    Serial.begin(SERIAL_BAUD);
    delay(500);
    Serial.println("\n--- ESP32 CSI Receiver (LIVE MODE) ---");

    // NVS & event loop (required by Wi-Fi stack)
    nvs_flash_init();
    esp_event_loop_create_default();

    // Wi-Fi init in station mode
    wifi_init_config_t cfg = WIFI_INIT_CONFIG_DEFAULT();
    esp_wifi_init(&cfg);

    esp_event_handler_instance_register(WIFI_EVENT, ESP_EVENT_ANY_ID,
                                        wifi_event_handler, NULL, NULL);

    esp_wifi_set_mode(WIFI_MODE_STA);

    wifi_config_t sta_cfg = {};
    strncpy((char *)sta_cfg.sta.ssid,     WIFI_SSID, sizeof(sta_cfg.sta.ssid));
    strncpy((char *)sta_cfg.sta.password, "",         sizeof(sta_cfg.sta.password));
    sta_cfg.sta.channel = WIFI_CHANNEL;
    esp_wifi_set_config(WIFI_IF_STA, &sta_cfg);

    esp_wifi_start();

    // Enable CSI collection
    wifi_csi_config_t csi_cfg = {};
    csi_cfg.lltf_en           = true;
    csi_cfg.htltf_en          = true;
    csi_cfg.stbc_htltf2_en    = true;
    csi_cfg.ltf_merge_en      = true;
    csi_cfg.channel_filter_en = false;
    csi_cfg.manu_scale        = false;
    esp_wifi_set_csi_config(&csi_cfg);
    esp_wifi_set_csi_rx_cb(csi_callback, NULL);
    esp_wifi_set_csi(true);

    Serial.println("CSI capture active — waiting for packets from transmitter...");
}

void loop() {
    // All work is done in the CSI callback; nothing to poll here.
    delay(100);
}