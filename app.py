from flask import Flask, jsonify, request
from flask_cors import CORS
import time

app = Flask(__name__)
CORS(app)


gpus_data = {
    "GTX 1050 Ti": {"brand": "NVIDIA", "vram": "4 GB", "tdp": 75, "tier": 0, "price_kgs": 8500, "base_clock": 1290, "games": {"CS2": [90, 50], "Cyberpunk 2077": [20, 5], "Apex Legends": [55, 30], "RDR 2": [25, 10]}},
    "GTX 1060": {"brand": "NVIDIA", "vram": "6 GB", "tdp": 120, "tier": 1, "price_kgs": 12000, "base_clock": 1708, "games": {"CS2": [140, 80], "Cyberpunk 2077": [35, 15], "Apex Legends": [85, 50], "RDR 2": [40, 25]}},
    "RX 580": {"brand": "AMD", "vram": "8 GB", "tdp": 185, "tier": 1, "price_kgs": 10500, "base_clock": 1340, "games": {"CS2": [130, 75], "Cyberpunk 2077": [32, 14], "Apex Legends": [80, 48], "RDR 2": [38, 22]}},
    "GTX 1660 Super": {"brand": "NVIDIA", "vram": "6 GB", "tdp": 125, "tier": 2, "price_kgs": 17000, "base_clock": 1530, "games": {"CS2": [200, 120], "Cyberpunk 2077": [50, 25], "Apex Legends": [120, 75], "RDR 2": [55, 35]}},
    "RTX 3060": {"brand": "NVIDIA", "vram": "12 GB", "tdp": 170, "tier": 3, "price_kgs": 28500, "base_clock": 1320, "games": {"CS2": [320, 210], "Cyberpunk 2077": [75, 45], "Apex Legends": [180, 120], "RDR 2": [80, 60]}},
    "RX 6600": {"brand": "AMD", "vram": "8 GB", "tdp": 132, "tier": 3, "price_kgs": 23000, "base_clock": 2044, "games": {"CS2": [300, 190], "Cyberpunk 2077": [70, 40], "Apex Legends": [170, 110], "RDR 2": [75, 55]}},
    "RTX 4060": {"brand": "NVIDIA", "vram": "8 GB", "tdp": 115, "tier": 3, "price_kgs": 33000, "base_clock": 1830, "games": {"CS2": [400, 270], "Cyberpunk 2077": [95, 65], "Apex Legends": [230, 160], "RDR 2": [100, 80]}},
    "RTX 4070": {"brand": "NVIDIA", "vram": "12 GB", "tdp": 200, "tier": 5, "price_kgs": 62000, "base_clock": 1920, "games": {"CS2": [550, 400], "Cyberpunk 2077": [135, 95], "Apex Legends": [300, 240], "RDR 2": [130, 100]}},
    "RX 7800 XT": {"brand": "AMD", "vram": "16 GB", "tdp": 263, "tier": 5, "price_kgs": 58000, "base_clock": 1295, "games": {"CS2": [530, 390], "Cyberpunk 2077": [130, 90], "Apex Legends": [280, 230], "RDR 2": [128, 98]}},
    "RTX 4080": {"brand": "NVIDIA", "vram": "16 GB", "tdp": 320, "tier": 7, "price_kgs": 110000, "base_clock": 2205, "games": {"CS2": [720, 580], "Cyberpunk 2077": [190, 140], "Apex Legends": [300, 300], "RDR 2": [165, 140]}},
    "RTX 4090": {"brand": "NVIDIA", "vram": "24 GB", "tdp": 450, "tier": 8, "price_kgs": 185000, "base_clock": 2235, "games": {"CS2": [800, 650], "Cyberpunk 2077": [220, 160], "Apex Legends": [300, 300], "RDR 2": [180, 150]}}
}

cpus_data = [
    {"name": "Intel Core i3-10100F", "brand": "Intel", "tdp": 65, "tier": 1},
    {"name": "Intel Core i5-12400F", "brand": "Intel", "tdp": 65, "tier": 3},
    {"name": "AMD Ryzen 5 5600X", "brand": "AMD", "tdp": 65, "tier": 3},
    {"name": "Intel Core i5-13600K", "brand": "Intel", "tdp": 125, "tier": 5},
    {"name": "Intel Core i7-14700K", "brand": "Intel", "tdp": 253, "tier": 7},
    {"name": "AMD Ryzen 7 7800X3D", "brand": "AMD", "tdp": 120, "tier": 8}
]

def generate_thermal_data(gpu):
    data, temp, clock = [], 35.0, gpu["base_clock"]
    for i in range(30):
        if i < 10: temp += (gpu["tdp"] / 100) * 2.0
        elif i < 20: temp += (gpu["tdp"] / 100) * 0.8
        else: temp += 0.1
        is_throttling = temp > 85.0
        if is_throttling: clock = max(clock * 0.6, clock - ((temp - 85.0) * 45))
        data.append({"second": i, "temp": round(temp, 1), "clock": int(clock), "throttling": is_throttling})
    return data

@app.route('/api/hardware', methods=['GET'])
def get_hardware():
    return jsonify({
        "gpus": [{"name": k, "brand": v["brand"], "vram": v["vram"], "price": v["price_kgs"], "tdp": v["tdp"]} for k, v in gpus_data.items()],
        "cpus": [{"name": c["name"], "brand": c["brand"]} for c in cpus_data]
    })

@app.route('/api/benchmark/custom', methods=['POST'])
def get_custom_benchmark():
    time.sleep(0.4) 
    data = request.json
    gpu = gpus_data.get(data.get('gpu'))
    cpu = next((c for c in cpus_data if c["name"] == data.get('cpu')), None)
    
    if not gpu or not cpu: return jsonify({"error": "Компоненты не найдены"}), 404

    bottleneck = max(0, min((gpu["tier"] - cpu["tier"]) * 12, 100))
    multiplier = 1.0 - (bottleneck / 100)
    ram = int(data.get('ram', 16))
    ram_penalty = 0.6 if ram <= 8 else (0.85 if ram <= 16 else 1.0)

    res = {"system": {"power": gpu["tdp"] + cpu["tdp"] + 100, "bottleneck": bottleneck}, "thermal": generate_thermal_data(gpu), "games": []}
    
    for title, fps in gpu["games"].items():
        avg_1080 = int(fps[0] * multiplier)
        res["games"].append({
            "title": title,
            "1080p": {"avg": avg_1080, "low": int(avg_1080 * 0.7 * ram_penalty)}
        })
    return jsonify(res)

if __name__ == '__main__':
    app.run(debug=True, port=5000)