# V2Ray Proxy Manager v2.4

Chrome extension untuk manage V2Ray proxy (VMess, VLESS, Trojan). Setiap Chrome profile bisa punya IP berbeda via server berbeda.

## Features

- ✅ Paste `vmess://`, `vless://`, `trojan://` langsung connect
- ✅ Multi-profile: setiap Chrome profile = IP beda
- ✅ SOCKS5 proxy lokal per profile
- ✅ Auto-save profiles
- ✅ 1 klik connect/disconnect
- ✅ **Connect button** langsung dari Profiles tab
- ✅ **Traffic monitor** (upload/download real-time)
- ✅ Auto-kill stale xray process (anti port conflict)
- ✅ Self-signed TLS support (allowInsecure)

## Screenshots

```
┌──────────────────────────────────────┐
│  ● V2Ray Proxy Manager          OFF  │
│──────────────────────────────────────│
│  [Connect]  [Profiles]              │
│──────────────────────────────────────│
│  Paste VMess / VLESS / Trojan Link   │
│  ┌────────────────────────────────┐  │
│  │ vmess://ew0KICAidiI6ICIyIi...  │  │
│  └────────────────────────────────┘  │
│  Name: xxx     Server: x.x.x        │
│                                      │
│  Local SOCKS5 Port                   │
│  ┌────────────────────────────────┐  │
│  │ 10801                          │  │
│  └────────────────────────────────┘  │
│                                      │
│  ┌──────────────┐ ┌──────────────┐  │
│  │+ Add to Prof.│ │   Connect    │  │
│  └──────────────┘ └──────────────┘  │
│                                      │
│  ┌────────────────────────────────┐  │
│  │  Upload       │    Download    │  │
│  │   474 B       │    4.7 KB     │  │
│  │   120 B/s     │    1.2 KB/s   │  │
│  │  ████████░░░░░░░░░░░░░░░░░░░  │  │
│  └────────────────────────────────┘  │
└──────────────────────────────────────┘
```

## Install

### 1. Download & Extract

Download atau clone repo ini:

```bash
git clone https://github.com/razifijazi/v2ray-chrome-extension.git
cd v2ray-chrome-extension/v2.4
```

### 2. Run Setup

Buka folder `native-host`, jalankan `setup.bat`:

```bash
cd native-host
setup.bat
```

Setup akan:
- Auto-download `xray.exe` dari GitHub
- Register Chrome Native Messaging Host
- Minta Extension ID (paste dari `chrome://extensions/`)

### 3. Load Extension di Chrome

1. Buka `chrome://extensions/`
2. Aktifkan **Developer mode** (kanan atas)
3. Klik **Load unpacked**
4. Pilih folder `v2.4`
5. Copy Extension ID, paste ke `setup.bat`

### 4. Pakai

1. Klik icon extension di toolbar
2. Paste link vmess/vless/trojan
3. Set port (default 10801)
4. Klik **Connect**

## Multi-Profile Setup

Beda Chrome profile = beda IP. **Gunakan port berbeda untuk setiap profile!**

| Profile | Port  | Server        |
|---------|-------|---------------|
| 1       | 10801 | Server Jepang 🇯🇵 |
| 2       | 10803 | Server US 🇺🇸    |
| 3       | 10805 | Server SG 🇸🇬    |
| 4       | 10807 | Server ID 🇮🇩    |

> ⚠️ Jangan pakai port berurutan (10801, 10802) — port genap dipakai HTTP proxy internal.

### Cara Setup:

1. Buka Chrome → klik avatar kanan atas → **Add profile**
2. Install extension di profile baru
3. Ganti port ke `10803` (atau port lain yang belum dipakai)
4. Paste link server, klik **Connect**

## File Structure

```
v2.4/
├── manifest.json              # Extension manifest (MV3)
├── popup.html                 # UI
├── popup.js                   # Popup logic + traffic monitor
├── background.js              # Service worker (connect/disconnect/proxy)
├── icons/
│   ├── icon16.png
│   ├── icon48.png
│   └── icon128.png
├── native-host/
│   ├── v2ray_host.py          # Python native host (xray core manager)
│   ├── setup.bat              # Windows installer
│   └── v2ray_host.bat         # Wrapper for native messaging
└── README.md
```

## How It Works

```
User clicks Connect
       │
       ▼
popup.js → parse vmess/vless/trojan link
       │
       ▼
background.js → send config to native host
       │
       ▼
v2ray_host.py → generate xray config → start xray.exe
       │
       ▼
xray.exe → local SOCKS5 proxy (127.0.0.1:10801)
       │
       ▼
background.js → set Chrome proxy to socks5://127.0.0.1:10801
       │
       ▼
All Chrome traffic → V2Ray server → Internet
```

## Troubleshooting

**"Native host not found"**
- Jalankan `setup.bat` lagi
- Pastikan Extension ID benar

**"xray binary not found"**
- Setup.bat akan auto-download
- Atau download manual: https://github.com/XTLS/Xray-core/releases
- Taruh `xray.exe` di `%LOCALAPPDATA%\V2RayProxy\`

**Connect tapi ga ada internet**
- Cek server/port/uuid bener
- Coba test di browser baru (incognito)
- Cek log: `chrome://extensions/` → Service Worker → Console
- Bisa juga cek debug log: `%LOCALAPPDATA%\V2RayProxy\debug.log`

**Port sudah dipakai (bind error)**
- Pastikan pakai port beda untuk setiap Chrome profile
- Kill xray manual: Task Manager → cari `xray.exe` → End task

**Traffic monitor ga jalan**
- Pastikan xray sudah connect (tombol显示 Disconnect)
- Traffic update setiap 1 detik

## Tech Stack

- **Chrome Extension** — Manifest V3, Service Worker
- **Xray Core** — v25.12.8 (VMess, VLESS, Trojan)
- **Python** — Native Messaging Host
- **Protocols** — WebSocket, TLS, gRPC, H2, TCP

## License

MIT
