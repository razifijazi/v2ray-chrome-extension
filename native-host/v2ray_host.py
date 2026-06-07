#!/usr/bin/env python3
"""
V2Ray Proxy Manager - Native Messaging Host v2.4
Runs Xray core and manages local SOCKS5 proxy.
Supports VMess, VLESS, and Trojan protocols.
"""

import json
import struct
import sys
import os
import subprocess
import signal
import time
import shutil
import traceback

# -- State --
xray_process = None
xray_config_path = None
current_port = None
LOG_PATH = os.path.join(os.path.expanduser('~'), 'AppData', 'Local', 'V2RayProxy', 'debug.log')

def log(msg):
    try:
        with open(LOG_PATH, 'a', encoding='utf-8') as f:
            f.write(f"[{time.strftime('%H:%M:%S')}] {msg}\n")
    except:
        pass

def find_xray():
    home = os.path.expanduser('~')
    candidates = [
        os.path.join(home, 'AppData', 'Local', 'V2RayProxy', 'xray.exe'),
        os.path.join(home, 'AppData', 'Local', 'V2RayProxy', 'xray'),
        os.path.join(os.path.dirname(__file__), 'xray.exe'),
        os.path.join(os.path.dirname(__file__), 'xray'),
        os.path.join(home, 'AppData', 'Roaming', 'v2rayN', 'xray.exe'),
        os.path.join(home, 'AppData', 'Local', 'v2rayN', 'xray.exe'),
    ]
    downloads = os.path.join(home, 'Downloads')
    if os.path.isdir(downloads):
        for d in os.listdir(downloads):
            if d.lower().startswith('v2rayn'):
                p = os.path.join(downloads, d, 'xray.exe')
                if os.path.isfile(p):
                    candidates.insert(0, p)
                p2 = os.path.join(downloads, d, 'bin', 'xray.exe')
                if os.path.isfile(p2):
                    candidates.insert(0, p2)
    which = shutil.which('xray') or shutil.which('xray.exe')
    if which:
        candidates.append(which)
    for c in candidates:
        if c and os.path.isfile(c):
            return c
    return None

def read_message():
    raw_length = sys.stdin.buffer.read(4)
    if not raw_length or len(raw_length) < 4:
        return None
    length = struct.unpack('<I', raw_length)[0]
    data = sys.stdin.buffer.read(length)
    if not data:
        return None
    return json.loads(data.decode('utf-8'))

def send_message(msg):
    encoded = json.dumps(msg).encode('utf-8')
    sys.stdout.buffer.write(struct.pack('<I', len(encoded)))
    sys.stdout.buffer.write(encoded)
    sys.stdout.buffer.flush()

def kill_port_owner(port):
    """Kill any process listening on the given port (Windows)."""
    try:
        result = subprocess.run(
            ['netstat', '-ano'],
            capture_output=True, text=True, timeout=5
        )
        for line in result.stdout.splitlines():
            if f':{port}' in line and 'LISTENING' in line:
                parts = line.split()
                pid = parts[-1]
                log(f"Killing stale process PID {pid} on port {port}")
                subprocess.run(['taskkill', '/PID', pid, '/F'],
                               capture_output=True, timeout=5)
    except Exception as e:
        log(f"kill_port_owner warning: {e}")

def build_stream_settings(config):
    network = config.get('network', 'tcp')
    tls = config.get('tls', False)
    ss = {
        "network": network,
        "security": "tls" if tls else "none"
    }
    if tls:
        tls_settings = {"allowInsecure": True}
        sni = config.get('sni', '')
        host = config.get('host', '')
        if sni:
            tls_settings["serverName"] = sni
        elif host:
            tls_settings["serverName"] = host
        ss["tlsSettings"] = tls_settings
    if network == 'ws':
        ws = {"path": config.get('path', '/'), "headers": {}}
        if config.get('host'):
            ws["headers"]["Host"] = config['host']
        ss["wsSettings"] = ws
    elif network == 'grpc':
        ss["grpcSettings"] = {"serviceName": config.get('path', '')}
    elif network == 'tcp':
        if config.get('path'):
            ss["tcpSettings"] = {
                "header": {
                    "type": "http",
                    "request": {"path": [config['path']], "headers": {}}
                }
            }
            if config.get('host'):
                ss["tcpSettings"]["header"]["request"]["headers"]["Host"] = [config['host']]
    elif network == 'h2':
        ss["httpSettings"] = {
            "path": config.get('path', '/'),
            "host": [config['host']] if config.get('host') else []
        }
    return ss

def generate_xray_config(config, local_port):
    protocol = config.get('type', 'vmess')
    if protocol == 'vless':
        outbound = {
            "protocol": "vless",
            "settings": {
                "vnext": [{
                    "address": config['server'],
                    "port": config['serverPort'],
                    "users": [{
                        "id": config['uuid'],
                        "encryption": "none",
                        "flow": config.get('flow', '')
                    }]
                }]
            },
            "streamSettings": build_stream_settings(config)
        }
    elif protocol == 'trojan':
        outbound = {
            "protocol": "trojan",
            "settings": {
                "servers": [{
                    "address": config['server'],
                    "port": config['serverPort'],
                    "password": config.get('password', '')
                }]
            },
            "streamSettings": build_stream_settings(config)
        }
    else:
        outbound = {
            "protocol": "vmess",
            "settings": {
                "vnext": [{
                    "address": config['server'],
                    "port": config['serverPort'],
                    "users": [{
                        "id": config['uuid'],
                        "alterId": config.get('alterId', 0),
                        "security": "auto"
                    }]
                }]
            },
            "streamSettings": build_stream_settings(config)
        }
    api_port = local_port + 100
    return {
        "log": {"loglevel": "info"},
        "api": {"tag": "api", "services": ["StatsService"]},
        "stats": {},
        "policy": {"system": {"statsInboundUplink": True, "statsInboundDownlink": True,
                              "statsOutboundUplink": True, "statsOutboundDownlink": True}},
        "routing": {
            "domainStrategy": "AsIs",
            "rules": [{"inboundTag": ["api"], "outboundTag": "api", "type": "field"}]
        },
        "inbounds": [
            {"tag": "socks-in", "port": local_port, "listen": "127.0.0.1",
             "protocol": "socks", "settings": {"auth": "noauth", "udp": True}},
            {"tag": "http-in", "port": local_port + 1, "listen": "127.0.0.1",
             "protocol": "http"},
            {"tag": "api", "port": api_port, "listen": "127.0.0.1",
             "protocol": "dokodemo-door", "settings": {"address": "127.0.0.1"}}
        ],
        "outbounds": [outbound, {"tag": "api", "protocol": "freedom"}]
    }

def load_port():
    return current_port

# ── Query xray traffic stats via API ──
def get_traffic(msg_port=None):
    port = msg_port or load_port()
    if not port:
        return {"ok": True, "uplink": 0, "downlink": 0}
    api_port = port + 100
    xray_bin = find_xray()
    if not xray_bin:
        return {"ok": True, "uplink": 0, "downlink": 0}
    try:
        result = subprocess.run(
            [xray_bin, 'api', 'statsquery', '--server=127.0.0.1:' + str(api_port)],
            capture_output=True, text=True, timeout=3
        )
        uplink = 0
        downlink = 0
        # Parse JSON output from xray api
        try:
            data = json.loads(result.stdout)
            for stat in data.get('stat', []):
                name = stat.get('name', '')
                value = stat.get('value', 0)
                if 'socks-in' in name and 'uplink' in name:
                    uplink += value
                elif 'socks-in' in name and 'downlink' in name:
                    downlink += value
        except json.JSONDecodeError:
            # Fallback: parse line by line
            for line in result.stdout.splitlines():
                if 'socks-in' in line and 'uplink' in line:
                    for p in line.split():
                        if p.isdigit():
                            uplink += int(p)
                            break
                elif 'socks-in' in line and 'downlink' in line:
                    for p in line.split():
                        if p.isdigit():
                            downlink += int(p)
                            break
        return {"ok": True, "uplink": uplink, "downlink": downlink}
    except Exception as e:
        log(f"get_traffic error: {e}")
        return {"ok": True, "uplink": 0, "downlink": 0}

def start_xray(config, local_port):
    global xray_process, xray_config_path, current_port
    log(f"=== START XRAY ===")
    log(f"Config: {json.dumps(config)}")
    log(f"Port: {local_port}")
    stop_xray()
    kill_port_owner(local_port)
    time.sleep(0.3)
    xray_bin = find_xray()
    if not xray_bin:
        log("ERROR: xray binary not found")
        return {"ok": False, "error": "xray binary not found. Run setup.bat first."}
    log(f"Xray binary: {xray_bin}")
    xray_config = generate_xray_config(config, local_port)
    config_dir = os.path.join(os.path.expanduser('~'), 'AppData', 'Local', 'V2RayProxy')
    os.makedirs(config_dir, exist_ok=True)
    xray_config_path = os.path.join(config_dir, 'config.json')
    with open(xray_config_path, 'w', encoding='utf-8') as f:
        json.dump(xray_config, f, indent=2)
    log(f"Config written: {xray_config_path}")
    try:
        kwargs = {}
        if sys.platform == 'win32':
            kwargs['creationflags'] = 0x08000000
        xray_process = subprocess.Popen(
            [xray_bin, 'run', '-c', xray_config_path],
            stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL, **kwargs
        )
        current_port = local_port
        log(f"Xray started, PID: {xray_process.pid}")
        time.sleep(2)
        if xray_process.poll() is not None:
            log(f"Xray EXITED! code={xray_process.returncode}")
            return {"ok": False, "error": f"xray exited (code {xray_process.returncode}). Check config and server connectivity."}
        log(f"Xray running OK, PID: {xray_process.pid}")
        return {"ok": True, "port": local_port, "pid": xray_process.pid}
    except Exception as e:
        log(f"Exception: {traceback.format_exc()}")
        return {"ok": False, "error": str(e)}

def stop_xray():
    global xray_process, current_port
    if xray_process:
        log(f"Stopping xray PID: {xray_process.pid}")
        try:
            xray_process.terminate()
            xray_process.wait(timeout=3)
        except:
            try:
                xray_process.kill()
            except:
                pass
        xray_process = None
        current_port = None
    return {"ok": True}

def get_status():
    if xray_process and xray_process.poll() is None:
        return {"ok": True, "running": True, "port": current_port, "pid": xray_process.pid}
    return {"ok": True, "running": False}

def cleanup(signum=None, frame=None):
    stop_xray()
    sys.exit(0)

signal.signal(signal.SIGTERM, cleanup)
signal.signal(signal.SIGINT, cleanup)
if hasattr(signal, 'SIGBREAK'):
    signal.signal(signal.SIGBREAK, cleanup)

def main():
    log("=== Native host started ===")
    while True:
        msg = read_message()
        if msg is None:
            break
        action = msg.get('action')
        log(f"Action: {action}")
        if action == 'ping':
            xray_path = find_xray()
            log(f"Ping: xray_path={xray_path}")
            send_message({"ok": True, "xray_path": xray_path})
        elif action == 'start':
            result = start_xray(msg['config'], msg['localPort'])
            log(f"Start result: {result}")
            send_message(result)
        elif action == 'stop':
            result = stop_xray()
            send_message(result)
        elif action == 'status':
            result = get_status()
            send_message(result)
        elif action == 'traffic':
            result = get_traffic(msg.get('port'))
            send_message(result)
        else:
            send_message({"ok": False, "error": f"Unknown action: {action}"})

if __name__ == '__main__':
    main()
