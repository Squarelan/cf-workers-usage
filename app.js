(() => {
  'use strict';

  const DAILY_LIMIT = 100000;
  const AUTH_STORAGE_KEY = 'cfw_unlocked_names_v1';

  const I18N = {
    zh: {
      title: 'Cloudflare Worker 监控',
      subtitle: '小时级聚合 · 隐私脱敏保护 · 实时趋势监控',
      nav_overview: '概览',
      nav_trends: '趋势图表',
      nav_workers: 'Worker 分布',
      loading: '数据加载中...',
      updated_prefix: '更新于',
      no_traffic_hint: '未配置 Zone 流量',
      state_masked: '名称已脱敏',
      state_unlocked_tpl: '已解锁 · {user}',
      login_btn: '登录',
      logout_btn: '退出',
      quota_title: '今日免费额度 (UTC 账户总计)',
      used: '已使用',
      limit: '每日限额',
      range_24h: '24 小时',
      range_7d: '7 天',
      range_30d: '30 天',
      worker_filter_label: 'Worker 筛选',
      all_workers: '全部 Workers',
      total_req: '总请求数',
      total_traffic: '总流量消耗',
      traffic_scope: 'Zone 级统计',
      avg_hourly: '每小时均请求',
      avg_daily: '日均请求',
      avg_sub_24h: '按连续 24 小时均摊（本地时区）',
      avg_sub_7d: '按连续 7 个 UTC 日均摊',
      avg_sub_30d: '按连续 30 个 UTC 日均摊',
      error_rate: '错误率',
      error_count_tpl: '{n} 次错误',
      scope_all_tpl: '共 {n} 个活跃 Worker',
      scope_single_tpl: '仅统计 {name}',
      chart_title_both: '请求与流量趋势',
      chart_title_req: '请求趋势',
      chart_sub_24h: '按小时聚合 · 本地时区',
      chart_sub_days: '按天聚合 · UTC 时区',
      legend_req: '请求数',
      legend_traffic: '流量',
      legend_err: '错误数',
      worker_breakdown: '各 Worker 用量分布',
      show_all_workers: '查看全部',
      unlock_names_btn: '登录查看真实名称',
      privacy_masked_hint: '当前未登录，已隐藏真实 Worker 名称并展示为匿名编号，登录后即可在本地解密查看真实名称。',
      privacy_unconfigured_hint: '当前公开数据已自动脱敏隐藏真实名称；尚未配置登录凭据（DASHBOARD_USERNAME / DASHBOARD_PASSWORD）。',
      col_worker: 'Worker 名称',
      col_requests: '请求数',
      col_share: '占比',
      col_errors: '错误数',
      col_error_rate: '错误率',
      no_data_in_range: '当前时间范围内暂无请求记录',
      load_error: '加载 data.json 失败，请确认已运行 GitHub Action 或稍后重试。',
      footer_privacy: 'Worker 名称默认加密脱敏保护',
      login_title: '管理员登录',
      login_desc: '验证账号密码后将在浏览器本地解密并展示各 Worker 真实名称，凭据不会发送到任何外部服务器。',
      login_user_label: '账号',
      login_pass_label: '密码',
      login_remember: '在此浏览器记住解锁状态（不保存明文密码）',
      cancel: '取消',
      login_submit: '登录解锁',
      login_verifying: '解密验证中...',
      login_err_bad: '账号或密码错误，请重试。',
      login_err_unconfigured: '当前站点尚未配置登录凭据，请在仓库 Secrets 中添加 DASHBOARD_PASSWORD 后重新运行工作流。',
      login_err_crypto: '当前环境不支持 Web Crypto API，请通过 HTTPS 访问本站。',
      toast_unlocked: '已解锁 Worker 真实名称',
      toast_logged_out: '已退出登录，名称已恢复脱敏',
    },
    en: {
      title: 'Cloudflare Worker Monitor',
      subtitle: 'Hourly Aggregation · Privacy Masked · Real-time Trends',
      nav_overview: 'Overview',
      nav_trends: 'Trends',
      nav_workers: 'Workers',
      loading: 'Loading data...',
      updated_prefix: 'Updated',
      no_traffic_hint: 'Zone Traffic Off',
      state_masked: 'Names Masked',
      state_unlocked_tpl: 'Unlocked · {user}',
      login_btn: 'Sign In',
      logout_btn: 'Sign Out',
      quota_title: 'Daily Free Quota (UTC Account Total)',
      used: 'Used',
      limit: 'Daily Limit',
      range_24h: '24 Hours',
      range_7d: '7 Days',
      range_30d: '30 Days',
      worker_filter_label: 'Worker',
      all_workers: 'All Workers',
      total_req: 'Total Requests',
      total_traffic: 'Total Traffic',
      traffic_scope: 'Zone-level total',
      avg_hourly: 'Avg Requests / Hr',
      avg_daily: 'Avg Requests / Day',
      avg_sub_24h: 'Across 24 consecutive local hours',
      avg_sub_7d: 'Across 7 consecutive UTC days',
      avg_sub_30d: 'Across 30 consecutive UTC days',
      error_rate: 'Error Rate',
      error_count_tpl: '{n} errors',
      scope_all_tpl: '{n} active workers',
      scope_single_tpl: 'Filtered: {name}',
      chart_title_both: 'Requests & Traffic Trend',
      chart_title_req: 'Requests Trend',
      chart_sub_24h: 'Hourly · Local Time',
      chart_sub_days: 'Daily · UTC',
      legend_req: 'Requests',
      legend_traffic: 'Traffic',
      legend_err: 'Errors',
      worker_breakdown: 'Usage by Worker',
      show_all_workers: 'Show All',
      unlock_names_btn: 'Sign In to View Names',
      privacy_masked_hint: 'Worker names are anonymized for visitors. Sign in to decrypt real names locally in your browser.',
      privacy_unconfigured_hint: 'Worker names are anonymized. Configure DASHBOARD_USERNAME and DASHBOARD_PASSWORD secrets to enable sign-in.',
      col_worker: 'Worker',
      col_requests: 'Requests',
      col_share: 'Share',
      col_errors: 'Errors',
      col_error_rate: 'Error Rate',
      no_data_in_range: 'No requests recorded in this time range',
      load_error: 'Failed to load data.json. Ensure the GitHub Action has run and try again.',
      footer_privacy: 'Worker names are encrypted and masked by default',
      login_title: 'Admin Sign In',
      login_desc: 'Decrypts Worker names locally via Web Crypto (AES-256-GCM). Credentials never leave your browser.',
      login_user_label: 'Username',
      login_pass_label: 'Password',
      login_remember: 'Remember unlocked state in this browser (password is never stored)',
      cancel: 'Cancel',
      login_submit: 'Sign In & Unlock',
      login_verifying: 'Decrypting...',
      login_err_bad: 'Invalid username or password.',
      login_err_unconfigured: 'Sign-in is not configured yet. Add DASHBOARD_PASSWORD in repository secrets and rerun the workflow.',
      login_err_crypto: 'Web Crypto API requires HTTPS (or localhost).',
      toast_unlocked: 'Worker names unlocked',
      toast_logged_out: 'Signed out — Worker names masked',
    },
  };

  const ICON_LOCK =
    '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect width="18" height="11" x="3" y="11" rx="2" ry="2"/><path d="M7 11V7a5 5 0 0 1 10 0v4"/></svg>';
  const ICON_UNLOCK =
    '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect width="18" height="11" x="3" y="11" rx="2" ry="2"/><path d="M7 11V7a5 5 0 0 1 9.9-1"/></svg>';

  let rawData = null;
  let allWorkerIds = [];
  let currentRange = '24h';
  let currentWorkerId = 'all';
  let currentLang = detectInitialLang();
  let unlockedSession = loadUnlockedSession();
  let chartInstance = null;
  let toastTimer = 0;

  const els = {
    langBtn: document.getElementById('langBtn'),
    langLabel: document.getElementById('langLabel'),
    authBtn: document.getElementById('authBtn'),
    authBtnIcon: document.getElementById('authBtnIcon'),
    authBtnText: document.getElementById('authBtnText'),
    authStatePill: document.getElementById('authStatePill'),
    authStateText: document.getElementById('authStateText'),
    lastUpdate: document.getElementById('lastUpdate'),
    trafficHint: document.getElementById('trafficHint'),
    errorBanner: document.getElementById('errorBanner'),
    quotaPercent: document.getElementById('quotaPercent'),
    quotaBar: document.getElementById('quotaBar'),
    todayUsed: document.getElementById('todayUsed'),
    dailyLimitVal: document.getElementById('dailyLimitVal'),
    rangeButtons: Array.from(document.querySelectorAll('.seg-btn[data-range]')),
    workerSelect: document.getElementById('workerSelect'),
    statsGrid: document.getElementById('statsGrid'),
    trafficCard: document.getElementById('trafficCard'),
    totalReq: document.getElementById('totalReq'),
    reqScopeHint: document.getElementById('reqScopeHint'),
    totalTraffic: document.getElementById('totalTraffic'),
    avgLabel: document.getElementById('avgLabel'),
    avgReq: document.getElementById('avgReq'),
    avgSub: document.getElementById('avgSub'),
    errorRate: document.getElementById('errorRate'),
    errorCountSub: document.getElementById('errorCountSub'),
    chartTitle: document.getElementById('chartTitle'),
    chartSubtitle: document.getElementById('chartSubtitle'),
    chartEl: document.getElementById('chart'),
    breakdownSection: document.getElementById('workers'),
    clearWorkerBtn: document.getElementById('clearWorkerBtn'),
    unlockNamesBtn: document.getElementById('unlockNamesBtn'),
    privacyBanner: document.getElementById('privacyBanner'),
    privacyBannerText: document.getElementById('privacyBannerText'),
    workerTableBody: document.getElementById('workerTableBody'),
    loginModal: document.getElementById('loginModal'),
    loginForm: document.getElementById('loginForm'),
    loginUser: document.getElementById('loginUser'),
    loginPass: document.getElementById('loginPass'),
    loginRemember: document.getElementById('loginRemember'),
    loginError: document.getElementById('loginError'),
    loginSubmitBtn: document.getElementById('loginSubmitBtn'),
    loginCloseBtn: document.getElementById('loginCloseBtn'),
    loginCancelBtn: document.getElementById('loginCancelBtn'),
    toast: document.getElementById('toast'),
  };

  function detectInitialLang() {
    try {
      const saved = localStorage.getItem('lang');
      if (saved === 'zh' || saved === 'en') return saved;
    } catch {}
    return (navigator.language || '').toLowerCase().startsWith('zh') ? 'zh' : 'en';
  }

  function loadUnlockedSession() {
    try {
      const raw = sessionStorage.getItem(AUTH_STORAGE_KEY) || localStorage.getItem(AUTH_STORAGE_KEY);
      if (!raw) return null;
      const parsed = JSON.parse(raw);
      if (parsed && typeof parsed.username === 'string' && parsed.names && typeof parsed.names === 'object') {
        return parsed;
      }
    } catch {}
    return null;
  }

  function saveUnlockedSession(session, remember) {
    unlockedSession = session;
    const serialized = JSON.stringify(session);
    try {
      sessionStorage.setItem(AUTH_STORAGE_KEY, serialized);
      if (remember) {
        localStorage.setItem(AUTH_STORAGE_KEY, serialized);
      } else {
        localStorage.removeItem(AUTH_STORAGE_KEY);
      }
    } catch {}
  }

  function clearUnlockedSession() {
    unlockedSession = null;
    try {
      sessionStorage.removeItem(AUTH_STORAGE_KEY);
      localStorage.removeItem(AUTH_STORAGE_KEY);
    } catch {}
  }

  function isUnlocked() {
    return !!(unlockedSession && unlockedSession.names);
  }

  function showToast(msg) {
    if (!els.toast) return;
    els.toast.textContent = msg;
    els.toast.classList.add('show');
    window.clearTimeout(toastTimer);
    toastTimer = window.setTimeout(() => els.toast.classList.remove('show'), 2400);
  }

  function base64ToBytes(b64) {
    const bin = atob(b64);
    const bytes = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
    return bytes;
  }

  async function decryptAuthPayload(auth, username, password) {
    if (!window.crypto || !window.crypto.subtle) {
      throw new Error('NO_WEB_CRYPTO');
    }
    const enc = new TextEncoder();
    const material = enc.encode(JSON.stringify([username.trim(), password]));
    const salt = base64ToBytes(auth.salt);
    const iv = base64ToBytes(auth.iv);
    const ct = base64ToBytes(auth.ct);

    const baseKey = await window.crypto.subtle.importKey('raw', material, 'PBKDF2', false, ['deriveKey']);
    const aesKey = await window.crypto.subtle.deriveKey(
      {
        name: 'PBKDF2',
        salt,
        iterations: Number(auth.iter) || 210000,
        hash: 'SHA-256',
      },
      baseKey,
      { name: 'AES-GCM', length: 256 },
      false,
      ['decrypt']
    );

    const plainBuf = await window.crypto.subtle.decrypt({ name: 'AES-GCM', iv }, aesKey, ct);
    const decoded = JSON.parse(new TextDecoder().decode(plainBuf));
    if (!decoded || typeof decoded.names !== 'object') {
      throw new Error('INVALID_PAYLOAD');
    }
    return {
      username: decoded.u || username.trim(),
      names: decoded.names,
      unlockedAt: Date.now(),
    };
  }

  function formatNumber(n) {
    return Number(n || 0).toLocaleString();
  }

  function formatBytes(bytes, decimals = 2) {
    const val = Number(bytes) || 0;
    if (val <= 0) return '0 B';
    const k = 1024;
    const units = ['B', 'KB', 'MB', 'GB', 'TB', 'PB'];
    const i = Math.min(Math.floor(Math.log(val) / Math.log(k)), units.length - 1);
    return `${parseFloat((val / Math.pow(k, i)).toFixed(decimals))} ${units[i]}`;
  }

  function pad2(n) {
    return String(n).padStart(2, '0');
  }

  function getItemTimestampMs(item) {
    const raw = item?.dimensions?.datetime || item?.dimensions?.datetimeHour;
    return raw ? Date.parse(raw) : NaN;
  }

  function getItemWorkerId(item, fallbackMap) {
    const wid = item?.dimensions?.workerId;
    if (wid) return String(wid);
    // Legacy compatibility: never expose raw scriptName when unauthenticated
    const legacyName = item?.dimensions?.scriptName || '(unknown)';
    if (!fallbackMap.has(legacyName)) {
      fallbackMap.set(legacyName, `w${fallbackMap.size + 1}`);
    }
    return fallbackMap.get(legacyName);
  }

  function formatMaskedLabel(workerId) {
    const m = /^w(\d+)$/i.exec(workerId);
    return m ? `Worker #${m[1]}` : `Worker (${workerId})`;
  }

  function getWorkerDisplayName(workerId) {
    if (isUnlocked() && unlockedSession.names[workerId]) {
      return unlockedSession.names[workerId];
    }
    return formatMaskedLabel(workerId);
  }

  function updateAuthUI() {
    const t = I18N[currentLang];
    const unlocked = isUnlocked();
    const authEnabled = Boolean(rawData?.auth?.enabled);

    if (unlocked) {
      els.authBtn.classList.remove('ds-nav-link--auth');
      els.authBtn.classList.add('ds-nav-link--authed');
      els.authBtnIcon.innerHTML = ICON_UNLOCK;
      els.authBtnText.textContent = `${unlockedSession.username} · ${t.logout_btn}`;
      els.authBtn.title = t.logout_btn;

      els.authStatePill.classList.remove('stat-pill--warn');
      els.authStatePill.classList.add('stat-pill--ok');
      els.authStateText.textContent = t.state_unlocked_tpl.replace('{user}', unlockedSession.username);
    } else {
      els.authBtn.classList.add('ds-nav-link--auth');
      els.authBtn.classList.remove('ds-nav-link--authed');
      els.authBtnIcon.innerHTML = ICON_LOCK;
      els.authBtnText.textContent = t.login_btn;
      els.authBtn.title = t.login_btn;

      els.authStatePill.classList.remove('stat-pill--ok');
      els.authStatePill.classList.add('stat-pill--warn');
      els.authStateText.textContent = t.state_masked;
    }

    els.unlockNamesBtn.classList.toggle('hidden', unlocked || !authEnabled);
    els.privacyBanner.classList.toggle('hidden', unlocked);
    if (!unlocked) {
      els.privacyBannerText.textContent = authEnabled
        ? t.privacy_masked_hint
        : t.privacy_unconfigured_hint;
    }
  }

  function applyStaticTranslations() {
    const t = I18N[currentLang];
    document.documentElement.lang = currentLang === 'zh' ? 'zh-CN' : 'en';
    document.title = t.title;
    els.langLabel.textContent = currentLang === 'zh' ? 'EN' : '中';
    els.dailyLimitVal.textContent = formatNumber(DAILY_LIMIT);

    document.querySelectorAll('[data-i18n]').forEach((node) => {
      const key = node.getAttribute('data-i18n');
      if (t[key]) node.textContent = t[key];
    });
    updateAuthUI();
  }

  function populateWorkerSelect() {
    const t = I18N[currentLang];
    const prev = currentWorkerId;
    els.workerSelect.textContent = '';

    const allOpt = document.createElement('option');
    allOpt.value = 'all';
    allOpt.textContent = `${t.all_workers} (${allWorkerIds.length})`;
    els.workerSelect.appendChild(allOpt);

    for (const wid of allWorkerIds) {
      const opt = document.createElement('option');
      opt.value = wid;
      opt.textContent = getWorkerDisplayName(wid);
      els.workerSelect.appendChild(opt);
    }

    els.workerSelect.value = allWorkerIds.includes(prev) ? prev : 'all';
    currentWorkerId = els.workerSelect.value;
    els.workerSelect.disabled = allWorkerIds.length === 0;
  }

  function renderQuota() {
    const items = Array.isArray(rawData?.data) ? rawData.data : [];
    const todayUtc = new Date().toISOString().slice(0, 10);
    let todayTotal = 0;

    for (const item of items) {
      const ts = getItemTimestampMs(item);
      if (Number.isNaN(ts)) continue;
      if (new Date(ts).toISOString().slice(0, 10) === todayUtc) {
        todayTotal += Number(item?.sum?.requests) || 0;
      }
    }

    const rawPct = DAILY_LIMIT > 0 ? (todayTotal / DAILY_LIMIT) * 100 : 0;
    const clampedPct = Math.min(Math.max(rawPct, 0), 100);

    els.todayUsed.textContent = formatNumber(todayTotal);
    els.quotaPercent.textContent = `${rawPct.toFixed(1)}%`;
    els.quotaBar.style.width = `${clampedPct}%`;
    els.quotaBar.classList.remove('warning', 'danger');
    if (rawPct >= 80) els.quotaBar.classList.add('danger');
    else if (rawPct >= 60) els.quotaBar.classList.add('warning');
  }

  function buildTimeBuckets(range, anchorMs) {
    const anchor = new Date(anchorMs);
    const buckets = [];
    const bucketMap = new Map();

    if (range === '24h') {
      const y = anchor.getFullYear();
      const m = anchor.getMonth();
      const d = anchor.getDate();
      const h = anchor.getHours();

      for (let i = 23; i >= 0; i--) {
        const dt = new Date(y, m, d, h - i, 0, 0, 0);
        const key = dt.getTime();
        const label = `${pad2(dt.getMonth() + 1)}-${pad2(dt.getDate())} ${pad2(dt.getHours())}:00`;
        const bucket = { key, label, req: 0, err: 0, bytes: 0 };
        buckets.push(bucket);
        bucketMap.set(key, bucket);
      }

      return {
        buckets,
        divisor: 24,
        getKey: (ts) => {
          const dt = new Date(ts);
          return new Date(dt.getFullYear(), dt.getMonth(), dt.getDate(), dt.getHours(), 0, 0, 0).getTime();
        },
        bucketMap,
      };
    }

    const days = range === '7d' ? 7 : 30;
    const uy = anchor.getUTCFullYear();
    const um = anchor.getUTCMonth();
    const ud = anchor.getUTCDate();
    const years = new Set();
    const rawDays = [];

    for (let i = days - 1; i >= 0; i--) {
      const dt = new Date(Date.UTC(uy, um, ud - i));
      years.add(dt.getUTCFullYear());
      rawDays.push(dt);
    }

    const multiYear = years.size > 1;
    for (const dt of rawDays) {
      const key = dt.toISOString().slice(0, 10);
      const label = multiYear ? key : key.slice(5);
      const bucket = { key, label, req: 0, err: 0, bytes: 0 };
      buckets.push(bucket);
      bucketMap.set(key, bucket);
    }

    return {
      buckets,
      divisor: days,
      getKey: (ts) => new Date(ts).toISOString().slice(0, 10),
      bucketMap,
    };
  }

  function renderWorkerTable(workerStats, rangeTotalReq) {
    const t = I18N[currentLang];
    const unlocked = isUnlocked();
    const entries = Array.from(workerStats.entries()).sort(
      (a, b) => b[1].req - a[1].req || a[0].localeCompare(b[0])
    );

    els.breakdownSection.classList.toggle('hidden', allWorkerIds.length === 0);
    els.clearWorkerBtn.classList.toggle('hidden', currentWorkerId === 'all');
    els.workerTableBody.textContent = '';

    if (entries.length === 0) {
      const tr = document.createElement('tr');
      const td = document.createElement('td');
      td.colSpan = 5;
      td.style.textAlign = 'center';
      td.style.color = 'var(--tertiary-text-color)';
      td.textContent = t.no_data_in_range;
      tr.appendChild(td);
      els.workerTableBody.appendChild(tr);
      return;
    }

    for (const [wid, stat] of entries) {
      const tr = document.createElement('tr');
      if (currentWorkerId === wid) tr.classList.add('selected');
      tr.addEventListener('click', () => {
        currentWorkerId = currentWorkerId === wid ? 'all' : wid;
        els.workerSelect.value = currentWorkerId;
        renderDashboard();
      });

      const sharePct = rangeTotalReq > 0 ? (stat.req / rangeTotalReq) * 100 : 0;
      const errPct = stat.req > 0 ? (stat.err / stat.req) * 100 : 0;
      const displayName = getWorkerDisplayName(wid);
      const isNameDecrypted = unlocked && Boolean(unlockedSession.names[wid]);

      const tdName = document.createElement('td');
      const nameWrap = document.createElement('span');
      nameWrap.className = isNameDecrypted ? 'worker-name-cell' : 'worker-name-cell masked';
      const chip = document.createElement('span');
      chip.className = isNameDecrypted ? 'unlock-chip' : 'lock-chip';
      chip.innerHTML = isNameDecrypted ? ICON_UNLOCK : ICON_LOCK;
      const nameSpan = document.createElement('span');
      nameSpan.textContent = displayName;
      nameWrap.append(chip, nameSpan);
      tdName.appendChild(nameWrap);

      const tdReq = document.createElement('td');
      tdReq.className = 'num';
      tdReq.textContent = formatNumber(stat.req);

      const tdShare = document.createElement('td');
      const shareCell = document.createElement('div');
      shareCell.className = 'share-cell';
      const barBg = document.createElement('div');
      barBg.className = 'share-bar-bg';
      const barFill = document.createElement('div');
      barFill.className = 'share-bar-fill';
      barFill.style.width = `${Math.min(sharePct, 100).toFixed(1)}%`;
      barBg.appendChild(barFill);
      const pctSpan = document.createElement('span');
      pctSpan.className = 'share-pct num';
      pctSpan.textContent = `${sharePct.toFixed(1)}%`;
      shareCell.append(barBg, pctSpan);
      tdShare.appendChild(shareCell);

      const tdErr = document.createElement('td');
      tdErr.className = stat.err > 0 ? 'num err-nonzero' : 'num';
      tdErr.textContent = formatNumber(stat.err);

      const tdErrRate = document.createElement('td');
      tdErrRate.className = stat.err > 0 ? 'num err-nonzero' : 'num';
      tdErrRate.textContent = `${errPct.toFixed(2)}%`;

      tr.append(tdName, tdReq, tdShare, tdErr, tdErrRate);
      els.workerTableBody.appendChild(tr);
    }
  }

  function readThemeTokens() {
    const cs = getComputedStyle(document.documentElement);
    const isDark = document.documentElement.classList.contains('dark');
    const accent = (cs.getPropertyValue('--accent-color') || '#3b82f6').trim() || '#3b82f6';
    const textColor = (cs.getPropertyValue('--secondary-text-color') || (isDark ? '#a0a0a0' : '#475569')).trim();
    const tooltipText = (cs.getPropertyValue('--text-color') || (isDark ? '#ededed' : '#1e293b')).trim();
    const splitLine = isDark ? 'rgba(255,255,255,0.09)' : 'rgba(15,23,42,0.08)';
    const tooltipBg = isDark ? 'rgba(10, 10, 14, 0.94)' : 'rgba(255, 255, 255, 0.96)';
    return { accent, textColor, tooltipText, splitLine, tooltipBg };
  }

  function hexToRgba(hex, alpha) {
    const h = String(hex || '').replace('#', '');
    if (h.length !== 6) return `rgba(59, 130, 246, ${alpha})`;
    const r = parseInt(h.slice(0, 2), 16);
    const g = parseInt(h.slice(2, 4), 16);
    const b = parseInt(h.slice(4, 6), 16);
    return `rgba(${r}, ${g}, ${b}, ${alpha})`;
  }

  function renderChart(buckets, showTraffic) {
    if (typeof echarts === 'undefined') return;
    if (!chartInstance) {
      chartInstance = echarts.init(els.chartEl);
    }

    const t = I18N[currentLang];
    const theme = readThemeTokens();
    const labels = buckets.map((b) => b.label);
    const reqData = buckets.map((b) => b.req);
    const errData = buckets.map((b) => b.err);
    const trafficData = buckets.map((b) => b.bytes);

    const legendData = showTraffic
      ? [t.legend_req, t.legend_traffic, t.legend_err]
      : [t.legend_req, t.legend_err];

    const yAxis = [
      {
        type: 'value',
        name: t.legend_req,
        minInterval: 1,
        nameTextStyle: { color: theme.textColor },
        axisLabel: { color: theme.textColor },
        splitLine: { lineStyle: { color: theme.splitLine, type: 'dashed' } },
      },
    ];

    if (showTraffic) {
      yAxis.push({
        type: 'value',
        name: t.legend_traffic,
        nameTextStyle: { color: '#6366f1' },
        axisLabel: { color: '#6366f1', formatter: (val) => formatBytes(val, 0) },
        splitLine: { show: false },
      });
    }

    const series = [
      {
        id: 'requests',
        name: t.legend_req,
        type: 'line',
        smooth: true,
        showSymbol: false,
        yAxisIndex: 0,
        data: reqData,
        lineStyle: { width: 2.5, color: theme.accent },
        itemStyle: { color: theme.accent },
        areaStyle: {
          color: new echarts.graphic.LinearGradient(0, 0, 0, 1, [
            { offset: 0, color: hexToRgba(theme.accent, 0.28) },
            { offset: 1, color: hexToRgba(theme.accent, 0.01) },
          ]),
        },
      },
    ];

    if (showTraffic) {
      series.push({
        id: 'traffic',
        name: t.legend_traffic,
        type: 'line',
        smooth: true,
        showSymbol: false,
        yAxisIndex: 1,
        data: trafficData,
        lineStyle: { width: 2.5, color: '#6366f1' },
        itemStyle: { color: '#6366f1' },
        areaStyle: {
          color: new echarts.graphic.LinearGradient(0, 0, 0, 1, [
            { offset: 0, color: 'rgba(99, 102, 241, 0.24)' },
            { offset: 1, color: 'rgba(99, 102, 241, 0.01)' },
          ]),
        },
      });
    }

    series.push({
      id: 'errors',
      name: t.legend_err,
      type: 'bar',
      yAxisIndex: 0,
      data: errData,
      barMaxWidth: 16,
      itemStyle: { color: '#ef4444', borderRadius: [4, 4, 0, 0] },
    });

    chartInstance.setOption(
      {
        tooltip: {
          trigger: 'axis',
          axisPointer: { type: 'cross' },
          backgroundColor: theme.tooltipBg,
          borderColor: theme.splitLine,
          textStyle: { color: theme.tooltipText },
          formatter: (params) => {
            if (!Array.isArray(params) || params.length === 0) return '';
            let html = `<div style="font-weight:600;margin-bottom:6px;">${params[0].axisValue}</div>`;
            for (const item of params) {
              const formatted =
                item.seriesId === 'traffic' ? formatBytes(item.value) : formatNumber(item.value);
              html += `<div style="display:flex;justify-content:space-between;gap:16px;margin:2px 0;">
                <span>${item.marker}${item.seriesName}</span>
                <strong>${formatted}</strong>
              </div>`;
            }
            return html;
          },
        },
        legend: {
          data: legendData,
          bottom: 0,
          textStyle: { color: theme.textColor },
        },
        grid: {
          left: '2%',
          right: showTraffic ? '2%' : '3%',
          top: 38,
          bottom: 42,
          containLabel: true,
        },
        xAxis: {
          type: 'category',
          data: labels,
          axisLine: { lineStyle: { color: theme.splitLine } },
          axisLabel: {
            color: theme.textColor,
            rotate: currentRange === '24h' ? 35 : 0,
          },
        },
        yAxis,
        series,
      },
      true
    );
  }

  function renderDashboard() {
    if (!rawData) return;
    const t = I18N[currentLang];

    const updatedMs = Date.parse(rawData.updatedAt);
    const updatedLabel = Number.isNaN(updatedMs)
      ? '--'
      : new Date(updatedMs).toLocaleString(currentLang === 'zh' ? 'zh-CN' : 'en-US');
    els.lastUpdate.textContent = `${t.updated_prefix} ${updatedLabel}`;

    const trafficItems = Array.isArray(rawData.traffic) ? rawData.traffic : [];
    const hasGlobalTraffic = trafficItems.length > 0;
    els.trafficHint.classList.toggle('hidden', hasGlobalTraffic);
    if (!hasGlobalTraffic) els.trafficHint.textContent = t.no_traffic_hint;

    const showTraffic = hasGlobalTraffic && currentWorkerId === 'all';
    els.trafficCard.classList.toggle('hidden', !showTraffic);
    els.statsGrid.classList.toggle('cols-3', !showTraffic);

    const anchorMs = Number.isNaN(updatedMs) ? Date.now() : updatedMs;
    const { buckets, divisor, getKey, bucketMap } = buildTimeBuckets(currentRange, anchorMs);

    const workerItems = Array.isArray(rawData.data) ? rawData.data : [];
    const legacyFallback = new Map();
    const workerStats = new Map();
    let rangeAllReq = 0;
    let totalReq = 0;
    let totalErr = 0;

    for (const item of workerItems) {
      const ts = getItemTimestampMs(item);
      if (Number.isNaN(ts)) continue;
      const bucket = bucketMap.get(getKey(ts));
      if (!bucket) continue;

      const req = Number(item?.sum?.requests) || 0;
      const err = Number(item?.sum?.errors) || 0;
      const wid = getItemWorkerId(item, legacyFallback);

      rangeAllReq += req;
      const ws = workerStats.get(wid) || { req: 0, err: 0 };
      ws.req += req;
      ws.err += err;
      workerStats.set(wid, ws);

      if (currentWorkerId === 'all' || currentWorkerId === wid) {
        bucket.req += req;
        bucket.err += err;
        totalReq += req;
        totalErr += err;
      }
    }

    let totalBytes = 0;
    if (showTraffic) {
      for (const item of trafficItems) {
        const ts = getItemTimestampMs(item);
        if (Number.isNaN(ts)) continue;
        const bucket = bucketMap.get(getKey(ts));
        if (!bucket) continue;

        const bytes = Number(item?.sum?.edgeResponseBytes ?? item?.sum?.bytes) || 0;
        bucket.bytes += bytes;
        totalBytes += bytes;
      }
    }

    els.totalReq.textContent = formatNumber(totalReq);
    els.reqScopeHint.textContent =
      currentWorkerId === 'all'
        ? t.scope_all_tpl.replace('{n}', workerStats.size)
        : t.scope_single_tpl.replace('{name}', getWorkerDisplayName(currentWorkerId));

    els.totalTraffic.textContent = formatBytes(totalBytes);

    const avgVal = Math.round(totalReq / divisor);
    els.avgLabel.textContent = currentRange === '24h' ? t.avg_hourly : t.avg_daily;
    els.avgReq.textContent = formatNumber(avgVal);
    els.avgSub.textContent =
      currentRange === '24h' ? t.avg_sub_24h : currentRange === '7d' ? t.avg_sub_7d : t.avg_sub_30d;

    const errRateNum = totalReq > 0 ? (totalErr / totalReq) * 100 : 0;
    els.errorRate.textContent = `${errRateNum.toFixed(2)}%`;
    els.errorRate.classList.toggle('kpi-val--danger', totalErr > 0);
    els.errorCountSub.textContent = t.error_count_tpl.replace('{n}', formatNumber(totalErr));

    els.chartTitle.textContent = showTraffic ? t.chart_title_both : t.chart_title_req;
    els.chartSubtitle.textContent = currentRange === '24h' ? t.chart_sub_24h : t.chart_sub_days;

    els.rangeButtons.forEach((btn) => {
      btn.classList.toggle('active', btn.dataset.range === currentRange);
    });

    updateAuthUI();
    renderQuota();
    renderChart(buckets, showTraffic);
    renderWorkerTable(workerStats, rangeAllReq);
  }

  function openLoginModal() {
    els.loginError.classList.add('hidden');
    els.loginError.textContent = '';
    els.loginPass.value = '';
    els.loginModal.classList.add('open');
    window.setTimeout(() => {
      if (!els.loginUser.value) els.loginUser.focus();
      else els.loginPass.focus();
    }, 30);
  }

  function closeLoginModal() {
    els.loginModal.classList.remove('open');
    els.loginPass.value = '';
  }

  function handleAuthTrigger() {
    if (isUnlocked()) {
      clearUnlockedSession();
      populateWorkerSelect();
      renderDashboard();
      showToast(I18N[currentLang].toast_logged_out);
      return;
    }
    openLoginModal();
  }

  function bindEvents() {
    els.langBtn.addEventListener('click', () => {
      currentLang = currentLang === 'zh' ? 'en' : 'zh';
      try {
        localStorage.setItem('lang', currentLang);
      } catch {}
      applyStaticTranslations();
      populateWorkerSelect();
      if (rawData) renderDashboard();
    });

    els.authBtn.addEventListener('click', handleAuthTrigger);
    els.authStatePill.addEventListener('click', handleAuthTrigger);
    els.unlockNamesBtn.addEventListener('click', openLoginModal);

    els.loginCloseBtn.addEventListener('click', closeLoginModal);
    els.loginCancelBtn.addEventListener('click', closeLoginModal);
    els.loginModal.addEventListener('click', (e) => {
      if (e.target === els.loginModal) closeLoginModal();
    });
    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape' && els.loginModal.classList.contains('open')) {
        closeLoginModal();
      }
    });

    els.loginForm.addEventListener('submit', async (e) => {
      e.preventDefault();
      const t = I18N[currentLang];
      els.loginError.classList.add('hidden');

      if (!rawData?.auth?.enabled) {
        els.loginError.textContent = t.login_err_unconfigured;
        els.loginError.classList.remove('hidden');
        return;
      }

      const username = els.loginUser.value.trim();
      const password = els.loginPass.value;
      if (!username || !password) return;

      els.loginSubmitBtn.disabled = true;
      els.loginSubmitBtn.textContent = t.login_verifying;

      try {
        const session = await decryptAuthPayload(rawData.auth, username, password);
        saveUnlockedSession(session, els.loginRemember.checked);
        closeLoginModal();
        populateWorkerSelect();
        renderDashboard();
        showToast(t.toast_unlocked);
      } catch (err) {
        els.loginError.textContent =
          err && err.message === 'NO_WEB_CRYPTO' ? t.login_err_crypto : t.login_err_bad;
        els.loginError.classList.remove('hidden');
      } finally {
        els.loginSubmitBtn.disabled = false;
        els.loginSubmitBtn.textContent = t.login_submit;
      }
    });

    els.rangeButtons.forEach((btn) => {
      btn.addEventListener('click', () => {
        if (!rawData || btn.disabled) return;
        currentRange = btn.dataset.range;
        renderDashboard();
      });
    });

    els.workerSelect.addEventListener('change', () => {
      currentWorkerId = els.workerSelect.value;
      renderDashboard();
    });

    els.clearWorkerBtn.addEventListener('click', () => {
      currentWorkerId = 'all';
      els.workerSelect.value = 'all';
      renderDashboard();
    });

    window.addEventListener('ds-theme-change', () => {
      if (rawData) renderDashboard();
    });

    window.addEventListener('resize', () => {
      if (chartInstance) chartInstance.resize();
    });
  }

  async function init() {
    applyStaticTranslations();
    bindEvents();

    try {
      const res = await fetch(`./data.json?t=${Date.now()}`);
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      rawData = await res.json();

      // If site auth was disabled or cleared, drop stale unlocked cache
      if (!rawData?.auth?.enabled && unlockedSession) {
        clearUnlockedSession();
      }

      const legacyFallback = new Map();
      const totalsById = new Map();
      for (const item of rawData.data || []) {
        const wid = getItemWorkerId(item, legacyFallback);
        totalsById.set(wid, (totalsById.get(wid) || 0) + (Number(item?.sum?.requests) || 0));
      }

      allWorkerIds = Array.from(totalsById.entries())
        .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
        .map(([wid]) => wid);

      els.rangeButtons.forEach((btn) => {
        btn.disabled = false;
      });
      populateWorkerSelect();
      renderDashboard();
    } catch (err) {
      console.error('Failed to initialize dashboard:', err);
      els.errorBanner.classList.remove('hidden');
      els.errorBanner.textContent = I18N[currentLang].load_error;
      els.lastUpdate.textContent = '--';
    }
  }

  init();
})();
