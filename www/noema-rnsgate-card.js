/**
 * NOEMA RNSGate Card — v2.2 (NOEMA HUD Edition)
 * Configurable blocks with visual editor in NOEMA dark HUD style.
 */

const NRG_SERVICES = [
  { key: "dashboard",         label: "Dashboard" },
  { key: "noema_lxmf_bridge", label: "LXMF Bridge" },
  { key: "i2pd",              label: "i2pd" },
  { key: "nomadnet",          label: "Nomadnet" },
  { key: "rbrowser",          label: "rBrowser" },
  { key: "rnsd",              label: "rnsd" },
];

const NRG_METRICS = [
  { key: "cpu_usage",        label: "CPU",  unit: "%",  icon: "CPU" },
  { key: "ram_usage",        label: "RAM",  unit: "%",  icon: "RAM" },
  { key: "disk_usage",       label: "DISK", unit: "%",  icon: "DSK" },
  { key: "cpu_temperature",  label: "TEMP", unit: "°C", icon: "TMP" },
];

const NRG_DEFAULT = {
  title: "NOEMA RNSGate",
  prefix: "noema_rnsgate_noema",
  show_header: true,
  show_metrics: true,
  show_mqtt: true,
  show_lxmf: true,
  show_rnode: true,
  show_services: true,
  show_buttons: true,
  show_footer: true,
  show_addresses: false,
  metrics: ["cpu_usage","ram_usage","disk_usage","cpu_temperature"],
  services: ["dashboard","noema_lxmf_bridge","i2pd","nomadnet","rbrowser"],
  buttons: ["dashboard","noema_lxmf_bridge","i2pd","nomadnet","rbrowser"],
};

class NoemaRnsgateCard extends HTMLElement {
  static getConfigElement() { return document.createElement("noema-rnsgate-card-editor"); }
  static getStubConfig()    { return NRG_DEFAULT; }

  setConfig(config) {
    this._config = { ...NRG_DEFAULT, ...config };
    if (!this._built) { this._build(); this._built = true; }
    this._update();
  }

  set hass(hass) {
    this._hass = hass;
    this._update();
    if (!this._histTimer) {
      this._fetchHistory();
      this._histTimer = setInterval(() => this._fetchHistory(), 60000);
    }
  }

  _e(key) {
    if (!this._hass || !this._config.prefix) return null;
    const s = this._hass.states[`sensor.${this._config.prefix}_${key}`];
    if (!s || s.state === "unavailable" || s.state === "unknown") return null;
    return s.state;
  }

  _b(key) {
    if (!this._hass || !this._config.prefix) return null;
    const s = this._hass.states[`binary_sensor.${this._config.prefix}_${key}`];
    if (!s || s.state === "unavailable" || s.state === "unknown") return null;
    return s.state === "on";
  }

  _color(pct, warn=70, crit=90) {
    return pct >= crit ? "#ff5555" : pct >= warn ? "#ffcc44" : "#33dd88";
  }

  _build() {
    this.innerHTML = `
<ha-card>
<style>
  :host {
    display: block;
    --nrg-bg: #070b14;
    --nrg-card: #0d1424;
    --nrg-card-2: #111b30;
    --nrg-bd: rgba(56, 189, 248, 0.20);
    --nrg-bd-hi: rgba(56, 189, 248, 0.45);
    --nrg-cyan: #38bdf8;
    --nrg-teal: #00d4ff;
    --nrg-green: #33dd88;
    --nrg-amber: #ffcc44;
    --nrg-red: #ff5555;
    --nrg-tx: #dbeafe;
    --nrg-mu: #7eb3cf;
    --nrg-mono: 'JetBrains Mono', ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;
  }
  ha-card {
    background: radial-gradient(120% 80% at 50% 0%, rgba(56,189,248,0.08) 0%, transparent 55%),
                linear-gradient(180deg, #090e1a 0%, var(--nrg-bg) 100%);
    border: 1px solid var(--nrg-bd);
    border-radius: 14px;
    padding: 16px;
    color: var(--nrg-tx);
    box-shadow: 0 10px 32px rgba(0, 0, 0, 0.45), inset 0 1px 0 rgba(56, 189, 248, 0.12);
    font-family: var(--primary-font-family, Inter, sans-serif);
  }
  .nrg-head {
    display: flex; align-items: center; justify-content: space-between; gap: 10px;
    padding: 10px 14px; margin-bottom: 10px;
    background: var(--nrg-card);
    border: 1px solid var(--nrg-bd);
    border-radius: 10px;
  }
  .nrg-brand { display: flex; align-items: center; gap: 9px; min-width: 0; }
  .nrg-pulse {
    width: 9px; height: 9px; border-radius: 50%; flex-shrink: 0;
    background: var(--nrg-green);
    box-shadow: 0 0 10px rgba(51, 221, 136, 0.75);
  }
  .nrg-pulse.off { background: var(--nrg-red); box-shadow: 0 0 10px rgba(255, 85, 85, 0.75); }
  .nrg-title {
    font-family: var(--nrg-mono); font-size: 13px; font-weight: 700;
    letter-spacing: 0.08em; text-transform: uppercase; color: var(--nrg-teal);
    white-space: nowrap; overflow: hidden; text-overflow: ellipsis;
  }
  .nrg-tag {
    font-family: var(--nrg-mono); font-size: 10px; font-weight: 700;
    padding: 2px 8px; border-radius: 6px; letter-spacing: 0.06em;
    background: rgba(56, 189, 248, 0.1); border: 1px solid var(--nrg-bd);
    color: var(--nrg-cyan); flex-shrink: 0;
  }
  .nrg-info {
    display: flex; justify-content: center; gap: 8px; flex-wrap: wrap; margin-bottom: 12px;
  }
  .nrg-badge {
    background: var(--nrg-card); border: 1px solid var(--nrg-bd);
    border-radius: 8px; padding: 4px 10px; font-size: 11px;
    font-family: var(--nrg-mono); display: flex; align-items: center; gap: 6px;
  }
  .nrg-badge span { color: var(--nrg-mu); font-size: 10px; letter-spacing: 0.06em; }
  .nrg-badge b { color: var(--nrg-tx); font-weight: 600; }

  .nrg-metrics { display: grid; gap: 8px; margin-bottom: 10px; }
  .nrg-metric {
    position: relative; overflow: hidden;
    background: var(--nrg-card); border: 1px solid var(--nrg-bd);
    border-radius: 10px; padding: 10px 10px 8px; text-align: center;
  }
  .nrg-metric svg {
    position: absolute; bottom: 0; left: 0; width: 100%; height: 48%;
    opacity: 0.28; pointer-events: none;
  }
  .nrg-metric-val {
    position: relative; z-index: 1;
    font-family: var(--nrg-mono); font-size: 18px; font-weight: 700; line-height: 1.2;
  }
  .nrg-metric-bar {
    position: relative; z-index: 1; height: 3px; border-radius: 2px;
    background: rgba(126, 179, 207, 0.16); margin: 6px 0 4px; overflow: hidden;
  }
  .nrg-metric-fill { height: 100%; border-radius: 2px; transition: width .4s ease; }
  .nrg-metric-lbl {
    position: relative; z-index: 1; font-family: var(--nrg-mono);
    font-size: 10px; letter-spacing: 0.08em; color: var(--nrg-mu);
  }

  .nrg-mqtt {
    display: flex; align-items: center; justify-content: space-between; gap: 8px;
    padding: 9px 12px; margin-bottom: 10px;
    background: var(--nrg-card); border: 1px solid var(--nrg-bd);
    border-radius: 10px; font-family: var(--nrg-mono); font-size: 12px;
  }
  .nrg-mqtt-l { display: flex; align-items: center; gap: 8px; }
  .nrg-dot { width: 8px; height: 8px; border-radius: 50%; flex-shrink: 0; }

  .nrg-block {
    background: var(--nrg-card); border: 1px solid var(--nrg-bd);
    border-radius: 10px; padding: 11px 13px; margin-bottom: 10px;
  }
  .nrg-block-title {
    font-family: var(--nrg-mono); font-size: 10px; font-weight: 700;
    color: var(--nrg-mu); letter-spacing: 0.1em; text-transform: uppercase;
    margin-bottom: 7px; display: flex; justify-content: space-between; align-items: center;
  }
  .nrg-addr {
    font-family: var(--nrg-mono); font-size: 11.5px; color: var(--nrg-cyan);
    word-break: break-all; margin-bottom: 7px;
    padding: 6px 8px; border-radius: 6px;
    background: rgba(7, 11, 20, 0.7); border: 1px solid rgba(56, 189, 248, 0.12);
  }
  .nrg-addr-copy { cursor: pointer; user-select: none; transition: border-color .15s, background .15s; }
  .nrg-addr-copy:hover { border-color: var(--nrg-bd-hi); background: rgba(56, 189, 248, 0.08); }
  .nrg-stats {
    display: flex; gap: 14px; flex-wrap: wrap;
    font-family: var(--nrg-mono); font-size: 11px; color: var(--nrg-mu);
  }
  .nrg-stats b { color: var(--nrg-tx); font-weight: 700; }

  .nrg-svcs { display: grid; gap: 8px; margin-bottom: 10px; }
  .nrg-svc {
    background: var(--nrg-card); border: 1px solid var(--nrg-bd);
    border-radius: 9px; padding: 8px 11px;
    display: flex; align-items: center; justify-content: space-between; gap: 6px;
  }
  .nrg-svc-name { font-family: var(--nrg-mono); font-size: 11.5px; font-weight: 600; color: var(--nrg-tx); }
  .nrg-svc-pill {
    font-family: var(--nrg-mono); font-size: 10px; font-weight: 700;
    padding: 2px 8px; border-radius: 6px; letter-spacing: 0.04em;
  }
  .nrg-svc-pill.on  { background: rgba(51, 221, 136, 0.12); color: var(--nrg-green); border: 1px solid rgba(51, 221, 136, 0.32); }
  .nrg-svc-pill.off { background: rgba(255, 85, 85, 0.12); color: var(--nrg-red); border: 1px solid rgba(255, 85, 85, 0.32); }
  .nrg-svc-pill.na  { background: rgba(126, 179, 207, 0.1); color: var(--nrg-mu); border: 1px solid rgba(126, 179, 207, 0.2); }

  .nrg-btns { display: flex; flex-wrap: wrap; gap: 6px; margin-bottom: 10px; }
  .nrg-btn {
    flex: 1; min-width: 84px; padding: 7px 8px;
    border: 1px solid var(--nrg-bd); border-radius: 8px;
    background: var(--nrg-card); color: var(--nrg-cyan);
    font-family: var(--nrg-mono); font-size: 11px; font-weight: 600;
    cursor: pointer; transition: border-color .15s, background .15s;
  }
  .nrg-btn:hover { border-color: var(--nrg-bd-hi); background: var(--nrg-card-2); }
  .nrg-btn.danger {
    border-color: rgba(255, 85, 85, 0.45); color: #ff8080;
    background: rgba(255, 85, 85, 0.08);
  }
  .nrg-btn.danger:hover { background: rgba(255, 85, 85, 0.16); border-color: var(--nrg-red); }

  .nrg-footer {
    font-family: var(--nrg-mono); font-size: 10.5px; color: var(--nrg-mu);
    text-align: center; padding-top: 2px; letter-spacing: 0.05em;
  }
</style>
<div id="nrg-head" class="nrg-head">
  <div class="nrg-brand">
    <div id="nrg-pulse" class="nrg-pulse"></div>
    <div id="nrg-header" class="nrg-title"></div>
  </div>
  <span class="nrg-tag">HUD</span>
</div>
<div id="nrg-info" class="nrg-info"></div>
<div id="nrg-metrics" class="nrg-metrics"></div>
<div id="nrg-mqtt" class="nrg-mqtt" style="display:none">
  <div class="nrg-mqtt-l">
    <div class="nrg-dot" id="nrg-mqtt-dot"></div>
    <span id="nrg-mqtt-txt">MQTT Broker</span>
  </div>
  <span id="nrg-mqtt-state" style="font-size:10px;letter-spacing:.08em"></span>
</div>
<div id="nrg-lxmf" class="nrg-block" style="display:none">
  <div class="nrg-block-title"><span>LXMF Bridge</span><span>LXMF</span></div>
  <div class="nrg-addr nrg-addr-copy" id="nrg-lxmf-addr" title="Click to copy">—</div>
  <div class="nrg-stats">
    <span>Sent <b id="nrg-lxmf-sent">0</b></span>
    <span>Recv <b id="nrg-lxmf-recv">0</b></span>
    <span>Total <b id="nrg-lxmf-total">0</b></span>
  </div>
</div>
<div id="nrg-rnode" class="nrg-block" style="display:none">
  <div class="nrg-block-title"><span>RNode · <span id="nrg-rnode-iface" style="color:var(--nrg-cyan)">—</span></span><span>LORA RF</span></div>
  <div class="nrg-stats">
    <span>RSSI <b id="nrg-rnode-rssi">—</b> dBm</span>
    <span>SNR <b id="nrg-rnode-snr">—</b> dB</span>
    <span>Nodes <b id="nrg-nodes-total">—</b></span>
  </div>
</div>
<div id="nrg-addresses" class="nrg-block" style="display:none">
  <div class="nrg-block-title"><span>Addresses</span><span>MESH</span></div>
  <div style="font-family:var(--nrg-mono);font-size:10px;color:var(--nrg-mu);margin-bottom:3px">I2P (b32)</div>
  <div class="nrg-addr nrg-addr-copy" id="nrg-i2p-addr" title="Click to copy">—</div>
  <div style="font-family:var(--nrg-mono);font-size:10px;color:var(--nrg-mu);margin-bottom:3px">Nomadnet node</div>
  <div class="nrg-addr nrg-addr-copy" id="nrg-nn-addr" title="Click to copy">—</div>
</div>
<div id="nrg-svcs" class="nrg-svcs"></div>
<div id="nrg-btns" class="nrg-btns"></div>
<div id="nrg-footer" class="nrg-footer"></div>
</ha-card>`;

    this.addEventListener("click", e => {
      const el = e.target.closest(".nrg-addr-copy");
      if (!el || el.textContent === "—") return;
      navigator.clipboard.writeText(el.textContent).then(() => {
        const orig = el.textContent;
        el.textContent = "✓ Copied!";
        setTimeout(() => el.textContent = orig, 1500);
      });
    });

    this.querySelector("#nrg-btns").addEventListener("click", e => {
      const btn = e.target.closest("[data-svc]");
      if (!btn || !this._hass) return;
      const svc = btn.dataset.svc;
      const label = svc === "all" ? "ALL services" : svc;
      if (!confirm(`Restart ${label}?`)) return;
      const eid = svc === "all"
        ? `button.${this._config.prefix}_restart_all`
        : `button.${this._config.prefix}_restart_${svc}`;
      this._hass.callService("button", "press", { entity_id: eid });
    });
  }

  _sparkline(values, color) {
    const w = 100, h = 40;
    const min = Math.min(...values);
    const max = Math.max(...values);
    const range = max - min || 1;
    const pts = values.map((v, i) => {
      const x = (i / (values.length - 1)) * w;
      const y = h - ((v - min) / range) * h * 0.85 - 2;
      return `${x.toFixed(1)},${y.toFixed(1)}`;
    }).join(" ");
    return `<svg viewBox="0 0 ${w} ${h}" preserveAspectRatio="none">
      <polyline points="${pts}" fill="none" stroke="${color}" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"/>
    </svg>`;
  }

  async _fetchHistory() {
    if (!this._hass || !this._config.prefix) return;
    const end = new Date();
    const start = new Date(end - 3 * 60 * 60 * 1000);
    const keys = this._config.metrics || [];
    const entityIds = keys.map(k => `sensor.${this._config.prefix}_${k}`).join(",");
    try {
      const resp = await this._hass.callApi("GET",
        `history/period/${start.toISOString()}?filter_entity_id=${entityIds}&end_time=${end.toISOString()}&minimal_response=true&no_attributes=true`
      );
      this._history = {};
      if (Array.isArray(resp)) {
        resp.forEach(entityHistory => {
          if (!entityHistory.length) return;
          const eid = entityHistory[0].entity_id;
          const key = keys.find(k => eid.endsWith("_" + k));
          if (!key) return;
          this._history[key] = entityHistory
            .map(s => parseFloat(s.state))
            .filter(v => !isNaN(v));
        });
      }
      this._update();
    } catch(e) { /* silent */ }
  }

  _update() {
    if (!this._built || !this._config) return;
    const cfg = this._config;

    // Header
    const headWrap = this.querySelector("#nrg-head");
    const hdr = this.querySelector("#nrg-header");
    const pulse = this.querySelector("#nrg-pulse");
    if (headWrap) headWrap.style.display = cfg.show_header ? "flex" : "none";
    if (hdr) hdr.textContent = cfg.title || "NOEMA RNSGate";
    if (pulse) {
      const up = this._e("ip_address") !== null || this._b("dashboard") === true;
      pulse.className = "nrg-pulse" + (up ? "" : " off");
    }

    // Info badges
    const info = this.querySelector("#nrg-info");
    if (info) {
      info.style.display = cfg.show_header ? "flex" : "none";
      info.innerHTML = `
        <div class="nrg-badge"><span>UPTIME</span><b>${this._e("uptime") || "—"}</b></div>
        <div class="nrg-badge"><span>RNS</span><b>${this._e("rns_version") || "—"}</b></div>
        <div class="nrg-badge"><span>IP</span><b>${this._e("ip_address") || "—"}</b></div>
      `;
    }

    // Metrics
    const metricsEl = this.querySelector("#nrg-metrics");
    if (metricsEl) {
      metricsEl.style.display = cfg.show_metrics ? "grid" : "none";
      if (cfg.show_metrics) {
        const cols = Math.min(cfg.metrics.length, 4);
        metricsEl.style.gridTemplateColumns = `repeat(${cols}, 1fr)`;
        metricsEl.innerHTML = (cfg.metrics || []).map(mkey => {
          const m = NRG_METRICS.find(x => x.key === mkey);
          if (!m) return "";
          const raw = parseFloat(this._e(m.key));
          const val = isNaN(raw) ? "—" : (m.unit === "°C" ? Math.round(raw) : raw);
          const pct = isNaN(raw) ? 0 : (m.unit === "°C" ? Math.min(raw/120*100,100) : raw);
          const col = this._color(pct);
          const hist = this._history ? (this._history[m.key] || []) : [];
          const sparkSvg = hist.length > 1 ? this._sparkline(hist, col) : "";
          return `<div class="nrg-metric">
            ${sparkSvg}
            <div class="nrg-metric-val" style="color:${col}">${val}${isNaN(raw)?"":(m.unit)}</div>
            <div class="nrg-metric-bar"><div class="nrg-metric-fill" style="width:${pct}%;background:${col}"></div></div>
            <div class="nrg-metric-lbl">${m.label}</div>
          </div>`;
        }).join("");
      }
    }

    // MQTT
    const mqttEl = this.querySelector("#nrg-mqtt");
    if (mqttEl) {
      mqttEl.style.display = cfg.show_mqtt ? "flex" : "none";
      if (cfg.show_mqtt) {
        const on = this._b("mqtt_broker");
        const dot = this.querySelector("#nrg-mqtt-dot");
        const txt = this.querySelector("#nrg-mqtt-txt");
        const st = this.querySelector("#nrg-mqtt-state");
        if (dot) {
          dot.style.background = on === null ? "#7eb3cf" : on ? "#33dd88" : "#ff5555";
          dot.style.boxShadow = on ? "0 0 8px rgba(51,221,136,0.7)" : "none";
        }
        if (txt) txt.textContent = "MQTT Broker";
        if (st) {
          st.textContent = on === null ? "—" : on ? "ONLINE" : "OFFLINE";
          st.style.color = on === null ? "#7eb3cf" : on ? "#33dd88" : "#ff5555";
        }
      }
    }

    // LXMF
    const lxmfEl = this.querySelector("#nrg-lxmf");
    if (lxmfEl) {
      lxmfEl.style.display = cfg.show_lxmf ? "" : "none";
      if (cfg.show_lxmf) {
        const a = this.querySelector("#nrg-lxmf-addr");
        if (a) a.textContent = this._e("lxmf_bridge_address") || "—";
        const s = this.querySelector("#nrg-lxmf-sent");
        const r = this.querySelector("#nrg-lxmf-recv");
        const t = this.querySelector("#nrg-lxmf-total");
        if (s) s.textContent = this._e("lxmf_sent") || "0";
        if (r) r.textContent = this._e("lxmf_received") || "0";
        if (t) t.textContent = this._e("lxmf_total") || "0";
      }
    }

    // RNode
    const rnodeEl = this.querySelector("#nrg-rnode");
    if (rnodeEl) {
      rnodeEl.style.display = cfg.show_rnode ? "" : "none";
      if (cfg.show_rnode) {
        const ri = this.querySelector("#nrg-rnode-iface");
        const rr = this.querySelector("#nrg-rnode-rssi");
        const rs = this.querySelector("#nrg-rnode-snr");
        const nt = this.querySelector("#nrg-nodes-total");
        if (ri) ri.textContent = this._e("rnode_interface") || "—";
        if (rr) rr.textContent = this._e("rnode_rssi") ?? "—";
        if (rs) rs.textContent = this._e("rnode_snr") ?? "—";
        if (nt) nt.textContent = this._e("rns_nodes_total") ?? this._e("nodes_total") ?? "—";
      }
    }

    // Addresses
    const addrEl = this.querySelector("#nrg-addresses");
    if (addrEl) {
      addrEl.style.display = cfg.show_addresses ? "" : "none";
      if (cfg.show_addresses) {
        const i2pEl = this.querySelector("#nrg-i2p-addr");
        const nnEl  = this.querySelector("#nrg-nn-addr");
        if (i2pEl) i2pEl.textContent = this._e("i2p_address_b32") || "—";
        if (nnEl)  nnEl.textContent  = this._e("nomadnet_node_address") || "—";
      }
    }

    // Services
    const svcsEl = this.querySelector("#nrg-svcs");
    if (svcsEl) {
      svcsEl.style.display = cfg.show_services && cfg.services?.length ? "grid" : "none";
      if (cfg.show_services) {
        const cols = Math.min(cfg.services.length, 2);
        svcsEl.style.gridTemplateColumns = `repeat(${cols}, 1fr)`;
        svcsEl.innerHTML = (cfg.services || []).map(key => {
          const svc = NRG_SERVICES.find(s => s.key === key);
          if (!svc) return "";
          const on = this._b(key);
          const cls = on === null ? "na" : on ? "on" : "off";
          const lbl = on === null ? "—" : on ? "Running" : "Stopped";
          return `<div class="nrg-svc">
            <span class="nrg-svc-name">${svc.label}</span>
            <span class="nrg-svc-pill ${cls}">${lbl}</span>
          </div>`;
        }).join("");
      }
    }

    // Buttons
    const btnsEl = this.querySelector("#nrg-btns");
    if (btnsEl) {
      btnsEl.style.display = cfg.show_buttons && cfg.buttons?.length ? "flex" : "none";
      if (cfg.show_buttons) {
        btnsEl.innerHTML = (cfg.buttons || []).map(key => {
          const svc = NRG_SERVICES.find(s => s.key === key);
          return `<button class="nrg-btn" data-svc="${key}">↺ ${svc ? svc.label : key}</button>`;
        }).join("") + `<button class="nrg-btn danger" data-svc="all" style="flex-basis:100%">↺ RESTART ALL</button>`;
      }
    }

    // Footer
    const footerEl = this.querySelector("#nrg-footer");
    if (footerEl) {
      footerEl.style.display = cfg.show_footer ? "" : "none";
      if (cfg.show_footer) {
        footerEl.innerHTML = `NOEMA RNSGate · RNS ${this._e("rns_version") || "—"}`;
      }
    }
  }
}

// ── Visual Editor ──────────────────────────────────────────────────────────────
class NoemaRnsgateCardEditor extends HTMLElement {
  setConfig(config) { this._config = { ...NRG_DEFAULT, ...config }; this._build(); }

  _fire(cfg) {
    this.dispatchEvent(new CustomEvent("config-changed", { detail: { config: cfg }, bubbles: true, composed: true }));
  }

  _chk(key, val) {
    this._config = { ...this._config, [key]: val };
    this._fire(this._config);
    this._build();
  }

  _build() {
    const cfg = this._config;
    const tog = (key, label) => `
      <label style="display:flex;align-items:center;justify-content:space-between;padding:6px 0;border-bottom:1px solid var(--divider-color)">
        <span>${label}</span>
        <input type="checkbox" ${cfg[key] ? "checked" : ""} data-key="${key}" data-type="bool" style="width:18px;height:18px;cursor:pointer">
      </label>`;

    const multicheck = (listKey, items) => items.map(it => `
      <label style="display:flex;align-items:center;gap:8px;padding:4px 0;font-size:.85em">
        <input type="checkbox" ${(cfg[listKey]||[]).includes(it.key) ? "checked" : ""} data-list="${listKey}" data-val="${it.key}" style="width:15px;height:15px;cursor:pointer">
        ${it.label || it.key}
      </label>`).join("");

    this.innerHTML = `
<style>
  .nrg-ed { padding:12px; font-family:var(--primary-font-family,sans-serif); font-size:.9em; }
  .nrg-ed input[type=text] { width:100%; box-sizing:border-box; padding:6px 8px; border:1px solid var(--divider-color); border-radius:8px; background:var(--secondary-background-color); color:var(--primary-text-color); margin-top:4px; }
  .nrg-ed-sec { font-weight:700; font-size:.8em; letter-spacing:.06em; text-transform:uppercase; color:var(--secondary-text-color); margin:14px 0 6px; }
  .nrg-ed-sub { padding:0 8px; }
</style>
<div class="nrg-ed">
  <div class="nrg-ed-sec">General</div>
  <label>Title<input type="text" data-key="title" value="${cfg.title||""}"></label>
  <label style="display:block;margin-top:8px">Entity prefix<input type="text" data-key="prefix" value="${cfg.prefix||""}"><small style="color:var(--secondary-text-color);font-size:.75em">Find in HA Developer Tools → States. Example: sensor.<b>noema_rnsgate_noema</b>_cpu_usage → prefix is <b>noema_rnsgate_noema</b></small></label>

  <div class="nrg-ed-sec">Blocks</div>
  ${tog("show_header","Header (title + badges)")}
  ${tog("show_metrics","Metrics (CPU/RAM/DISK/TEMP)")}
  ${tog("show_mqtt","MQTT status")}
  ${tog("show_lxmf","LXMF Bridge")}
  ${tog("show_rnode","RNode (RF + nodes)")}
  ${tog("show_addresses","Addresses (I2P + Nomadnet)")}
  ${tog("show_services","Services status")}
  ${tog("show_buttons","Restart buttons")}
  ${tog("show_footer","Footer (RNS version)")}

  <div class="nrg-ed-sec">Metrics to show</div>
  <div class="nrg-ed-sub">${multicheck("metrics", NRG_METRICS)}</div>

  <div class="nrg-ed-sec">Services to show</div>
  <div class="nrg-ed-sub">${multicheck("services", NRG_SERVICES)}</div>

  <div class="nrg-ed-sec">Restart buttons</div>
  <div class="nrg-ed-sub">${multicheck("buttons", NRG_SERVICES)}</div>
</div>`;

    this.querySelectorAll("input[data-key]").forEach(el => {
      el.addEventListener("change", () => {
        const key = el.dataset.key;
        const val = el.dataset.type === "bool" ? el.checked : el.value;
        this._chk(key, val);
      });
    });

    this.querySelectorAll("input[data-list]").forEach(el => {
      el.addEventListener("change", () => {
        const listKey = el.dataset.list;
        const val = el.dataset.val;
        let arr = [...(this._config[listKey] || [])];
        if (el.checked) { if (!arr.includes(val)) arr.push(val); }
        else { arr = arr.filter(x => x !== val); }
        this._chk(listKey, arr);
      });
    });
  }
}

customElements.define("noema-rnsgate-card", NoemaRnsgateCard);
customElements.define("noema-rnsgate-card-editor", NoemaRnsgateCardEditor);

window.customCards = window.customCards || [];
window.customCards.push({
  type: "noema-rnsgate-card",
  name: "NOEMA RNSGate Card",
  description: "Configurable NOEMA HUD card for NOEMA RNSGate gateway",
});
