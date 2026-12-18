(() => {
  'use strict';

  const DAILY_LIMIT = 100000;

  const I18N = {
    zh: {
      title: 'Cloudflare Worker 监控',
      loading: '数据加载中...',
      updated_prefix: '更新于',
      no_traffic_hint: '未配置 CF_ZONE_ID（仅展示 Worker 请求）',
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
      col_worker: 'Worker 名称',
      col_requests: '请求数',
      col_share: '占比',
      col_errors: '错误数',
      col_error_rate: '错误率',
      no_data_in_range: '当前时间范围内暂无请求记录',
      load_error: '加载 data.json 失败，请确认已运行 GitHub Action 或稍后重试。',
    },
    en: {
      title: 'Cloudflare Worker Monitor',
      loading: 'Loading data...',
      updated_prefix: 'Updated',
      no_traffic_hint: 'CF_ZONE_ID not configured (Requests only)',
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
      col_worker: 'Worker',
      col_requests: 'Requests',
      col_share: 'Share',
      col_errors: 'Errors',
      col_error_rate: 'Error Rate',
      no_data_in_range: 'No requests recorded in this time range',
      load_error: 'Failed to load data.json. Ensure the GitHub Action has run and try again.',
    },
  };

  let rawData = null;
  let allWorkerNames = [];
  let currentRange = '24h';
  let currentWorker = 'all';
  let currentLang = detectInitialLang();
  let chartInstance = null;

  const els = {
    langBtn: document.getElementById('langBtn'),
    themeBtn: document.getElementById('themeBtn'),
    lastUpdate: document.getElementById('lastUpdate'),
    trafficHint: document.getElementById('trafficHint'),
    errorBanner: document.getElementById('errorBanner'),
    quotaPercent: document.getElementById('quotaPercent'),
    quotaBar: document.getElementById('quotaBar'),
    todayUsed: document.getElementById('todayUsed'),
    dailyLimitVal: document.getElementById('dailyLimitVal'),
    rangeButtons: Array.from(document.querySelectorAll('.btn[data-range]')),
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
    breakdownSection: document.getElementById('breakdownSection'),
    clearWorkerBtn: document.getElementById('clearWorkerBtn'),
    workerTableBody: document.getElementById('workerTableBody'),
  };

  function detectInitialLang() {
    try {
      const saved = localStorage.getItem('lang');
      if (saved === 'zh' || saved === 'en') return saved;
    } catch {}
    const browserLang = (navigator.language || '').toLowerCase();
    return browserLang.startsWith('zh') ? 'zh' : 'en';
  }

  function getSystemTheme() {
    return window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
  }

  function getEffectiveTheme() {
    try {
      const saved = localStorage.getItem('theme');
      if (saved === 'dark' || saved === 'light') return saved;
    } catch {}
    return getSystemTheme();
  }

  function applyTheme(theme) {
    document.documentElement.setAttribute('data-theme', theme);
    els.themeBtn.textContent = theme === 'dark' ? '☀️' : '🌙';
    if (rawData) renderDashboard();
  }

  function toggleTheme() {
    const current = document.documentElement.getAttribute('data-theme') || getEffectiveTheme();
    const next = current === 'dark' ? 'light' : 'dark';
    const system = getSystemTheme();
    try {
      if (next === system) {
        localStorage.removeItem('theme');
      } else {
        localStorage.setItem('theme', next);
      }
    } catch {}
    applyTheme(next);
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
    if (!raw) return NaN;
    return Date.parse(raw);
  }

  function applyStaticTranslations() {
    const t = I18N[currentLang];
    document.documentElement.lang = currentLang === 'zh' ? 'zh-CN' : 'en';
    document.title = t.title;
    els.langBtn.textContent = currentLang === 'zh' ? 'EN' : '中';
    els.dailyLimitVal.textContent = formatNumber(DAILY_LIMIT);

    document.querySelectorAll('[data-i18n]').forEach((node) => {
      const key = node.getAttribute('data-i18n');
      if (t[key]) node.textContent = t[key];
    });
  }

  function populateWorkerSelect() {
    const t = I18N[currentLang];
    const prev = currentWorker;
    els.workerSelect.textContent = '';

    const allOpt = document.createElement('option');
    allOpt.value = 'all';
    allOpt.textContent = `${t.all_workers} (${allWorkerNames.length})`;
    els.workerSelect.appendChild(allOpt);

    for (const name of allWorkerNames) {
      const opt = document.createElement('option');
      opt.value = name;
      opt.textContent = name;
      els.workerSelect.appendChild(opt);
    }

    els.workerSelect.value = allWorkerNames.includes(prev) ? prev : 'all';
    currentWorker = els.workerSelect.value;
    els.workerSelect.disabled = allWorkerNames.length === 0;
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
    if (rawPct >= 80) {
      els.quotaBar.classList.add('danger');
    } else if (rawPct >= 60) {
      els.quotaBar.classList.add('warning');
    }
  }

  function buildTimeBuckets(range, anchorMs) {
    const anchor = new Date(anchorMs);
    const buckets = [];
    const bucketMap = new Map();

    if (range === '24h') {
      const baseYear = anchor.getFullYear();
      const baseMonth = anchor.getMonth();
      const baseDay = anchor.getDate();
      const baseHour = anchor.getHours();

      for (let i = 23; i >= 0; i--) {
        const d = new Date(baseYear, baseMonth, baseDay, baseHour - i, 0, 0, 0);
        const key = d.getTime();
        const label = `${pad2(d.getMonth() + 1)}-${pad2(d.getDate())} ${pad2(d.getHours())}:00`;
        const bucket = { key, label, req: 0, err: 0, bytes: 0 };
        buckets.push(bucket);
        bucketMap.set(key, bucket);
      }

      return {
        buckets,
        divisor: 24,
        getKey: (ts) => {
          const d = new Date(ts);
          return new Date(d.getFullYear(), d.getMonth(), d.getDate(), d.getHours(), 0, 0, 0).getTime();
        },
        bucketMap,
      };
    }

    const days = range === '7d' ? 7 : 30;
    const baseUtcYear = anchor.getUTCFullYear();
    const baseUtcMonth = anchor.getUTCMonth();
    const baseUtcDay = anchor.getUTCDate();
    const years = new Set();
    const rawDays = [];

    for (let i = days - 1; i >= 0; i--) {
      const d = new Date(Date.UTC(baseUtcYear, baseUtcMonth, baseUtcDay - i));
      years.add(d.getUTCFullYear());
      rawDays.push(d);
    }

    const multiYear = years.size > 1;
    for (const d of rawDays) {
      const key = d.toISOString().slice(0, 10);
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
    const entries = Array.from(workerStats.entries()).sort(
      (a, b) => b[1].req - a[1].req || a[0].localeCompare(b[0])
    );

    els.breakdownSection.hidden = allWorkerNames.length === 0;
    els.clearWorkerBtn.hidden = currentWorker === 'all';
    els.workerTableBody.textContent = '';

    if (entries.length === 0) {
      const tr = document.createElement('tr');
      const td = document.createElement('td');
      td.colSpan = 5;
      td.style.textAlign = 'center';
      td.style.color = 'var(--text-sub)';
      td.textContent = t.no_data_in_range;
      tr.appendChild(td);
      els.workerTableBody.appendChild(tr);
      return;
    }

    for (const [name, stat] of entries) {
      const tr = document.createElement('tr');
      if (currentWorker === name) tr.classList.add('selected');
      tr.addEventListener('click', () => {
        currentWorker = currentWorker === name ? 'all' : name;
        els.workerSelect.value = currentWorker;
        renderDashboard();
      });

      const sharePct = rangeTotalReq > 0 ? (stat.req / rangeTotalReq) * 100 : 0;
      const errPct = stat.req > 0 ? (stat.err / stat.req) * 100 : 0;

      const tdName = document.createElement('td');
      tdName.className = 'worker-name';
      tdName.textContent = name;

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
      pctSpan.className = 'share-pct';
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

  function renderChart(buckets, showTraffic) {
    if (typeof echarts === 'undefined') return;
    if (!chartInstance) {
      chartInstance = echarts.init(els.chartEl);
    }

    const t = I18N[currentLang];
    const isDark = document.documentElement.getAttribute('data-theme') === 'dark';
    const textColor = isDark ? '#94a3b8' : '#64748b';
    const splitLineColor = isDark ? '#334155' : '#e2e8f0';
    const tooltipBg = isDark ? 'rgba(15, 23, 42, 0.94)' : 'rgba(255, 255, 255, 0.96)';
    const tooltipText = isDark ? '#f1f5f9' : '#0f172a';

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
        nameTextStyle: { color: textColor },
        axisLabel: { color: textColor },
        splitLine: { lineStyle: { color: splitLineColor, type: 'dashed' } },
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
        lineStyle: { width: 2.5, color: '#f38020' },
        itemStyle: { color: '#f38020' },
        areaStyle: {
          color: new echarts.graphic.LinearGradient(0, 0, 0, 1, [
            { offset: 0, color: 'rgba(243, 128, 32, 0.28)' },
            { offset: 1, color: 'rgba(243, 128, 32, 0.02)' },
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
            { offset: 0, color: 'rgba(99, 102, 241, 0.22)' },
            { offset: 1, color: 'rgba(99, 102, 241, 0.02)' },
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
      barMaxWidth: 18,
      itemStyle: { color: '#ef4444', borderRadius: [4, 4, 0, 0] },
    });

    chartInstance.setOption(
      {
        tooltip: {
          trigger: 'axis',
          axisPointer: { type: 'cross' },
          backgroundColor: tooltipBg,
          borderColor: splitLineColor,
          textStyle: { color: tooltipText },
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
          textStyle: { color: textColor },
        },
        grid: {
          left: '2%',
          right: showTraffic ? '2%' : '3%',
          top: 40,
          bottom: 42,
          containLabel: true,
        },
        xAxis: {
          type: 'category',
          data: labels,
          axisLine: { lineStyle: { color: splitLineColor } },
          axisLabel: {
            color: textColor,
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

    // Header metadata
    const updatedMs = Date.parse(rawData.updatedAt);
    const updatedLabel = Number.isNaN(updatedMs)
      ? '--'
      : new Date(updatedMs).toLocaleString(currentLang === 'zh' ? 'zh-CN' : 'en-US');
    els.lastUpdate.textContent = `${t.updated_prefix}: ${updatedLabel}`;

    const trafficItems = Array.isArray(rawData.traffic) ? rawData.traffic : [];
    const hasGlobalTraffic = trafficItems.length > 0;
    els.trafficHint.hidden = hasGlobalTraffic;
    if (!hasGlobalTraffic) els.trafficHint.textContent = t.no_traffic_hint;

    const showTraffic = hasGlobalTraffic && currentWorker === 'all';
    els.trafficCard.hidden = !showTraffic;
    els.statsGrid.classList.toggle('cols-3', !showTraffic);

    // Anchor buckets to data freshness so the latest fetched bucket is always aligned
    const anchorMs = Number.isNaN(updatedMs) ? Date.now() : updatedMs;
    const { buckets, divisor, getKey, bucketMap } = buildTimeBuckets(currentRange, anchorMs);

    const workerItems = Array.isArray(rawData.data) ? rawData.data : [];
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
      const scriptName = item?.dimensions?.scriptName || '(unknown)';

      rangeAllReq += req;
      const ws = workerStats.get(scriptName) || { req: 0, err: 0 };
      ws.req += req;
      ws.err += err;
      workerStats.set(scriptName, ws);

      if (currentWorker === 'all' || currentWorker === scriptName) {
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

    // Stats cards
    els.totalReq.textContent = formatNumber(totalReq);
    els.reqScopeHint.textContent =
      currentWorker === 'all'
        ? t.scope_all_tpl.replace('{n}', workerStats.size)
        : t.scope_single_tpl.replace('{name}', currentWorker);

    els.totalTraffic.textContent = formatBytes(totalBytes);

    const avgVal = Math.round(totalReq / divisor);
    els.avgLabel.textContent = currentRange === '24h' ? t.avg_hourly : t.avg_daily;
    els.avgReq.textContent = formatNumber(avgVal);
    els.avgSub.textContent =
      currentRange === '24h' ? t.avg_sub_24h : currentRange === '7d' ? t.avg_sub_7d : t.avg_sub_30d;

    const errRateNum = totalReq > 0 ? (totalErr / totalReq) * 100 : 0;
    els.errorRate.textContent = `${errRateNum.toFixed(2)}%`;
    els.errorRate.classList.toggle('danger-color', totalErr > 0);
    els.errorCountSub.textContent = t.error_count_tpl.replace('{n}', formatNumber(totalErr));

    // Chart headers
    els.chartTitle.textContent = showTraffic ? t.chart_title_both : t.chart_title_req;
    els.chartSubtitle.textContent = currentRange === '24h' ? t.chart_sub_24h : t.chart_sub_days;

    // Range button active state
    els.rangeButtons.forEach((btn) => {
      btn.classList.toggle('active', btn.dataset.range === currentRange);
    });

    renderQuota();
    renderChart(buckets, showTraffic);
    renderWorkerTable(workerStats, rangeAllReq);
  }

  function bindEvents() {
    els.themeBtn.addEventListener('click', toggleTheme);

    if (window.matchMedia) {
      const mq = window.matchMedia('(prefers-color-scheme: dark)');
      const onSystemChange = () => {
        try {
          if (!localStorage.getItem('theme')) {
            applyTheme(getSystemTheme());
          }
        } catch {}
      };
      if (mq.addEventListener) mq.addEventListener('change', onSystemChange);
      else if (mq.addListener) mq.addListener(onSystemChange);
    }

    els.langBtn.addEventListener('click', () => {
      currentLang = currentLang === 'zh' ? 'en' : 'zh';
      try {
        localStorage.setItem('lang', currentLang);
      } catch {}
      applyStaticTranslations();
      populateWorkerSelect();
      if (rawData) renderDashboard();
    });

    els.rangeButtons.forEach((btn) => {
      btn.addEventListener('click', () => {
        if (!rawData || btn.disabled) return;
        currentRange = btn.dataset.range;
        renderDashboard();
      });
    });

    els.workerSelect.addEventListener('change', () => {
      currentWorker = els.workerSelect.value;
      renderDashboard();
    });

    els.clearWorkerBtn.addEventListener('click', () => {
      currentWorker = 'all';
      els.workerSelect.value = 'all';
      renderDashboard();
    });

    window.addEventListener('resize', () => {
      if (chartInstance) chartInstance.resize();
    });
  }

  async function init() {
    applyStaticTranslations();
    applyTheme(getEffectiveTheme());
    bindEvents();

    try {
      const res = await fetch(`./data.json?t=${Date.now()}`);
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      rawData = await res.json();

      const totalsByWorker = new Map();
      for (const item of rawData.data || []) {
        const name = item?.dimensions?.scriptName || '(unknown)';
        totalsByWorker.set(name, (totalsByWorker.get(name) || 0) + (Number(item?.sum?.requests) || 0));
      }
      allWorkerNames = Array.from(totalsByWorker.entries())
        .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
        .map(([name]) => name);

      els.rangeButtons.forEach((btn) => {
        btn.disabled = false;
      });
      populateWorkerSelect();
      renderDashboard();
    } catch (err) {
      console.error('Failed to initialize dashboard:', err);
      els.errorBanner.hidden = false;
      els.errorBanner.textContent = I18N[currentLang].load_error;
      els.lastUpdate.textContent = '--';
    }
  }

  init();
})();
