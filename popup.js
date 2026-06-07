// V2Ray Proxy Manager v2.3 - Popup Script

const $ = (id) => document.getElementById(id);
const NATIVE_HOST = 'com.v2ray.proxy_manager';

// ── Helper: default value (avoids || which gets stripped by Telegram) ──
function def(val, fallback) {
  return (val !== undefined && val !== null) ? val : fallback;
}

// ── Parse vmess:// links ──
function parseVmess(link) {
  try {
    const json = JSON.parse(atob(link.replace('vmess://', '')));
    return {
      type: 'vmess',
      name: def(json.ps, 'unnamed'),
      server: json.add,
      port: parseInt(json.port),
      uuid: json.id,
      alterId: parseInt(def(json.aid, 0)),
      cipher: def(json.scy, 'auto'),
      network: def(json.net, 'tcp'),
      tls: json.tls === 'tls',
      host: def(json.host, ''),
      path: def(json.path, ''),
      sni: def(json.sni, ''),
      raw: link
    };
  } catch (e) {
    return null;
  }
}

// ── Parse vless:// links ──
function parseVless(link) {
  try {
    const rest = link.replace('vless://', '');
    const parts = rest.split('#');
    const main = parts[0];
    const hash = parts.length > 1 ? parts[1] : null;
    const atIndex = main.indexOf('@');
    const auth = main.substring(0, atIndex);
    const serverPart = main.substring(atIndex + 1);
    const questionIdx = serverPart.indexOf('?');
    const hostPort = questionIdx >= 0 ? serverPart.substring(0, questionIdx) : serverPart;
    const params = questionIdx >= 0 ? serverPart.substring(questionIdx + 1) : '';
    const hp = hostPort.split(':');
    const server = hp[0];
    const portStr = hp[1];
    const sp = new URLSearchParams(params);

    return {
      type: 'vless',
      name: hash ? decodeURIComponent(hash) : 'unnamed',
      server: server,
      port: parseInt(portStr),
      uuid: auth,
      network: def(sp.get('type'), 'tcp'),
      tls: sp.get('security') === 'tls' ? true : (sp.get('security') === 'reality' ? true : false),
      host: def(sp.get('host'), ''),
      path: def(sp.get('path'), ''),
      sni: def(sp.get('sni'), def(sp.get('fp'), '')),
      flow: def(sp.get('flow'), ''),
      raw: link
    };
  } catch (e) {
    return null;
  }
}

// ── Parse trojan:// links ──
function parseTrojan(link) {
  try {
    const rest = link.replace('trojan://', '');
    const parts = rest.split('#');
    const main = parts[0];
    const hash = parts.length > 1 ? parts[1] : null;
    const atIndex = main.indexOf('@');
    const password = main.substring(0, atIndex);
    const serverPart = main.substring(atIndex + 1);
    const questionIdx = serverPart.indexOf('?');
    const hostPort = questionIdx >= 0 ? serverPart.substring(0, questionIdx) : serverPart;
    const params = questionIdx >= 0 ? serverPart.substring(questionIdx + 1) : '';
    const hp = hostPort.split(':');
    const server = hp[0];
    const portStr = hp[1];
    const sp = new URLSearchParams(params);

    return {
      type: 'trojan',
      name: hash ? decodeURIComponent(hash) : 'unnamed',
      server: server,
      port: parseInt(portStr),
      password: password,
      network: def(sp.get('type'), 'tcp'),
      tls: true,
      host: def(sp.get('host'), ''),
      path: def(sp.get('path'), ''),
      sni: def(sp.get('sni'), ''),
      raw: link
    };
  } catch (e) {
    return null;
  }
}

// ── Auto-detect and parse ──
function parseLink(link) {
  if (!link) return null;
  link = link.trim();
  if (link.startsWith('vmess://')) return parseVmess(link);
  if (link.startsWith('vless://')) return parseVless(link);
  if (link.startsWith('trojan://')) return parseTrojan(link);
  return null;
}

// ── Show parsed info ──
function showParsed(info) {
  const el = $('parsedInfo');
  if (!info) { el.style.display = 'none'; return; }
  el.style.display = 'block';
  $('pName').textContent = info.name;
  $('pServer').textContent = info.server;
  $('pPort').textContent = info.port;
  $('pProto').textContent = info.type.toUpperCase();
  $('pNet').textContent = info.network;
  $('pTls').textContent = info.tls ? 'Yes' : 'No';
}

// ── Update status UI ──
function updateUI(state) {
  const dot = $('statusDot');
  const badge = $('statusBadge');
  const btn = $('connectBtn');

  dot.className = 'status-dot';
  if (state.connecting) {
    dot.classList.add('connecting');
    badge.className = 'badge badge-yellow';
    badge.textContent = '...';
    btn.textContent = 'Connecting...';
    btn.disabled = true;
    btn.classList.remove('active');
    if ($('addBtn')) $('addBtn').disabled = true;
  } else if (state.connected) {
    dot.classList.add('connected');
    badge.className = 'badge badge-green';
    badge.textContent = 'ON';
    btn.textContent = 'Disconnect';
    btn.disabled = false;
    btn.classList.add('active');
  } else {
    badge.className = 'badge badge-red';
    badge.textContent = 'OFF';
    btn.textContent = 'Connect';
    btn.disabled = false;
    btn.classList.remove('active');
    // Re-enable add button when disconnected
    if ($('addBtn')) $('addBtn').disabled = false;
  }

  // Show error if any
  const errEl = $('errorMsg');
  if (state.error) {
    errEl.style.display = 'block';
    errEl.textContent = state.error;
  } else {
    errEl.style.display = 'none';
  }
}

// ── Send message to native host ──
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

// ── Check native host status ──
async function checkNative() {
  const statusEl = $('nativeStatus');
  try {
    const resp = await sendNative({ action: 'ping' });
    if (resp && resp.ok) {
      statusEl.className = 'native-status ok';
      statusEl.textContent = 'Native host ready';
      if (resp.xray_path) {
        statusEl.textContent += ' (xray found)';
      }
      return true;
    }
  } catch (e) {
    // ignore
  }
  statusEl.className = 'native-status error';
  statusEl.textContent = 'Native host not found — run setup.bat first';
  return false;
}

// ── Render profiles list ──
async function renderProfiles() {
  const data = await chrome.storage.local.get(['profiles', 'proxyState']);
  const profiles = def(data.profiles, []);
  const state = def(data.proxyState, {});
  const list = $('profilesList');

  if (!profiles.length) {
    list.innerHTML = '<div style="color:#444;font-size:11px;text-align:center;padding:16px;">No profiles saved yet</div>';
    return;
  }

  list.innerHTML = profiles.map((p, i) => {
    const isActive = state.connected && state.link === p.link;
    return '<div class="profile-item ' + (isActive ? 'active' : '') + '" data-idx="' + i + '">' +
      '<div class="dot ' + (isActive ? 'active' : '') + '"></div>' +
      '<div class="info">' +
        '<div class="name">' + p.name + '</div>' +
        '<div class="server">' + p.server + '  :' + p.port + '</div>' +
      '</div>' +
      '<button class="conn-btn' + (isActive ? ' connected' : '') + '" data-idx="' + i + '">' + (isActive ? 'Disconnect' : 'Connect') + '</button>' +
      '<button class="del-btn" data-idx="' + i + '" title="Delete">&times;</button>' +
    '</div>';
  }).join('');

  // Click profile to load it
  list.querySelectorAll('.profile-item').forEach(item => {
    item.addEventListener('click', (e) => {
      if (e.target.classList.contains('del-btn')) return;
      const idx = parseInt(item.dataset.idx);
      loadProfile(profiles[idx]);
    });
  });

  // Connect buttons
  list.querySelectorAll('.conn-btn').forEach(btn => {
    btn.addEventListener('click', async (e) => {
      e.stopPropagation();
      const idx = parseInt(e.target.dataset.idx);
      const data2 = await chrome.storage.local.get(['proxyState']);
      const state2 = def(data2.proxyState, {});
      if (state2.connected && state2.link === profiles[idx].link) {
        doDisconnect();
      } else {
        connectProfile(profiles[idx]);
      }
    });
  });

  // Delete buttons
  list.querySelectorAll('.del-btn').forEach(btn => {
    btn.addEventListener('click', async (e) => {
      e.stopPropagation();
      const idx = parseInt(e.target.dataset.idx);
      profiles.splice(idx, 1);
      await chrome.storage.local.set({ profiles: profiles });
      renderProfiles();
    });
  });
}

// ── Load a profile into the connect tab ──
function loadProfile(profile) {
  $('vmessInput').value = profile.link;
  $('portInput').value = profile.port;
  showParsed(parseLink(profile.link));
  switchTab('connect');
}

// ── Format bytes ──
function fmtBytes(bytes) {
  if (bytes === 0) return '0 B';
  var units = ['B', 'KB', 'MB', 'GB', 'TB'];
  var i = Math.floor(Math.log(bytes) / Math.log(1024));
  if (i >= units.length) i = units.length - 1;
  return (bytes / Math.pow(1024, i)).toFixed(i === 0 ? 0 : 1) + ' ' + units[i];
}

// ── Connect from profile ──
async function connectProfile(profile) {
  $('vmessInput').value = profile.link;
  $('portInput').value = profile.port;
  showParsed(parseLink(profile.link));
  switchTab('connect');
  var data = await chrome.storage.local.get(['proxyState']);
  var state = def(data.proxyState, {});
  if (state.connected) {
    doDisconnect();
    setTimeout(function() { doConnect(); }, 500);
  } else {
    doConnect();
  }
}

// ── Traffic polling ──
var trafficTimer = null;
var lastTraffic = { uplink: 0, downlink: 0, ts: 0 };

async function pollTraffic() {
  var data = await chrome.storage.local.get(['proxyState']);
  var state = def(data.proxyState, {});
  var box = $('trafficBox');
  if (!state.connected) {
    if (box) box.style.display = 'none';
    lastTraffic = { uplink: 0, downlink: 0, ts: 0 };
    return;
  }
  if (box) box.style.display = 'block';
  try {
    var resp = await sendNative({ action: 'traffic', port: state.port });
    if (resp && resp.ok) {
      var now = Date.now();
      var elapsed = (now - lastTraffic.ts) / 1000;
      if (lastTraffic.ts > 0 && elapsed > 0) {
        var upSpeed = Math.max(0, (resp.uplink - lastTraffic.uplink) / elapsed);
        var downSpeed = Math.max(0, (resp.downlink - lastTraffic.downlink) / elapsed);
        $('trafficUp').textContent = fmtBytes(resp.uplink);
        $('trafficDown').textContent = fmtBytes(resp.downlink);
        $('trafficUpSpeed').textContent = fmtBytes(Math.round(upSpeed)) + '/s';
        $('trafficDownSpeed').textContent = fmtBytes(Math.round(downSpeed)) + '/s';
        var maxSpeed = Math.max(upSpeed, downSpeed, 1024);
        $('trafficBarUp').style.width = Math.max(1, (upSpeed / maxSpeed) * 100) + '%';
        $('trafficBarDown').style.width = Math.max(1, (downSpeed / maxSpeed) * 100) + '%';
      }
      lastTraffic = { uplink: resp.uplink, downlink: resp.downlink, ts: now };
    }
  } catch (e) {}
}

function startTrafficPoll() {
  if (trafficTimer) return;
  lastTraffic = { uplink: 0, downlink: 0, ts: 0 };
  trafficTimer = setInterval(pollTraffic, 1000);
}

function stopTrafficPoll() {
  if (trafficTimer) { clearInterval(trafficTimer); trafficTimer = null; }
}

// ── Tab switching ──
function switchTab(tabName) {
  document.querySelectorAll('.tab').forEach(t => t.classList.toggle('active', t.dataset.tab === tabName));
  document.querySelectorAll('.tab-content').forEach(c => c.classList.toggle('active', c.id === 'tab-' + tabName));
  if (tabName === 'profiles') renderProfiles();
}

// ── Show saved toast ──
function showSavedToast(msg) {
  var t = $('savedToast');
  t.textContent = msg || 'Saved to profiles!';
  t.classList.add('show');
  setTimeout(function() { t.classList.remove('show'); }, 1500);
}

// ── Add to profiles (without connecting) ──
async function doAddProfile() {
  var link = $('vmessInput').value.trim();
  var localPort = parseInt($('portInput').value);
  if (!link) { alert('Paste vmess://, vless:// or trojan:// link first'); return; }
  if (!localPort || localPort < 1024 || localPort > 65535) { alert('Port must be 1024-65535'); return; }
  var parsed = parseLink(link);
  if (!parsed) { alert('Invalid link. Supported: vmess://, vless://, trojan://'); return; }
  var data = await chrome.storage.local.get(['profiles']);
  var profiles = def(data.profiles, []);
  var exists = profiles.findIndex(function(p) { return p.link === link; });
  if (exists >= 0) {
    profiles[exists].port = localPort;
    profiles[exists].name = parsed.name;
    profiles[exists].server = parsed.server;
  } else {
    profiles.push({ name: parsed.name, link: link, port: localPort, server: parsed.server });
  }
  await chrome.storage.local.set({ profiles: profiles });
  showSavedToast(parsed.name + ' saved!');
}

// ── Connect ──
async function doConnect() {
  const link = $('vmessInput').value.trim();
  const localPort = parseInt($('portInput').value);

  if (!link) { alert('Paste vmess://, vless:// or trojan:// link first'); return; }
  if (!localPort) { alert('Port must be 1024-65535'); return; }
  if (localPort < 1024) { alert('Port must be 1024-65535'); return; }
  if (localPort > 65535) { alert('Port must be 1024-65535'); return; }

  const parsed = parseLink(link);
  if (!parsed) { alert('Invalid link. Supported: vmess://, vless://, trojan://'); return; }

  // Save to profiles
  const data = await chrome.storage.local.get(['profiles']);
  const profiles = def(data.profiles, []);
  const exists = profiles.findIndex(p => p.link === link);
  if (exists >= 0) {
    profiles[exists].port = localPort;
  } else {
    profiles.push({ name: parsed.name, link: link, port: localPort, server: parsed.server });
  }
  await chrome.storage.local.set({ profiles: profiles });

  // Set connecting state
  await chrome.storage.local.set({ proxyState: { connecting: true } });
  updateUI({ connecting: true });

  // Send to background to start xray + set proxy
  chrome.runtime.sendMessage({
    action: 'connect',
    parsed: parsed,
    localPort: localPort
  });
}

// ── Disconnect ──
async function doDisconnect() {
  chrome.runtime.sendMessage({ action: 'disconnect' });
}

// ── Init ──
document.addEventListener('DOMContentLoaded', async () => {
  // Tabs
  document.querySelectorAll('.tab').forEach(tab => {
    tab.addEventListener('click', () => switchTab(tab.dataset.tab));
  });

  // Load state
  const data = await chrome.storage.local.get(['proxyState', 'currentProfile']);
  const state = def(data.proxyState, {});
  updateUI(state);

  if (data.currentProfile) {
    $('vmessInput').value = def(data.currentProfile.link, '');
    $('portInput').value = def(data.currentProfile.port, 10801);
    if (data.currentProfile.link) showParsed(parseLink(data.currentProfile.link));
  }

  // Check native host
  await checkNative();

  // Parse on input
  $('vmessInput').addEventListener('input', (e) => {
    showParsed(parseLink(e.target.value.trim()));
  });

  // Add to Profiles button
  $('addBtn').addEventListener('click', function() { doAddProfile(); });

  // Connect button
  $('connectBtn').addEventListener('click', async () => {
    const data = await chrome.storage.local.get(['proxyState']);
    const state = def(data.proxyState, {});
    if (state.connected) {
      doDisconnect();
    } else {
      doConnect();
    }
  });

  renderProfiles();

  // Start traffic poll if already connected
  if (state.connected) {
    startTrafficPoll();
    var box = $('trafficBox');
    if (box) box.style.display = 'block';
  }
});

// Listen for state changes
chrome.storage.onChanged.addListener((changes) => {
  if (changes.proxyState) {
    var newState = def(changes.proxyState.newValue, {});
    updateUI(newState);
    if (newState.connected) startTrafficPoll(); else stopTrafficPoll();
  }
});
