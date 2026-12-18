(function () {
  // Exact DStatus presets (from status.nicedev.de index.js Cr)
  const PRESETS = [
    { id: 'vercel-black',       label: 'Vercel 纯黑', brandColor: '#3b82f6', surfaceColor: '#ffffff', surfaceColorDark: '#0a0a0a' },
    { id: 'graphite-gray',      label: '石墨深灰',    brandColor: '#8b949e', surfaceColor: '#f4f4f5', surfaceColorDark: '#171717' },
    { id: 'classic-blue-black', label: '经典蓝黑',    brandColor: '#3b82f6', surfaceColor: '#f8fafc', surfaceColorDark: '#0f172a' },
    { id: 'warm-black',         label: '暖黑',        brandColor: '#f59e0b', surfaceColor: '#faf7f2', surfaceColorDark: '#1a1210' },
    { id: 'cool-black',         label: '冷黑',        brandColor: '#06b6d4', surfaceColor: '#f3f8fb', surfaceColorDark: '#0b1820' },
  ];

  // Exact DStatus glass & appearance defaults (from status.nicedev.de #ds-bootstrap)
  const DEFAULTS = {
    v: 3,
    mode: 'system',
    preset: 'vercel-black',
    glass: true,
    glassBlur: 8,
    glassLightOpacity: 0.18,
    glassDarkOpacity: 0.2,
    glassSaturation: 100,
    wallpaperEnabled: false,
    wallpaperUrl: '',
    wallpaperBrightness: 75,
    wallpaperBlur: 5,
  };

  const LS_KEY = 'cfw_ds_theme_v3';
  const mq = window.matchMedia ? window.matchMedia('(prefers-color-scheme: dark)') : null;

  // --- Exact DStatus color derivation math (cm / fi / Ua / Xd / em / gi / sa) ---
  function normHex(e) {
    const t = String(e || '').trim();
    if (!/^#(?:[0-9a-fA-F]{3}|[0-9a-fA-F]{6})$/.test(t)) return '';
    if (t.length === 4) return ('#' + t[1] + t[1] + t[2] + t[2] + t[3] + t[3]).toLowerCase();
    return t.toLowerCase();
  }
  function hexToRgb(e) {
    const t = normHex(e);
    return t ? [parseInt(t.slice(1, 3), 16), parseInt(t.slice(3, 5), 16), parseInt(t.slice(5, 7), 16)] : null;
  }
  function rgbToHex(e) {
    return '#' + e.map(t => Math.max(0, Math.min(255, Math.round(t))).toString(16).padStart(2, '0')).join('');
  }
  function rgbStr(e) {
    return e.map(t => Math.round(t)).join(', ');
  }
  function rgbToHsl([e, t, n]) {
    const s = e / 255, r = t / 255, i = n / 255;
    const o = Math.max(s, r, i), l = Math.min(s, r, i), u = (o + l) / 2;
    let c = 0, m = 0;
    if (o !== l) {
      const d = o - l;
      m = u > 0.5 ? d / (2 - o - l) : d / (o + l);
      c = o === s ? (r - i) / d + (r < i ? 6 : 0) : o === r ? (i - s) / d + 2 : (s - r) / d + 4;
      c /= 6;
    }
    return { h: c * 360, s: m * 100, l: u * 100 };
  }
  function hue2rgb(e, t, n) {
    let s = n;
    if (s < 0) s += 1;
    if (s > 1) s -= 1;
    if (s < 1 / 6) return e + (t - e) * 6 * s;
    if (s < 1 / 2) return t;
    if (s < 2 / 3) return e + (t - e) * (2 / 3 - s) * 6;
    return e;
  }
  function hslToRgb({ h, s, l }) {
    const hh = ((h % 360) + 360) % 360 / 360;
    const ss = Math.max(0, Math.min(100, s)) / 100;
    const ll = Math.max(0, Math.min(100, l)) / 100;
    if (ss === 0) return [ll * 255, ll * 255, ll * 255];
    const o = ll < 0.5 ? ll * (1 + ss) : ll + ss - ll * ss;
    const p = 2 * ll - o;
    return [hue2rgb(p, o, hh + 1 / 3) * 255, hue2rgb(p, o, hh) * 255, hue2rgb(p, o, hh - 1 / 3) * 255];
  }
  function clampSurface(hex, kind) {
    const rgb = hexToRgb(hex);
    if (!rgb) return '';
    const lim = kind === 'light' ? { minL: 92, maxL: 100, maxS: 55 } : { minL: 4, maxL: 18, maxS: 50 };
    const hsl = rgbToHsl(rgb);
    hsl.l = Math.min(Math.max(hsl.l, lim.minL), lim.maxL);
    hsl.s = Math.min(hsl.s, lim.maxS);
    return rgbToHex(hslToRgb(hsl));
  }
  function labL(rgb) {
    const lin = v => { const r = v / 255; return r <= 0.04045 ? r / 12.92 : Math.pow((r + 0.055) / 1.055, 2.4); };
    const y = 0.2126 * lin(rgb[0]) + 0.7152 * lin(rgb[1]) + 0.0722 * lin(rgb[2]);
    return y > 216 / 24389 ? 116 * Math.cbrt(y) - 16 : (24389 / 27) * y;
  }
  function mixRgb(a, b, w) {
    const s = Math.max(0, Math.min(1, w));
    return [0, 1, 2].map(i => a[i] * s + b[i] * (1 - s));
  }
  function deriveSurfaceVars(surfaceLight, surfaceDark) {
    const out = {};
    const sl = clampSurface(surfaceLight, 'light');
    const rl = hexToRgb(sl);
    if (sl && rl) {
      out['--ds-surface'] = sl;
      out['--ds-surface-rgb'] = rgbStr(rl);
      out['--ds-bg-light'] = rgbToHex(mixRgb([15, 23, 42], rl, 0.03));
    }
    const rd = hexToRgb(clampSurface(surfaceDark, 'dark'));
    if (!rl && !rd) return out;
    const o = rd || mixRgb(rl, [10, 10, 10], 0.26);
    const l = rd ? mixRgb(rd, [0, 0, 0], 0.7) : [0, 0, 0];
    const u = labL(o) - labL(l) >= 1.5 ? l : [0, 0, 0];
    out['--ds-surface-dark'] = rgbToHex(o);
    out['--ds-surface-dark-rgb'] = rgbStr(o);
    out['--ds-bg-dark'] = rgbToHex(u);
    out['--ds-bg-dark-rgb'] = rgbStr(u);
    return out;
  }

  function normalizeState(raw) {
    const s = Object.assign({}, DEFAULTS);
    if (!raw || typeof raw !== 'object') return s;
    const m = raw.mode === 'auto' ? 'system' : raw.mode;
    if (m === 'light' || m === 'dark' || m === 'system') s.mode = m;
    if (typeof raw.preset === 'string' && PRESETS.some(p => p.id === raw.preset)) s.preset = raw.preset;
    if (typeof raw.glass === 'boolean') s.glass = raw.glass;
    else if (typeof raw.glassEnabled === 'boolean') s.glass = raw.glassEnabled;
    if (raw.v >= 3) {
      if (Number.isFinite(Number(raw.glassBlur))) s.glassBlur = Math.max(0, Math.min(32, Number(raw.glassBlur)));
      if (Number.isFinite(Number(raw.glassLightOpacity))) {
        const v = Number(raw.glassLightOpacity);
        s.glassLightOpacity = v > 1 ? Math.min(1, v / 100) : Math.max(0.05, Math.min(1, v));
      }
      if (Number.isFinite(Number(raw.glassDarkOpacity))) {
        const v = Number(raw.glassDarkOpacity);
        s.glassDarkOpacity = v > 1 ? Math.min(1, v / 100) : Math.max(0.05, Math.min(1, v));
      }
      if (Number.isFinite(Number(raw.glassSaturation))) s.glassSaturation = Math.max(80, Math.min(200, Number(raw.glassSaturation)));
    }
    if (typeof raw.wallpaperEnabled === 'boolean') s.wallpaperEnabled = raw.wallpaperEnabled;
    if (typeof raw.wallpaperUrl === 'string') s.wallpaperUrl = raw.wallpaperUrl.trim();
    if (Number.isFinite(Number(raw.wallpaperBrightness))) s.wallpaperBrightness = Math.max(20, Math.min(100, Number(raw.wallpaperBrightness)));
    if (Number.isFinite(Number(raw.wallpaperBlur))) s.wallpaperBlur = Math.max(0, Math.min(24, Number(raw.wallpaperBlur)));
    if (raw._updated_at) s._updated_at = raw._updated_at;
    return s;
  }

  function loadInitial() {
    const srvRaw = (window.DATA && window.DATA.ui_theme) || null;
    let locRaw = null;
    try { locRaw = JSON.parse(localStorage.getItem(LS_KEY) || 'null'); } catch (e) {}
    if (!locRaw) {
      try { locRaw = JSON.parse(localStorage.getItem('subhub_ds_theme_v3') || 'null'); } catch (e) {}
    }
    if (!locRaw) {
      try {
        const leg = localStorage.getItem('theme') || localStorage.getItem('subhub_theme');
        if (leg === 'light' || leg === 'dark' || leg === 'auto') locRaw = { mode: leg === 'auto' ? 'system' : leg };
      } catch (e) {}
    }
    const srv = srvRaw && srvRaw.v >= 3 ? normalizeState(srvRaw) : null;
    const loc = locRaw ? normalizeState(locRaw) : null;
    if (srv && loc) {
      return (srv._updated_at || 0) > (loc._updated_at || 0) ? srv : loc;
    }
    return loc || srv || Object.assign({}, DEFAULTS);
  }

  function isValidWallpaperUrl(url) {
    const u = String(url || '').trim();
    return /^(https?:\/\/|\/)[^\s"'()<>]+$/i.test(u);
  }
  function escAttr(v) {
    return String(v || '').replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
  }

  let T = loadInitial();
  let menuOpen = false;
  let wpPanelOpen = false;
  let leaveTimer = 0;
  let syncTimer = 0;

  function isDarkNow() {
    return T.mode === 'dark' || (T.mode === 'system' && !!(mq && mq.matches));
  }

  function isModifiedFromDefault() {
    return (
      T.mode !== DEFAULTS.mode ||
      T.preset !== DEFAULTS.preset ||
      T.glass !== DEFAULTS.glass ||
      T.glassBlur !== DEFAULTS.glassBlur ||
      T.glassLightOpacity !== DEFAULTS.glassLightOpacity ||
      T.glassDarkOpacity !== DEFAULTS.glassDarkOpacity ||
      T.glassSaturation !== DEFAULTS.glassSaturation ||
      T.wallpaperEnabled !== DEFAULTS.wallpaperEnabled ||
      T.wallpaperUrl !== DEFAULTS.wallpaperUrl
    );
  }

  function persistLocal() {
    T.v = 3;
    T._updated_at = Date.now();
    try {
      localStorage.setItem(LS_KEY, JSON.stringify(T));
      localStorage.setItem('subhub_theme', T.mode === 'system' ? 'auto' : T.mode);
    } catch (e) {}
  }

  function scheduleCloudSync() {
    window.clearTimeout(syncTimer);
    syncTimer = window.setTimeout(() => {
      if (window.DATA && window.DATA.skip_ui_sync) return;
      const base = (window.DATA && typeof window.DATA.ui_base === 'string')
        ? window.DATA.ui_base
        : ((window.DATA && window.DATA.public_base) || '');
      fetch(base + '/api/ui', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'same-origin',
        body: JSON.stringify(T),
      }).catch(() => {});
    }, 450);
  }

  // Exact DStatus icons (clean 16px/14px Lucide-equivalent strokes matching DStatus)
  const ICONS = {
    'theme-light': '<svg class="ds-icon" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="4"/><path d="M12 2v2"/><path d="M12 20v2"/><path d="m4.93 4.93 1.41 1.41"/><path d="m17.66 17.66 1.41 1.41"/><path d="M2 12h2"/><path d="M20 12h2"/><path d="m6.34 17.66-1.41 1.41"/><path d="m19.07 4.93-1.41 1.41"/></svg>',
    'theme-dark': '<svg class="ds-icon" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M12 3a6 6 0 0 0 9 9 9 9 0 1 1-9-9Z"/></svg>',
    'theme-system': '<svg class="ds-icon" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><rect width="20" height="14" x="2" y="3" rx="2"/><line x1="8" x2="16" y1="21" y2="21"/><line x1="12" x2="12" y1="17" y2="21"/></svg>',
    'expand': '<svg class="ds-caret" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="m6 9 6 6 6-6"/></svg>',
    'appearance': '<svg class="ds-icon" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><circle cx="13.5" cy="6.5" r=".5" fill="currentColor"/><circle cx="17.5" cy="10.5" r=".5" fill="currentColor"/><circle cx="8.5" cy="7.5" r=".5" fill="currentColor"/><circle cx="6.5" cy="12.5" r=".5" fill="currentColor"/><path d="M12 2C6.5 2 2 6.5 2 12s4.5 10 10 10c.926 0 1.648-.746 1.648-1.688 0-.437-.18-.835-.437-1.125-.29-.289-.438-.652-.438-1.125a1.64 1.64 0 0 1 1.668-1.668h1.996c3.051 0 5.555-2.503 5.555-5.554C21.965 6.012 17.461 2 12 2z"/></svg>',
    'glass-effect': '<svg class="ds-icon" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M9.937 15.5A2 2 0 0 0 8.5 14.063l-6.135-1.582a.5.5 0 0 1 0-.962L8.5 9.936A2 2 0 0 0 9.937 8.5l1.582-6.135a.5.5 0 0 1 .963 0L14.063 8.5A2 2 0 0 0 15.5 9.937l6.135 1.581a.5.5 0 0 1 0 .964L15.5 14.063a2 2 0 0 0-1.437 1.437l-1.582 6.135a.5.5 0 0 1-.963 0z"/></svg>',
    'wallpaper': '<svg class="ds-icon" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><rect width="18" height="18" x="3" y="3" rx="2" ry="2"/><circle cx="9" cy="9" r="2"/><path d="m21 15-3.086-3.086a2 2 0 0 0-2.828 0L6 21"/></svg>',
    'reset': '<svg class="ds-icon" width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 12a9 9 0 1 0 9-9 9.75 9.75 0 0 0-6.74 2.74L3 8"/><path d="M3 3v5h5"/></svg>',
  };

  function injectStyle() {
    if (document.getElementById('ds-theme-engine-css')) return;
    const st = document.createElement('style');
    st.id = 'ds-theme-engine-css';
    st.textContent = `
      /* Exact DStatus Glass & Theme Dropdown CSS (1:1 from status.nicedev.de index.css) */
      :root {
        --ds-accent: #3b82f6;
        --ds-surface: #ffffff;
        --ds-surface-rgb: 255, 255, 255;
        --ds-surface-dark: #0a0a0a;
        --ds-surface-dark-rgb: 10, 10, 10;
        --ds-bg-light: #f8f8f9;
        --ds-bg-dark: #000000;
        --ds-bg-dark-rgb: 0, 0, 0;
        --glass-blur: 8px;
        --glass-saturation: 100%;
        --glass-contrast: 1;
        --glass-brightness: 1;
        --glass-light-opacity: .18;
        --glass-dark-opacity: .2;
        --accent-color: var(--ds-accent);
        --accent-light-color: color-mix(in srgb, var(--accent-color) 12%, transparent);
        --bg-color: var(--ds-bg-light);
        --card-bg-color: var(--ds-surface);
        --card-surface-bg: var(--card-bg-color);
        --overlay-surface-bg: var(--card-bg-color);
        --navbar-bg: var(--card-bg-color);
        --footer-bg: var(--card-bg-color);
        --text-color: #1e293b;
        --secondary-text-color: #475569;
        --tertiary-text-color: #64748b;
        --hover-bg-color: rgba(15, 23, 42, .07);
        --border-color: rgba(15, 23, 42, .1);
        --border-hover-color: rgba(15, 23, 42, .18);
        --divider-color: rgba(15, 23, 42, .06);
        --progress-bg-color: #f3f4f6;
        --card-shadow: 0 2px 2px rgb(0 0 0 / .04);
        --shadow-md: 0 1px 1px rgb(0 0 0 / .02), 0 4px 8px -4px rgb(0 0 0 / .04), 0 16px 24px -8px rgb(0 0 0 / .06);
        --shadow-lg: 0 1px 1px rgb(0 0 0 / .02), 0 8px 16px -4px rgb(0 0 0 / .04), 0 24px 32px -8px rgb(0 0 0 / .06);
        --menu-active-bg-mix: 12%;
        --menu-active-fg-mix: 78%;
      }
      :root.dark {
        --bg-color: var(--ds-bg-dark);
        --card-bg-color: var(--ds-surface-dark);
        --card-surface-bg: var(--card-bg-color);
        --overlay-surface-bg: var(--card-bg-color);
        --navbar-bg: var(--card-bg-color);
        --footer-bg: var(--card-bg-color);
        --text-color: #ededed;
        --secondary-text-color: #a0a0a0;
        --tertiary-text-color: #8a8a8a;
        --hover-bg-color: rgba(255, 255, 255, .08);
        --border-color: rgba(255, 255, 255, .11);
        --border-hover-color: rgba(255, 255, 255, .2);
        --divider-color: rgba(255, 255, 255, .08);
        --progress-bg-color: rgba(64, 64, 64, .5);
        --card-shadow: 0 1px 2px rgb(0 0 0 / .16);
        --shadow-md: 0 2px 2px rgb(0 0 0 / .32), 0 8px 8px -8px rgb(0 0 0 / .16);
        --shadow-lg: 0 2px 2px rgb(0 0 0 / .32), 0 8px 16px -4px rgb(0 0 0 / .2), 0 24px 32px -8px rgb(0 0 0 / .24);
        --menu-active-bg-mix: 18%;
        --menu-active-fg-mix: 64%;
      }

      /* Exact DStatus Glass ON overrides (0.18 light / 0.20 dark + blur 8px saturate 100%) */
      :root[data-glass="on"]:not(.dark) {
        --overlay-surface-bg: rgba(var(--ds-surface-rgb), var(--glass-light-opacity));
        --navbar-bg: rgba(255, 255, 255, var(--glass-light-opacity));
        --footer-bg: rgba(255, 255, 255, var(--glass-light-opacity));
      }
      :root.dark[data-glass="on"] {
        --overlay-surface-bg: rgba(var(--ds-surface-dark-rgb), var(--glass-dark-opacity));
        --navbar-bg: rgba(var(--ds-surface-dark-rgb), var(--glass-dark-opacity));
        --footer-bg: rgba(var(--ds-surface-dark-rgb), var(--glass-dark-opacity));
      }
      /* Cards turn translucent glass ONLY when wallpaper is active, 1:1 with DStatus */
      :root[data-glass="on"]:not(.dark)[data-wallpaper] {
        --card-surface-bg: rgba(var(--ds-surface-rgb), var(--glass-light-opacity));
      }
      :root.dark[data-glass="on"][data-wallpaper] {
        --card-surface-bg: rgba(var(--ds-surface-dark-rgb), var(--glass-dark-opacity));
      }

      html[data-glass="on"] .ds-nav-bg,
      html[data-glass="on"] .ds-menu,
      html[data-glass="on"] .ds-footer,
      html[data-glass="on"] .ds-list-head {
        will-change: backdrop-filter;
        backdrop-filter: blur(var(--glass-blur)) saturate(var(--glass-saturation)) contrast(var(--glass-contrast)) brightness(var(--glass-brightness, 1));
        -webkit-backdrop-filter: blur(var(--glass-blur)) saturate(var(--glass-saturation)) contrast(var(--glass-contrast)) brightness(var(--glass-brightness, 1));
      }
      html[data-glass="on"] .modal-box {
        backdrop-filter: blur(18px) saturate(140%);
        -webkit-backdrop-filter: blur(18px) saturate(140%);
      }
      html[data-glass="off"] .ds-nav-bg,
      html[data-glass="off"] .ds-menu,
      html[data-glass="off"] .ds-footer,
      html[data-glass="off"] .ds-list-head,
      html[data-glass="off"] .modal-box {
        backdrop-filter: none;
        -webkit-backdrop-filter: none;
      }

      /* Wallpaper glass cards */
      html[data-wallpaper="image"] body {
        background-color: transparent !important;
        position: relative;
      }
      html[data-glass="on"][data-wallpaper] .glass-card {
        position: relative;
        z-index: 0;
        background-color: transparent !important;
      }
      html[data-glass="on"][data-wallpaper] .glass-card::before {
        content: "";
        position: absolute;
        inset: 0;
        z-index: -1;
        border-radius: inherit;
        background-color: var(--card-surface-bg);
        backdrop-filter: blur(var(--glass-blur)) saturate(var(--glass-saturation)) contrast(var(--glass-contrast)) brightness(var(--glass-brightness, 1));
        -webkit-backdrop-filter: blur(var(--glass-blur)) saturate(var(--glass-saturation)) contrast(var(--glass-contrast)) brightness(var(--glass-brightness, 1));
        pointer-events: none;
      }
      html[data-wallpaper="image"] body::before {
        content: "";
        position: fixed;
        inset: -24px;
        z-index: -1;
        background-image: var(--wallpaper-image);
        background-position: center;
        background-size: cover;
        background-repeat: no-repeat;
        filter: var(--wallpaper-filter, brightness(0.75) blur(5px));
        transform: scale(1.04);
        pointer-events: none;
      }
      .ds-brand-logo { padding: 0 !important; overflow: hidden; border: 0 !important; background: transparent !important; box-shadow: none !important; }
      .ds-brand-logo svg { width: 100%; height: 100%; display: block; }
      .ds-menu { width: 12.25rem !important; min-width: 12.25rem !important; }
      .ds-menu-body { max-height: 540px !important; padding: .45rem !important; }
      .ds-menu-row-btn {
        display: inline-flex; align-items: center; gap: .45rem;
        padding: 0; border: 0; background: transparent; color: var(--secondary-text-color);
        font-size: 12px; font-family: inherit; cursor: pointer;
      }
      .ds-menu-row-btn:hover { color: var(--text-color); }
      .ds-menu-row-btn .ds-wp-caret { width: 12px; height: 12px; opacity: .7; transition: transform .18s ease; }
      .ds-menu-row-btn[aria-expanded="true"] .ds-wp-caret { transform: rotate(180deg); }
      .ds-wp-panel {
        margin: .1rem 0 .25rem;
        padding: .42rem .45rem;
        border: 1px solid var(--border-color);
        border-radius: .45rem;
        background-color: var(--fill-1, rgba(127,127,127,.07));
        width: 100%;
        min-width: 0;
        box-sizing: border-box;
      }
      .ds-nav-sheet .ds-wp-panel { width: 100%; margin: .25rem 0 .45rem; }
      .ds-wp-input {
        width: 100% !important; height: 26px !important; min-height: 26px !important;
        padding: 0 .45rem !important;
        border: 1px solid var(--border-color) !important; border-radius: .35rem !important;
        background-color: var(--card-bg-color) !important; color: var(--text-color) !important;
        font-size: 11.5px !important; font-family: inherit !important; line-height: 24px !important;
        box-sizing: border-box !important; outline: none;
      }
      .ds-wp-input:focus { border-color: var(--accent-color) !important; }
      .ds-wp-actions { display: flex; align-items: center; gap: .3rem; margin-top: .35rem; }
      .ds-wp-btn {
        flex: 1 1 0; height: 24px; padding: 0 .4rem;
        border: 1px solid var(--border-color); border-radius: .35rem;
        background-color: var(--card-bg-color); color: var(--text-color);
        font-size: 11px; font-weight: 500; font-family: inherit; cursor: pointer;
        transition: background-color .14s, border-color .14s;
      }
      .ds-wp-btn:hover { background-color: var(--hover-bg-color); }
      .ds-wp-btn--primary {
        background-color: var(--accent-color); border-color: var(--accent-color); color: #fff;
      }
      .ds-wp-btn--primary:hover { filter: brightness(1.06); background-color: var(--accent-color); }
      .ds-wp-sliders { margin-top: .4rem; display: flex; flex-direction: column; gap: .25rem; }
      .ds-wp-slider-row { display: flex; flex-direction: column; gap: 1px; }
      .ds-wp-slider-head {
        display: flex; align-items: center; justify-content: space-between;
        font-size: 10.5px; color: var(--secondary-text-color);
      }
      .ds-wp-slider-val { font-family: var(--font-mono, monospace); font-size: 10.5px; color: var(--text-color); }
      .ds-wp-range { width: 100%; height: 4px; margin: 2px 0; accent-color: var(--accent-color); cursor: pointer; }


      /* Exact DStatus Theme Trigger & Dropdown Menu (.ds-menu) */
      .ds-theme-wrap { position: relative; display: inline-flex; align-items: center; }
      .ds-nav-link--theme {
        color: color-mix(in srgb, var(--accent-color) 54%, var(--secondary-text-color)) !important;
      }
      .ds-nav-link--theme:hover {
        color: var(--text-color) !important;
      }
      .ds-caret { transition: transform .2s ease; }
      .ds-nav-link--theme[aria-expanded="true"] .ds-caret { transform: rotate(180deg); }

      .ds-menu {
        position: absolute;
        top: 100%;
        right: 0;
        z-index: 50;
        margin-top: .25rem;
        width: max-content;
        min-width: 10rem;
        max-width: calc(100vw - 2rem);
        border: 1px solid var(--border-color);
        border-radius: .375rem;
        background-color: var(--overlay-surface-bg);
        box-shadow: var(--shadow-md);
        opacity: 0;
        visibility: hidden;
        transform: translateY(-.5rem);
        transition: opacity .2s, visibility .2s, transform .2s;
      }
      .ds-menu[data-open="true"] {
        opacity: 1;
        visibility: visible;
        transform: none;
      }
      .ds-menu-body {
        max-height: 400px;
        overflow-y: auto;
        padding: .5rem;
      }
      .ds-menu-item {
        display: flex;
        width: 100%;
        align-items: center;
        gap: .75rem;
        padding: .5rem .75rem;
        border: 0;
        border-radius: .375rem;
        background: transparent;
        color: var(--text-color);
        font-size: 14px;
        font-family: inherit;
        line-height: 1.4;
        text-align: left;
        white-space: nowrap;
        cursor: pointer;
        transition: background-color .15s, color .15s;
      }
      .ds-menu-item + .ds-menu-item { margin-top: .25rem; }
      .ds-menu-item .ds-icon { color: var(--secondary-text-color); flex-shrink: 0; }
      .ds-menu-item:hover { background-color: var(--hover-bg-color); }
      .ds-menu-item[aria-checked="true"] {
        background-color: color-mix(in srgb, var(--accent-color) var(--menu-active-bg-mix, 15%), transparent);
      }
      .ds-menu-item[aria-checked="true"],
      .ds-menu-item[aria-checked="true"] .ds-icon {
        color: color-mix(in srgb, var(--accent-color) var(--menu-active-fg-mix, 70%), var(--text-color));
      }
      .ds-menu-divider {
        height: 1px;
        margin: .25rem 0;
        background-color: var(--divider-color);
      }
      .ds-menu-palette {
        padding: .5rem .75rem;
      }
      .ds-menu-palette-head {
        display: flex;
        align-items: center;
        gap: .5rem;
        margin-bottom: .5rem;
        font-size: 12px;
        color: var(--secondary-text-color);
      }
      .ds-swatch-group {
        display: flex;
        align-items: center;
        gap: .375rem;
        flex-wrap: wrap;
      }
      .ds-swatch {
        display: flex;
        width: 1.25rem;
        height: 1.25rem;
        overflow: hidden;
        flex-shrink: 0;
        padding: 0;
        border: 2px solid var(--border-color);
        border-radius: .375rem;
        background: transparent;
        cursor: pointer;
        transition: transform .15s, box-shadow .15s, border-color .15s;
      }
      .ds-swatch > span {
        flex: 1 1 0;
        min-width: 0;
        height: 100%;
        background-color: var(--swatch-color);
      }
      .ds-swatch:hover { transform: scale(1.15); }
      .ds-swatch[aria-checked="true"] {
        border-color: var(--accent-color);
        box-shadow: 0 0 0 2px var(--accent-light-color);
      }
      .ds-menu-row {
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: .75rem;
        padding: .5rem .75rem;
        font-size: 12px;
        color: var(--secondary-text-color);
      }
      .ds-menu-row-lbl {
        display: inline-flex;
        align-items: center;
        gap: .5rem;
        white-space: nowrap;
      }
      .ds-switch {
        position: relative;
        display: inline-flex;
        flex-shrink: 0;
        width: 2.25rem;
        height: 1.25rem;
        padding: 0;
        border: 0;
        border-radius: 9999px;
        background-color: var(--progress-bg-color);
        transition: background-color .15s;
        cursor: pointer;
      }
      .ds-switch::after {
        content: "";
        position: absolute;
        top: 2px;
        left: 2px;
        width: 1rem;
        height: 1rem;
        border-radius: 9999px;
        background-color: var(--ds-surface);
        box-shadow: 0 1px 2px rgba(0,0,0,.22);
        transition: transform .15s;
      }
      .ds-switch[aria-checked="true"] { background-color: var(--accent-color); }
      .ds-switch[aria-checked="true"]::after { transform: translate(1rem); }

      .ds-menu-reset {
        display: flex;
        width: 100%;
        align-items: center;
        gap: .375rem;
        padding: .375rem .75rem;
        border: 0;
        border-radius: .5rem;
        background: transparent;
        color: var(--tertiary-text-color);
        font-size: 11px;
        font-family: inherit;
        line-height: 1;
        cursor: pointer;
        transition: background-color .15s, color .15s;
      }
      .ds-menu-reset:hover {
        color: var(--secondary-text-color);
        background-color: var(--hover-bg-color);
      }
    
      /* Exact DStatus Mobile/Tablet Top-Right Collapsible Menu (.ds-nav-compact + .ds-nav-sheet) */
      .ds-nav-compact {
        display: none;
        align-items: center; justify-content: center;
        width: 40px; height: 40px; padding: 0; margin: 0;
        border: 1px solid transparent; border-radius: .4375rem;
        background: transparent; color: var(--text-color);
        cursor: pointer; flex-shrink: 0;
        transition: background-color .15s, color .15s, border-color .15s;
      }
      .ds-nav-compact:hover { background-color: var(--hover-bg-color); }
      @media (max-width: 900px) {
        .ds-nav-layout { grid-template-columns: minmax(0, 1fr) auto !important; }
        .ds-nav-layout > :not(.ds-brand):not(.ds-nav-compact) { display: none !important; }
        .ds-nav-layout > .ds-nav-compact { display: inline-flex !important; justify-self: end; }
      }
      @media (max-width: 639.98px) {
        .ds-nav { height: calc(3.5rem + env(safe-area-inset-top)) !important; }
        .ds-nav-spacer { height: calc(3.5rem + env(safe-area-inset-top)) !important; }
      }

      .ds-sheet-backdrop {
        position: fixed; inset: 0; z-index: 120;
        background-color: rgba(15, 23, 42, .48);
        backdrop-filter: blur(6px); -webkit-backdrop-filter: blur(6px);
        display: flex; align-items: flex-end; justify-content: center;
        opacity: 0; visibility: hidden; pointer-events: none;
        transition: opacity .18s ease, visibility .18s ease;
      }
      :root.dark .ds-sheet-backdrop { background-color: rgba(0, 0, 0, .64); }
      .ds-sheet-backdrop[data-open="true"] {
        opacity: 1; visibility: visible; pointer-events: auto;
      }
      .ds-nav-sheet {
        width: 100%; max-width: 100%; max-height: 92dvh;
        display: flex; flex-direction: column; overflow: hidden;
        background-color: var(--card-bg-color);
        color: var(--text-color);
        border: 1px solid var(--border-color); border-bottom: 0;
        border-radius: 16px 16px 0 0;
        box-shadow: var(--shadow-lg, var(--shadow-md));
        transform: translate3d(0, 20px, 0);
        transition: transform .22s cubic-bezier(.2, .8, .2, 1);
      }
      .ds-sheet-backdrop[data-open="true"] .ds-nav-sheet { transform: translate3d(0, 0, 0); }
      @media (min-width: 761px) {
        .ds-sheet-backdrop { align-items: flex-start; justify-content: flex-end; padding: 4.5rem 1rem 1rem; }
        .ds-nav-sheet {
          width: 340px; max-width: calc(100vw - 2rem); max-height: calc(100dvh - 5.5rem);
          border-bottom: 1px solid var(--border-color); border-radius: 14px;
          transform: translate3d(0, -8px, 0);
        }
      }
      .ds-nav-sheet-head {
        display: flex; align-items: center; gap: .625rem;
        padding: .85rem .85rem .85rem 1.05rem;
        border-bottom: 1px solid var(--divider-color); flex-shrink: 0;
      }
      .ds-nav-sheet-head .ds-brand-logo { width: 1.45rem; height: 1.45rem; flex-shrink: 0; display: grid; place-items: center; }
      .ds-nav-sheet-name {
        flex: 1 1 auto; min-width: 0; font-size: 16px; font-weight: 600;
        line-height: 1.35; overflow: hidden; text-overflow: ellipsis; white-space: nowrap;
      }
      .ds-nav-sheet-close {
        width: 34px; height: 34px; border: 1px solid transparent; border-radius: .5rem;
        background: transparent; color: var(--secondary-text-color);
        display: inline-flex; align-items: center; justify-content: center;
        cursor: pointer; flex-shrink: 0;
      }
      .ds-nav-sheet-close:hover { background-color: var(--hover-bg-color); color: var(--text-color); }
      .ds-nav-sheet-body {
        overflow-y: auto; -webkit-overflow-scrolling: touch;
        padding: .35rem .85rem max(1.15rem, env(safe-area-inset-bottom));
      }
      .ds-nav-sheet-label {
        margin: .85rem .5rem .4rem; font-size: 12px; font-weight: 600;
        color: var(--secondary-text-color);
      }
      .ds-nav-sheet-section:first-child .ds-nav-sheet-label { margin-top: .35rem; }
      .ds-nav-sheet .ds-menu-item {
        min-height: 2.75rem; padding: .55rem .75rem; border-radius: .5rem;
        font-size: 14px; gap: .7rem;
      }
      .ds-nav-sheet .ds-menu-item[aria-current="page"] {
        color: var(--text-color); background-color: var(--hover-bg-color); font-weight: 600;
      }
      .ds-nav-sheet-badge {
        margin-left: auto; display: inline-flex; align-items: center; gap: 6px;
        font-size: 11.5px; color: var(--secondary-text-color);
      }
      .ds-nav-sheet-modes {
        display: flex; gap: 3px; padding: 3px; margin: 0 0 .35rem;
        background-color: var(--fill-1, rgba(127,127,127,.08));
        border: 1px solid var(--border-color); border-radius: .6rem;
      }
      .ds-nav-sheet-modes > button {
        flex: 1 1 0; height: 36px; border: 0; border-radius: .45rem;
        background: transparent; color: var(--secondary-text-color);
        font-size: 13px; font-weight: 500; font-family: inherit;
        display: inline-flex; align-items: center; justify-content: center; gap: 6px;
        cursor: pointer; transition: all .15s;
      }
      .ds-nav-sheet-modes > button[aria-pressed="true"] {
        background-color: var(--segment-selected-bg, var(--card-bg-color));
        color: var(--text-color); font-weight: 600;
        box-shadow: var(--segment-selected-shadow, 0 1px 2px rgba(0,0,0,.12));
      }
      .ds-nav-sheet-extras { padding: .25rem 0 .25rem; }
      .ds-nav-sheet-extras .ds-swatch { width: 1.75rem; height: 1.75rem; border-radius: .45rem; }
      .ds-nav-sheet-extras .ds-swatch-group { gap: .5rem; }
      .ds-nav-sheet-caret { margin-left: auto; transition: transform .18s ease; }
      .ds-menu-item[aria-expanded="true"] .ds-nav-sheet-caret { transform: rotate(180deg); }
      .ds-nav-sheet-user {
        display: flex; align-items: center; gap: .65rem;
        padding: .5rem .75rem; font-size: 13px; color: var(--secondary-text-color);
      }

    `;
    document.head.appendChild(st);
  }


  const BRAND_SVG_LIGHT = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64"><defs><linearGradient id="cfBgL" x1="8" y1="4" x2="56" y2="60" gradientUnits="userSpaceOnUse"><stop offset="0%" stop-color="#ffffff"/><stop offset="100%" stop-color="#fff4ea"/></linearGradient></defs><rect width="64" height="64" rx="16" fill="url(#cfBgL)"/><rect x="1.5" y="1.5" width="61" height="61" rx="14.5" fill="none" stroke="#0f172a" stroke-opacity=".12" stroke-width="2"/><path d="M35.5 13 18 35h13l-2.5 16L46 29H33l2.5-16Z" fill="#f38020" stroke="#ea580c" stroke-width="1.5" stroke-linejoin="round"/></svg>';
  const BRAND_SVG_DARK = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64"><defs><linearGradient id="cfBgD" x1="8" y1="4" x2="56" y2="60" gradientUnits="userSpaceOnUse"><stop offset="0%" stop-color="#1b1c22"/><stop offset="100%" stop-color="#0a0a0d"/></linearGradient></defs><rect width="64" height="64" rx="16" fill="url(#cfBgD)"/><rect x="1.5" y="1.5" width="61" height="61" rx="14.5" fill="none" stroke="#ffffff" stroke-opacity=".14" stroke-width="2"/><path d="M35.5 13 18 35h13l-2.5 16L46 29H33l2.5-16Z" fill="#f38020" stroke="#fb923c" stroke-width="1.5" stroke-linejoin="round"/></svg>';
  function syncBrandIcons(dark) {
    const svg = dark ? BRAND_SVG_DARK : BRAND_SVG_LIGHT;
    const uri = 'data:image/svg+xml,' + encodeURIComponent(svg);
    let svgLink = null;
    document.querySelectorAll('link[rel="icon"]').forEach(el => {
      if (el.getAttribute('type') === 'image/svg+xml') svgLink = el;
      else if (el.getAttribute('type') === 'image/x-icon') el.remove();
    });
    if (!svgLink) {
      svgLink = document.createElement('link');
      svgLink.rel = 'icon';
      svgLink.type = 'image/svg+xml';
      (document.head || document.documentElement).appendChild(svgLink);
    }
    svgLink.href = uri;
    document.querySelectorAll('.ds-brand-logo').forEach(box => {
      box.innerHTML = svg;
    });
  }

  function applyAppearance() {
    injectStyle();
    const dark = isDarkNow();
    const html = document.documentElement;
    html.classList.toggle('dark', dark);
    html.setAttribute('data-glass', T.glass ? 'on' : 'off');

    const preset = PRESETS.find(p => p.id === T.preset) || PRESETS[0];
    const derived = deriveSurfaceVars(preset.surfaceColor, preset.surfaceColorDark);
    const root = html.style;

    root.setProperty('--ds-accent', preset.brandColor);
    root.setProperty('--accent', preset.brandColor);
    const ar = hexToRgb(preset.brandColor) || [59, 130, 246];
    root.setProperty('--accent-soft', `rgba(${ar[0]}, ${ar[1]}, ${ar[2]}, ${dark ? 0.16 : 0.12})`);

    Object.entries(derived).forEach(([k, v]) => root.setProperty(k, v));

    root.setProperty('--glass-blur', `${Math.max(0, Number(T.glassBlur) || 8)}px`);
    root.setProperty('--glass-saturation', `${Math.max(80, Number(T.glassSaturation) || 100)}%`);
    root.setProperty('--glass-light-opacity', String(T.glassLightOpacity));
    root.setProperty('--glass-dark-opacity', String(T.glassDarkOpacity));

    const wpUrl = T.wallpaperEnabled && isValidWallpaperUrl(T.wallpaperUrl) ? T.wallpaperUrl.trim() : '';
    if (wpUrl) {
      html.setAttribute('data-wallpaper', 'image');
      root.setProperty('--wallpaper-image', `url("${wpUrl.replace(/["\\]/g, '\\$&')}")`);
      const br = (Math.max(20, Math.min(100, Number(T.wallpaperBrightness) || 75)) / 100).toFixed(2);
      const wb = Math.max(0, Math.min(24, Number(T.wallpaperBlur) || 0));
      root.setProperty('--wallpaper-filter', `brightness(${br}) blur(${wb}px)`);
    } else {
      html.removeAttribute('data-wallpaper');
      root.removeProperty('--wallpaper-image');
      root.removeProperty('--wallpaper-filter');
    }

    const mc = document.getElementById('metaThemeColor');
    if (mc) mc.content = dark ? (derived['--ds-bg-dark'] || '#000000') : (derived['--ds-bg-light'] || '#f8f8f9');

    syncBrandIcons(dark);
    syncMenuDOM();
    try {
      window.dispatchEvent(new CustomEvent('ds-theme-change', { detail: { dark, state: Object.assign({}, T) } }));
    } catch (e) {}
  }

  function renderMenuHTML() {
    const dark = isDarkNow();
    const triggerIcon = T.mode === 'system' ? 'theme-system' : dark ? 'theme-dark' : 'theme-light';
    const modes = [
      { mode: 'light', icon: 'theme-light', label: '日间模式' },
      { mode: 'dark', icon: 'theme-dark', label: '夜间模式' },
      { mode: 'system', icon: 'theme-system', label: '系统适配' },
    ];
    const modeItems = modes.map(m => (
      `<button type="button" role="menuitemradio" class="ds-menu-item" data-mode="${m.mode}" aria-checked="${T.mode === m.mode}">` +
      `${ICONS[m.icon]}<span>${m.label}</span></button>`
    )).join('');

    const swatches = PRESETS.map(p => {
      const c1 = dark ? p.surfaceColorDark : p.surfaceColor;
      const c2 = 'var(--bg-color)';
      const c3 = p.brandColor;
      return (
        `<button type="button" role="radio" class="ds-swatch" data-preset="${p.id}" ` +
        `aria-checked="${T.preset === p.id}" aria-label="${p.label}" title="${p.label}">` +
        `<span style="--swatch-color:${c1}"></span>` +
        `<span style="--swatch-color:${c2}"></span>` +
        `<span style="--swatch-color:${c3}"></span>` +
        `</button>`
      );
    }).join('');

    const wpPanel = wpPanelOpen ? (
      `<div class="ds-wp-panel" id="dsWpPanel">` +
        `<input type="url" class="ds-wp-input" id="dsWpUrlInput" placeholder="https://... 壁纸图片 URL" value="${escAttr(T.wallpaperUrl)}">` +
        `<div class="ds-wp-actions">` +
          `<button type="button" class="ds-wp-btn ds-wp-btn--primary" id="dsWpApply">应用</button>` +
          `<button type="button" class="ds-wp-btn" id="dsWpClear">清除</button>` +
        `</div>` +
        `<div class="ds-wp-sliders">` +
          `<label class="ds-wp-slider-row">` +
            `<span class="ds-wp-slider-head"><span>亮度</span><span class="ds-wp-slider-val" id="dsWpBrVal">${Math.round(T.wallpaperBrightness)}%</span></span>` +
            `<input type="range" class="ds-wp-range" id="dsWpBrRange" min="20" max="100" step="1" value="${Math.round(T.wallpaperBrightness)}">` +
          `</label>` +
          `<label class="ds-wp-slider-row">` +
            `<span class="ds-wp-slider-head"><span>模糊</span><span class="ds-wp-slider-val" id="dsWpBlurVal">${Math.round(T.wallpaperBlur)}px</span></span>` +
            `<input type="range" class="ds-wp-range" id="dsWpBlurRange" min="0" max="24" step="1" value="${Math.round(T.wallpaperBlur)}">` +
          `</label>` +
        `</div>` +
      `</div>`
    ) : '';

    const wpRow = (
      `<div class="ds-menu-row">` +
        `<button type="button" class="ds-menu-row-btn" id="dsWpTogglePanel" aria-expanded="${wpPanelOpen}">` +
          `${ICONS.wallpaper}<span>壁纸</span>` +
          `<svg class="ds-wp-caret" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="m6 9 6 6 6-6"/></svg>` +
        `</button>` +
        `<button type="button" role="switch" class="ds-switch" id="dsSwWallpaper" aria-checked="${T.wallpaperEnabled && isValidWallpaperUrl(T.wallpaperUrl)}" aria-label="壁纸"></button>` +
      `</div>` +
      wpPanel
    );

    const resetBlock = isModifiedFromDefault() ? (
      `<div class="ds-menu-divider"></div>` +
      `<button type="button" class="ds-menu-reset" id="dsBtnReset">${ICONS.reset}<span>恢复站点默认</span></button>`
    ) : '';

    return `
      <button type="button" class="ds-nav-link ds-nav-link--theme" id="dsThemeTrigger" aria-label="主题与外观" aria-haspopup="true" aria-expanded="${menuOpen}">
        <span style="display:inline-flex;align-items:center;gap:6px">
          <span id="dsTriggerIco" style="display:inline-flex;align-items:center">${ICONS[triggerIcon]}</span>
          <span class="hide-sm" style="font-size:13.5px;font-weight:500;line-height:1">主题</span>
          <span class="hide-sm" style="display:inline-flex;align-items:center">${ICONS.expand}</span>
        </span>
      </button>
      <div class="ds-menu" id="dsThemeMenu" data-open="${menuOpen}" role="menu">
        <div class="ds-menu-body">
          ${modeItems}
          <div class="ds-menu-divider"></div>
          <div class="ds-menu-palette">
            <div class="ds-menu-palette-head">${ICONS.appearance}<span>配色</span></div>
            <div class="ds-swatch-group" role="radiogroup" aria-label="配色预设">${swatches}</div>
          </div>
          ${wpRow}
          <div class="ds-menu-row">
            <span class="ds-menu-row-lbl">${ICONS['glass-effect']}<span>玻璃</span></span>
            <button type="button" role="switch" class="ds-switch" id="dsSwGlass" aria-checked="${T.glass}" aria-label="玻璃"></button>
          </div>
          ${resetBlock}
        </div>
      </div>
    `;
  }

  function setMenuOpen(open) {
    menuOpen = !!open;
    const menu = document.getElementById('dsThemeMenu');
    const trig = document.getElementById('dsThemeTrigger');
    if (menu) menu.setAttribute('data-open', menuOpen ? 'true' : 'false');
    if (trig) trig.setAttribute('aria-expanded', menuOpen ? 'true' : 'false');
  }

  function syncMenuDOM() {
    const slot = document.getElementById('dsThemeMenuSlot');
    if (!slot || !slot.dataset.mounted) return;
    slot.innerHTML = renderMenuHTML();
    bindMenuEvents(slot);
  }

  function bindMenuEvents(slot) {
    const trig = slot.querySelector('#dsThemeTrigger');
    if (trig) {
      trig.onclick = (e) => {
        e.stopPropagation();
        setMenuOpen(!menuOpen);
      };
    }

    slot.querySelectorAll('[data-mode]').forEach(btn => {
      btn.onclick = () => {
        T.mode = btn.dataset.mode;
        persistLocal();
        applyAppearance();
        scheduleCloudSync();
        setMenuOpen(false);
      };
    });

    slot.querySelectorAll('[data-preset]').forEach(btn => {
      btn.onclick = () => {
        T.preset = btn.dataset.preset;
        persistLocal();
        applyAppearance();
        scheduleCloudSync();
      };
    });

    const swGlass = slot.querySelector('#dsSwGlass');
    if (swGlass) {
      swGlass.onclick = () => {
        T.glass = !T.glass;
        persistLocal();
        applyAppearance();
        scheduleCloudSync();
      };
    }

    const swWp = slot.querySelector('#dsSwWallpaper');
    if (swWp) {
      swWp.onclick = () => {
        if (!T.wallpaperEnabled || !isValidWallpaperUrl(T.wallpaperUrl)) {
          if (!isValidWallpaperUrl(T.wallpaperUrl)) {
            wpPanelOpen = true;
            T.wallpaperEnabled = true;
            persistLocal();
            applyAppearance();
            scheduleCloudSync();
            const inp = slot.querySelector('#dsWpUrlInput');
            if (inp) inp.focus();
            return;
          }
          T.wallpaperEnabled = true;
        } else {
          T.wallpaperEnabled = false;
        }
        persistLocal();
        applyAppearance();
        scheduleCloudSync();
      };
    }

    const wpToggle = slot.querySelector('#dsWpTogglePanel');
    if (wpToggle) {
      wpToggle.onclick = () => {
        wpPanelOpen = !wpPanelOpen;
        syncMenuDOM();
        if (wpPanelOpen) {
          const inp = slot.querySelector('#dsWpUrlInput');
          if (inp && !T.wallpaperUrl) inp.focus();
        }
      };
    }

    const wpInput = slot.querySelector('#dsWpUrlInput');
    const wpApply = slot.querySelector('#dsWpApply');
    const wpClear = slot.querySelector('#dsWpClear');
    function applyWpInputUrl() {
      if (!wpInput) return;
      const u = wpInput.value.trim();
      if (!u) {
        T.wallpaperUrl = '';
        T.wallpaperEnabled = false;
      } else if (isValidWallpaperUrl(u)) {
        T.wallpaperUrl = u;
        T.wallpaperEnabled = true;
      } else {
        wpInput.setCustomValidity('请输入以 https://、http:// 或 / 开头的有效图片地址');
        wpInput.reportValidity();
        return;
      }
      wpInput.setCustomValidity('');
      persistLocal();
      applyAppearance();
      scheduleCloudSync();
    }
    if (wpApply) wpApply.onclick = applyWpInputUrl;
    if (wpInput) {
      wpInput.onkeydown = (e) => {
        if (e.key === 'Enter') { e.preventDefault(); applyWpInputUrl(); }
      };
    }
    if (wpClear) {
      wpClear.onclick = () => {
        T.wallpaperUrl = '';
        T.wallpaperEnabled = false;
        persistLocal();
        applyAppearance();
        scheduleCloudSync();
      };
    }

    const brRange = slot.querySelector('#dsWpBrRange');
    const brVal = slot.querySelector('#dsWpBrVal');
    const blurRange = slot.querySelector('#dsWpBlurRange');
    const blurVal = slot.querySelector('#dsWpBlurVal');
    function previewWpFilter() {
      const br = (Math.max(20, Math.min(100, Number(T.wallpaperBrightness) || 75)) / 100).toFixed(2);
      const wb = Math.max(0, Math.min(24, Number(T.wallpaperBlur) || 0));
      document.documentElement.style.setProperty('--wallpaper-filter', `brightness(${br}) blur(${wb}px)`);
    }
    if (brRange) {
      brRange.oninput = () => {
        T.wallpaperBrightness = Number(brRange.value);
        if (brVal) brVal.textContent = `${Math.round(T.wallpaperBrightness)}%`;
        previewWpFilter();
      };
      brRange.onchange = () => { persistLocal(); scheduleCloudSync(); };
    }
    if (blurRange) {
      blurRange.oninput = () => {
        T.wallpaperBlur = Number(blurRange.value);
        if (blurVal) blurVal.textContent = `${Math.round(T.wallpaperBlur)}px`;
        previewWpFilter();
      };
      blurRange.onchange = () => { persistLocal(); scheduleCloudSync(); };
    }

    const btnReset = slot.querySelector('#dsBtnReset');
    if (btnReset) {
      btnReset.onclick = () => {
        T = Object.assign({}, DEFAULTS);
        wpPanelOpen = false;
        persistLocal();
        applyAppearance();
        scheduleCloudSync();
      };
    }
  }

  function mountThemeMenu() {
    const slot = document.getElementById('dsThemeMenuSlot');
    if (!slot || slot.dataset.mounted) return;
    slot.dataset.mounted = '1';
    slot.className = 'ds-theme-wrap';

    // Hover grace close (exact DStatus 300ms mouseleave behavior)
    slot.addEventListener('mouseenter', () => { window.clearTimeout(leaveTimer); });
    slot.addEventListener('mouseleave', () => {
      if (menuOpen) {
        const active = document.activeElement;
        if (active && slot.contains(active) && (active.tagName === 'INPUT' || active.tagName === 'TEXTAREA')) return;
        leaveTimer = window.setTimeout(() => setMenuOpen(false), 300);
      }
    });
    slot.addEventListener('keydown', (e) => {
      if (e.key === 'Escape' && menuOpen) {
        e.preventDefault();
        setMenuOpen(false);
        const trig = slot.querySelector('#dsThemeTrigger');
        if (trig) trig.focus();
      } else if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
        const items = Array.from(slot.querySelectorAll('[data-mode]'));
        if (!items.length) return;
        e.preventDefault();
        if (!menuOpen && e.key === 'ArrowDown') {
          setMenuOpen(true);
          requestAnimationFrame(() => items[0] && items[0].focus());
          return;
        }
        const idx = items.indexOf(document.activeElement);
        const dir = e.key === 'ArrowDown' ? 1 : -1;
        const next = items[(idx + dir + items.length) % items.length];
        if (next) next.focus();
      }
    });

    document.addEventListener('pointerdown', (e) => {
      if (menuOpen && !slot.contains(e.target)) setMenuOpen(false);
    });

    syncMenuDOM();
  }

  if (mq && mq.addEventListener) {
    mq.addEventListener('change', () => { if (T.mode === 'system') applyAppearance(); });
  }

  // Public API for settings page optional wallpaper/glass customization
  document.addEventListener('DOMContentLoaded', () => syncBrandIcons(isDarkNow()));
  window.SubHubTheme = {
    apply: applyAppearance,
    get: () => Object.assign({}, T),
    update: (patch) => {
      Object.assign(T, patch || {});
      persistLocal();
      applyAppearance();
      scheduleCloudSync();
    },
    reset: () => {
      T = Object.assign({}, DEFAULTS);
      persistLocal();
      applyAppearance();
      scheduleCloudSync();
    },
    presets: PRESETS,
    defaults: DEFAULTS,
  };

  applyAppearance();

  // --- Exact DStatus Top-Right Collapsible Mobile/Tablet Menu (.ds-nav-compact + .ds-nav-sheet) ---
  let sheetOpen = false;
  let sheetExtrasOpen = false;
  const MENU_SVG = '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><line x1="4" y1="7" x2="20" y2="7"/><line x1="4" y1="12" x2="20" y2="12"/><line x1="4" y1="17" x2="20" y2="17"/></svg>';
  const CLOSE_SVG = '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M18 6 6 18M6 6l12 12"/></svg>';

  function closeNavSheet() {
    sheetOpen = false;
    const bd = document.getElementById("dsNavSheetBackdrop");
    if (bd) bd.setAttribute("data-open", "false");
    const trig = document.getElementById("dsNavCompactTrigger");
    if (trig) trig.setAttribute("aria-expanded", "false");
    document.body.style.overflow = "";
  }

  function cloneCleanIcon(el) {
    const svg = el.querySelector("svg");
    if (!svg) return null;
    const copy = svg.cloneNode(true);
    copy.removeAttribute("id");
    copy.style.width = "16px";
    copy.style.height = "16px";
    copy.style.flexShrink = "0";
    return copy;
  }

  function extractItemLabel(el) {
    const aria = el.getAttribute("aria-label") || el.getAttribute("title") || "";
    const texts = [];
    el.childNodes.forEach(n => {
      if (n.nodeType === 3) {
        const t = n.textContent.trim();
        if (t) texts.push(t);
      } else if (n.nodeType === 1) {
        if (n.classList.contains("nav-count") || n.classList.contains("dot") || n.classList.contains("status-dot") || n.tagName.toLowerCase() === "svg") return;
        const t = n.textContent.trim();
        if (t) texts.push(t);
      }
    });
    return texts.join(" ").trim() || aria || "操作";
  }

  function renderNavSheet() {
    let bd = document.getElementById("dsNavSheetBackdrop");
    if (!bd) {
      bd = document.createElement("div");
      bd.id = "dsNavSheetBackdrop";
      bd.className = "ds-sheet-backdrop";
      bd.setAttribute("data-open", "false");
      bd.addEventListener("click", (e) => { if (e.target === bd) closeNavSheet(); });
      document.body.appendChild(bd);
    }

    const nav = document.querySelector(".ds-nav-layout");
    const brandLogo = nav ? nav.querySelector(".ds-brand-logo") : null;
    const brandText = nav ? nav.querySelector(".ds-brand-text") : null;

    const sheet = document.createElement("div");
    sheet.className = "ds-nav-sheet";
    sheet.setAttribute("role", "dialog");
    sheet.setAttribute("aria-modal", "true");
    sheet.setAttribute("aria-label", "导航菜单");

    // Header
    const head = document.createElement("div");
    head.className = "ds-nav-sheet-head";
    if (brandLogo) head.appendChild(brandLogo.cloneNode(true));
    const title = document.createElement("span");
    title.className = "ds-nav-sheet-name";
    title.textContent = brandText ? brandText.textContent.trim() : document.title;
    head.appendChild(title);
    const closeBtn = document.createElement("button");
    closeBtn.type = "button";
    closeBtn.className = "ds-nav-sheet-close";
    closeBtn.setAttribute("aria-label", "关闭菜单");
    closeBtn.innerHTML = CLOSE_SVG;
    closeBtn.onclick = closeNavSheet;
    head.appendChild(closeBtn);
    sheet.appendChild(head);

    const body = document.createElement("div");
    body.className = "ds-nav-sheet-body";

    // 1. Pages section (from .ds-navigation-overflow)
    const overflow = nav ? nav.querySelector(".ds-navigation-overflow") : null;
    const pageEls = overflow ? Array.from(overflow.querySelectorAll(":scope > a, :scope > button")) : [];
    if (pageEls.length) {
      const sec = document.createElement("section");
      sec.className = "ds-nav-sheet-section";
      const lbl = document.createElement("p");
      lbl.className = "ds-nav-sheet-label";
      lbl.textContent = "页面";
      sec.appendChild(lbl);
      pageEls.forEach(src => {
        const isLink = src.tagName.toLowerCase() === "a";
        const item = document.createElement(isLink ? "a" : "button");
        if (!isLink) item.type = "button";
        else {
          item.href = src.getAttribute("href") || "#";
          if (src.getAttribute("target")) item.target = src.getAttribute("target");
          if (src.getAttribute("rel")) item.rel = src.getAttribute("rel");
        }
        item.className = "ds-menu-item";
        if (src.getAttribute("aria-current") === "page" || src.classList.contains("active")) {
          item.setAttribute("aria-current", "page");
        }
        const ico = cloneCleanIcon(src);
        if (ico) item.appendChild(ico);
        const span = document.createElement("span");
        span.textContent = extractItemLabel(src);
        item.appendChild(span);

        // Mirror count badge or status dot if visible
        const badgeWrap = document.createElement("span");
        badgeWrap.className = "ds-nav-sheet-badge";
        const cnt = src.querySelector(".nav-count");
        if (cnt && !cnt.hidden && cnt.textContent.trim()) {
          badgeWrap.appendChild(cnt.cloneNode(true));
        }
        const dot = src.querySelector(".dot, .status-dot");
        if (dot) {
          const dCopy = dot.cloneNode(true);
          dCopy.removeAttribute("id");
          badgeWrap.appendChild(dCopy);
        }
        if (badgeWrap.childElementCount) item.appendChild(badgeWrap);

        item.onclick = (e) => {
          closeNavSheet();
          if (!isLink) {
            e.preventDefault();
            src.click();
          }
        };
        sec.appendChild(item);
      });
      body.appendChild(sec);
    }

    // 2. Appearance section (1:1 DStatus segmented modes + collapsible presets/glass)
    const lookSec = document.createElement("section");
    lookSec.className = "ds-nav-sheet-section";
    const lookLbl = document.createElement("p");
    lookLbl.className = "ds-nav-sheet-label";
    lookLbl.textContent = "外观";
    lookSec.appendChild(lookLbl);

    const modesWrap = document.createElement("div");
    modesWrap.className = "ds-nav-sheet-modes";
    modesWrap.setAttribute("role", "group");
    modesWrap.setAttribute("aria-label", "亮暗模式");
    [
      { mode: "light", icon: "theme-light", short: "日间" },
      { mode: "dark",  icon: "theme-dark",  short: "夜间" },
      { mode: "system", icon: "theme-system", short: "系统" },
    ].forEach(m => {
      const b = document.createElement("button");
      b.type = "button";
      b.setAttribute("aria-pressed", String(T.mode === m.mode));
      b.innerHTML = ICONS[m.icon] + "<span>" + m.short + "</span>";
      b.onclick = () => {
        T.mode = m.mode;
        persistLocal();
        applyAppearance();
        if (typeof scheduleCloudSync === "function") scheduleCloudSync();
        renderNavSheet();
      };
      modesWrap.appendChild(b);
    });
    lookSec.appendChild(modesWrap);

    const moreBtn = document.createElement("button");
    moreBtn.type = "button";
    moreBtn.className = "ds-menu-item";
    moreBtn.setAttribute("aria-expanded", String(sheetExtrasOpen));
    moreBtn.innerHTML = ICONS.appearance + '<span style="flex:1">更多外观设置</span><span class="ds-nav-sheet-caret">' + ICONS.expand + "</span>";
    moreBtn.onclick = () => {
      sheetExtrasOpen = !sheetExtrasOpen;
      renderNavSheet();
    };
    lookSec.appendChild(moreBtn);

    if (sheetExtrasOpen) {
      const dark = isDarkNow();
      const extras = document.createElement("div");
      extras.className = "ds-nav-sheet-extras";
      const pal = document.createElement("div");
      pal.className = "ds-menu-palette";
      const swGroup = document.createElement("div");
      swGroup.className = "ds-swatch-group";
      PRESETS.forEach(p => {
        const sw = document.createElement("button");
        sw.type = "button";
        sw.className = "ds-swatch";
        sw.setAttribute("aria-checked", String(T.preset === p.id));
        sw.title = p.label;
        sw.setAttribute("aria-label", p.label);
        const c1 = dark ? p.surfaceColorDark : p.surfaceColor;
        sw.innerHTML = `<span style="--swatch-color:${c1}"></span><span style="--swatch-color:var(--bg-color)"></span><span style="--swatch-color:${p.brandColor}"></span>`;
        sw.onclick = () => {
          T.preset = p.id;
          persistLocal();
          applyAppearance();
          if (typeof scheduleCloudSync === "function") scheduleCloudSync();
          renderNavSheet();
        };
        swGroup.appendChild(sw);
      });
      pal.appendChild(swGroup);
      extras.appendChild(pal);

      const wpRow = document.createElement("div");
      wpRow.className = "ds-menu-row";
      wpRow.innerHTML = `<span class="ds-menu-row-lbl">${ICONS.wallpaper}<span>背景壁纸</span></span>`;
      const swW = document.createElement("button");
      swW.type = "button";
      swW.role = "switch";
      swW.className = "ds-switch";
      swW.setAttribute("aria-checked", String(T.wallpaperEnabled && isValidWallpaperUrl(T.wallpaperUrl)));
      swW.onclick = () => {
        T.wallpaperEnabled = !(T.wallpaperEnabled && isValidWallpaperUrl(T.wallpaperUrl));
        persistLocal();
        applyAppearance();
        if (typeof scheduleCloudSync === "function") scheduleCloudSync();
        renderNavSheet();
      };
      wpRow.appendChild(swW);
      extras.appendChild(wpRow);

      const wpBox = document.createElement("div");
      wpBox.className = "ds-wp-panel";
      const wpInp = document.createElement("input");
      wpInp.type = "url";
      wpInp.className = "ds-wp-input";
      wpInp.placeholder = "https://... 壁纸图片 URL";
      wpInp.value = T.wallpaperUrl || "";
      wpBox.appendChild(wpInp);
      const wpActs = document.createElement("div");
      wpActs.className = "ds-wp-actions";
      const btnApp = document.createElement("button");
      btnApp.type = "button";
      btnApp.className = "ds-wp-btn ds-wp-btn--primary";
      btnApp.textContent = "应用壁纸";
      btnApp.onclick = () => {
        const u = wpInp.value.trim();
        if (!u) { T.wallpaperUrl = ""; T.wallpaperEnabled = false; }
        else if (isValidWallpaperUrl(u)) { T.wallpaperUrl = u; T.wallpaperEnabled = true; }
        else { wpInp.setCustomValidity("请输入有效图片链接"); wpInp.reportValidity(); return; }
        wpInp.setCustomValidity("");
        persistLocal();
        applyAppearance();
        if (typeof scheduleCloudSync === "function") scheduleCloudSync();
        renderNavSheet();
      };
      const btnClr = document.createElement("button");
      btnClr.type = "button";
      btnClr.className = "ds-wp-btn";
      btnClr.textContent = "清除";
      btnClr.onclick = () => {
        T.wallpaperUrl = "";
        T.wallpaperEnabled = false;
        persistLocal();
        applyAppearance();
        if (typeof scheduleCloudSync === "function") scheduleCloudSync();
        renderNavSheet();
      };
      wpActs.appendChild(btnApp);
      wpActs.appendChild(btnClr);
      wpBox.appendChild(wpActs);

      const slWrap = document.createElement("div");
      slWrap.className = "ds-wp-sliders";
      [
        { label: "亮度", key: "wallpaperBrightness", min: 20, max: 100, unit: "%" },
        { label: "模糊", key: "wallpaperBlur", min: 0, max: 24, unit: "px" },
      ].forEach(cfg => {
        const row = document.createElement("label");
        row.className = "ds-wp-slider-row";
        const hd = document.createElement("span");
        hd.className = "ds-wp-slider-head";
        const valEl = document.createElement("span");
        valEl.className = "ds-wp-slider-val";
        valEl.textContent = Math.round(T[cfg.key]) + cfg.unit;
        hd.innerHTML = `<span>${cfg.label}</span>`;
        hd.appendChild(valEl);
        const rng = document.createElement("input");
        rng.type = "range";
        rng.className = "ds-wp-range";
        rng.min = String(cfg.min);
        rng.max = String(cfg.max);
        rng.step = "1";
        rng.value = String(Math.round(T[cfg.key]));
        rng.oninput = () => {
          T[cfg.key] = Number(rng.value);
          valEl.textContent = Math.round(T[cfg.key]) + cfg.unit;
          const br = (Math.max(20, Math.min(100, Number(T.wallpaperBrightness) || 75)) / 100).toFixed(2);
          const wb = Math.max(0, Math.min(24, Number(T.wallpaperBlur) || 0));
          document.documentElement.style.setProperty("--wallpaper-filter", `brightness(${br}) blur(${wb}px)`);
        };
        rng.onchange = () => { persistLocal(); if (typeof scheduleCloudSync === "function") scheduleCloudSync(); };
        row.appendChild(hd);
        row.appendChild(rng);
        slWrap.appendChild(row);
      });
      wpBox.appendChild(slWrap);
      extras.appendChild(wpBox);

      const glassRow = document.createElement("div");
      glassRow.className = "ds-menu-row";
      glassRow.innerHTML = `<span class="ds-menu-row-lbl">${ICONS["glass-effect"]}<span>玻璃效果</span></span>`;
      const swG = document.createElement("button");
      swG.type = "button";
      swG.role = "switch";
      swG.className = "ds-switch";
      swG.setAttribute("aria-checked", String(T.glass));
      swG.onclick = () => {
        T.glass = !T.glass;
        persistLocal();
        applyAppearance();
        if (typeof scheduleCloudSync === "function") scheduleCloudSync();
        renderNavSheet();
      };
      glassRow.appendChild(swG);
      extras.appendChild(glassRow);

      if (isModifiedFromDefault()) {
        const rst = document.createElement("button");
        rst.type = "button";
        rst.className = "ds-menu-reset";
        rst.innerHTML = ICONS.reset + "<span>恢复站点默认</span>";
        rst.onclick = () => {
          T = Object.assign({}, DEFAULTS);
          persistLocal();
          applyAppearance();
          if (typeof scheduleCloudSync === "function") scheduleCloudSync();
          renderNavSheet();
        };
        extras.appendChild(rst);
      }
      lookSec.appendChild(extras);
    }
    body.appendChild(lookSec);

    // 3. Actions & Account section (from .ds-nav-actions, excluding #dsThemeMenuSlot)
    const actionsBox = nav ? nav.querySelector(".ds-nav-actions") : null;
    const actionEls = [];
    let userLabel = "";
    if (actionsBox) {
      const uEl = actionsBox.querySelector("#username-label");
      if (uEl && uEl.textContent.trim()) userLabel = uEl.textContent.trim();
      actionsBox.querySelectorAll("a, button").forEach(el => {
        if (el.closest("#dsThemeMenuSlot")) return;
        actionEls.push(el);
      });
    }
    if (actionEls.length || userLabel) {
      const actSec = document.createElement("section");
      actSec.className = "ds-nav-sheet-section";
      const actLbl = document.createElement("p");
      actLbl.className = "ds-nav-sheet-label";
      actLbl.textContent = userLabel ? "账户与操作" : "操作";
      actSec.appendChild(actLbl);
      if (userLabel) {
        const uRow = document.createElement("div");
        uRow.className = "ds-nav-sheet-user";
        const av = actionsBox.querySelector(".avatar");
        if (av) uRow.appendChild(av.cloneNode(true));
        const un = document.createElement("span");
        un.textContent = "当前账号：" + userLabel;
        uRow.appendChild(un);
        actSec.appendChild(uRow);
      }
      actionEls.forEach(src => {
        const isLink = src.tagName.toLowerCase() === "a";
        const item = document.createElement(isLink ? "a" : "button");
        if (!isLink) item.type = "button";
        else item.href = src.getAttribute("href") || "#";
        item.className = "ds-menu-item";
        const ico = cloneCleanIcon(src);
        if (ico) item.appendChild(ico);
        const span = document.createElement("span");
        span.textContent = extractItemLabel(src);
        item.appendChild(span);
        item.onclick = (e) => {
          closeNavSheet();
          if (!isLink) {
            e.preventDefault();
            src.click();
          }
        };
        actSec.appendChild(item);
      });
      body.appendChild(actSec);
    }

    sheet.appendChild(body);
    bd.replaceChildren(sheet);
  }

  function openNavSheet() {
    sheetOpen = true;
    renderNavSheet();
    const bd = document.getElementById("dsNavSheetBackdrop");
    if (bd) requestAnimationFrame(() => bd.setAttribute("data-open", "true"));
    const trig = document.getElementById("dsNavCompactTrigger");
    if (trig) trig.setAttribute("aria-expanded", "true");
    document.body.style.overflow = "hidden";
  }

  function mountCompactNav() {
    const layout = document.querySelector(".ds-nav-layout");
    if (!layout || document.getElementById("dsNavCompactTrigger")) return;
    const btn = document.createElement("button");
    btn.type = "button";
    btn.id = "dsNavCompactTrigger";
    btn.className = "ds-nav-compact";
    btn.setAttribute("aria-label", "打开菜单");
    btn.setAttribute("aria-haspopup", "dialog");
    btn.setAttribute("aria-expanded", "false");
    btn.innerHTML = MENU_SVG;
    btn.onclick = () => { if (sheetOpen) closeNavSheet(); else openNavSheet(); };
    layout.appendChild(btn);

    document.addEventListener("keydown", (e) => {
      if (e.key === "Escape" && sheetOpen) {
        e.preventDefault();
        closeNavSheet();
      }
    });
    window.addEventListener("resize", () => {
      if (sheetOpen && window.innerWidth > 900) closeNavSheet();
    });
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', () => { mountThemeMenu(); mountCompactNav(); });
  } else {
    mountThemeMenu();
    mountCompactNav();
  }
})();
