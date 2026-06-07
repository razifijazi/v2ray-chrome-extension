// V2Ray Proxy Manager v2.4 - Background Service Worker

const NATIVE_HOST = 'com.v2ray.proxy_manager';

// ── Helper: default value (avoids || which gets stripped) ──
function def(val, fallback) {
  return (val !== undefined && val !== null) ? val : fallback;
}

// ── Set browser proxy to SOCKS5 ──
function setProxy(port) {
  return new Promise((resolve, reject) => {
    chrome.proxy.settings.set({
      value: {
        mode: 'fixed_servers',
        rules: {
          singleProxy: {
            scheme: 'socks5',
            host: '127.0.0.1',
            port: port
          },
          bypassList: ['localhost', '127.0.0.1', '<local>']
        }
      },
      scope: 'regular'
    }, () => {
      if (chrome.runtime.lastError) reject(chrome.runtime.lastError);
      else resolve();
    });
  });
}

// ── Clear proxy ──
function clearProxy() {
  return new Promise((resolve) => {
    chrome.proxy.settings.clear({ scope: 'regular' }, () => resolve());
  });
}

// ── Send to native host ──
function sendNative(msg) {
  return new Promise((resolve, reject) => {
    chrome.runtime.sendNativeMessage(NATIVE_HOST, msg, (response) => {
      if (chrome.runtime.lastError) {
        reject(new Error(chrome.runtime.lastError.message));
      } else {
        resolve(response);
      }
    });
  });
}

// ── Connect: start xray via native host, then set proxy ──
async function handleConnect(msg) {
  const { parsed, localPort } = msg;

  try {
    const resp = await sendNative({
      action: 'start',
      config: {
        server: parsed.server,
        serverPort: parsed.port,
        uuid: def(parsed.uuid, ''),
        password: def(parsed.password, ''),
        alterId: def(parsed.alterId, 0),
        cipher: def(parsed.cipher, 'auto'),
        network: def(parsed.network, 'tcp'),
        tls: def(parsed.tls, false),
        host: def(parsed.host, ''),
        path: def(parsed.path, ''),
        sni: def(parsed.sni, ''),
        flow: def(parsed.flow, ''),
        type: def(parsed.type, 'vmess')
      },
      localPort: localPort
    });

    if (!resp) {
      throw new Error('Native host returned no response');
    }
    if (!resp.ok) {
      throw new Error(def(resp.error, 'Native host error'));
    }

    await setProxy(localPort);

    const state = {
      connected: true,
      connecting: false,
      port: localPort,
      name: parsed.name,
      server: parsed.server,
      link: parsed.raw,
      connectedAt: Date.now()
    };
    await chrome.storage.local.set({
      proxyState: state,
      currentProfile: { link: parsed.raw, port: localPort }
    });

    console.log('[V2Ray] Connected: localhost:' + localPort + ' -> ' + parsed.server + ':' + parsed.port);

  } catch (err) {
    console.error('[V2Ray] Connect failed:', err);
    await chrome.storage.local.set({
      proxyState: { connected: false, connecting: false, error: err.message }
    });
  }
}

// ── Disconnect: stop xray, clear proxy ──
async function handleDisconnect() {
  try {
    await sendNative({ action: 'stop' });
  } catch (e) {
    console.warn('[V2Ray] Native stop failed (may not be running):', e.message);
  }

  await clearProxy();
  await chrome.storage.local.set({
    proxyState: { connected: false, connecting: false }
  });
  console.log('[V2Ray] Disconnected');
}

// ── Message handler ──
chrome.runtime.onMessage.addListener((msg, sender, sendResponse) => {
  if (msg.action === 'connect') {
    handleConnect(msg);
    sendResponse({ received: true });
  }
  if (msg.action === 'disconnect') {
    handleDisconnect();
    sendResponse({ received: true });
  }
  return true;
});

// ── Restore proxy on browser restart ──
chrome.runtime.onStartup.addListener(async () => {
  const data = await chrome.storage.local.get(['proxyState']);
  const state = def(data.proxyState, {});
  if (state.connected && state.port) {
    try {
      await sendNative({
        action: 'start',
        config: def(state.lastConfig, {}),
        localPort: state.port
      });
      await setProxy(state.port);
      console.log('[V2Ray] Restored: localhost:' + state.port);
    } catch (err) {
      console.error('[V2Ray] Restore failed:', err);
      await chrome.storage.local.set({ proxyState: { connected: false } });
    }
  }
});

// ── Handle proxy errors ──
chrome.proxy.onProxyError.addListener((details) => {
  console.error('[V2Ray] Proxy error:', details);
});

console.log('[V2Ray Proxy Manager] Background v2.4 loaded');
