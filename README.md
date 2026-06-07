# V2Ray Proxy Manager v2.4

Chrome extension to manage V2Ray proxy (VMess, VLESS, Trojan). Each Chrome profile can have a different IP via a different server.

## Features

- ✅ Paste `vmess://`, `vless://`, `trojan://` to connect instantly
- ✅ Multi-profile: each Chrome profile = different IP
- ✅ Local SOCKS5 proxy per profile
- ✅ Auto-save profiles
- ✅ 1-click connect/disconnect
- ✅ **Connect button** directly from Profiles tab
- ✅ **Traffic monitor** (real-time upload/download)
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

Download or clone this repo:

```bash
git clone https://github.com/razifijazi/v2ray-chrome-extension.git
cd v2ray-chrome-extension/v2.4
```

### 2. Run Setup

Open `native-host` folder, run `setup.bat`:

```bash
cd native-host
setup.bat
```

Setup will:
- Auto-download `xray.exe` from GitHub
- Register Chrome Native Messaging Host
- Ask for Extension ID (paste from `chrome://extensions/`)

### 3. Load Extension in Chrome

1. Open `chrome://extensions/`
2. Enable **Developer mode** (top right)
3. Click **Load unpacked**
4. Select the `v2.4` folder
5. Copy Extension ID, paste into `setup.bat`

### 4. Use

1. Click extension icon in toolbar
2. Paste vmess/vless/trojan link
3. Set port (default 10801)
4. Click **Connect**

## Multi-Profile Setup

Different Chrome profile = different IP. **Use a different port for each profile!**

| Profile | Port  | Server          |
|---------|-------|-----------------|
| 1       | 10801 | Japan Server 🇯🇵  |
| 2       | 10803 | US Server 🇺🇸     |
| 3       | 10805 | Singapore 🇸🇬     |
| 4       | 10807 | Indonesia 🇮🇩     |

> ⚠️ Do not use consecutive ports (10801, 10802) — even ports are used by the internal HTTP proxy.

### How to Setup:

1. Open Chrome → click avatar top right → **Add profile**
2. Install extension in the new profile
3. Change port to `10803` (or another unused port)
4. Paste server link, click **Connect**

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
- Run `setup.bat` again
- Make sure Extension ID is correct

**"xray binary not found"**
- setup.bat will auto-download
- Or download manually: https://github.com/XTLS/Xray-core/releases
- Place `xray.exe` in `%LOCALAPPDATA%\V2RayProxy\`

**Connected but no internet**
- Check server/port/uuid are correct
- Try in a new browser (incognito)
- Check logs: `chrome://extensions/` → Service Worker → Console
- Or check debug log: `%LOCALAPPDATA%\V2RayProxy\debug.log`

**Port already in use (bind error)**
- Make sure each Chrome profile uses a different port
- Kill xray manually: Task Manager → find `xray.exe` → End task

**Traffic monitor not working**
- Make sure xray is connected (button shows "Disconnect")
- Traffic updates every 1 second

## Tech Stack

- **Chrome Extension** — Manifest V3, Service Worker
- **Xray Core** — v25.12.8 (VMess, VLESS, Trojan)
- **Python** — Native Messaging Host
- **Protocols** — WebSocket, TLS, gRPC, H2, TCP

## Credits

Created by [razifijazi](https://github.com/razifijazi)

## License

MIT
