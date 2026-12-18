const crypto = require('crypto');
const fs = require('fs');
const path = require('path');

const ACCOUNT_ID = process.env.CF_ACCOUNT_ID;
const API_TOKEN = process.env.CF_API_TOKEN;
const ZONE_ID = process.env.CF_ZONE_ID;
const DASHBOARD_USERNAME = (process.env.DASHBOARD_USERNAME || 'admin').trim();
const DASHBOARD_PASSWORD = (process.env.DASHBOARD_PASSWORD || '').trim();
const ENDPOINT = 'https://api.cloudflare.com/client/v4/graphql';

// 数据文件路径
const DATA_PATH = path.join(__dirname, '../public/data.json');
const PBKDF2_ITERATIONS = 210000;

const WORKER_QUERY = `
  query WorkerStats($accountTag: String!, $dateFrom: Time!, $dateTo: Time!) {
    viewer {
      accounts(filter: { accountTag: $accountTag }) {
        workersInvocationsAdaptive(
          limit: 10000
          orderBy: [datetimeHour_ASC]
          filter: {
            datetime_geq: $dateFrom
            datetime_leq: $dateTo
          }
        ) {
          sum {
            requests
            errors
          }
          dimensions {
            datetime: datetimeHour
            scriptName
          }
        }
      }
    }
  }
`;

const WORKER_AND_ZONE_QUERY = `
  query WorkerAndZoneStats(
    $accountTag: String!
    $zoneTag: String!
    $dateFromWorker: Time!
    $dateFromTraffic: Time!
    $dateTo: Time!
  ) {
    viewer {
      accounts(filter: { accountTag: $accountTag }) {
        workersInvocationsAdaptive(
          limit: 10000
          orderBy: [datetimeHour_ASC]
          filter: {
            datetime_geq: $dateFromWorker
            datetime_leq: $dateTo
          }
        ) {
          sum {
            requests
            errors
          }
          dimensions {
            datetime: datetimeHour
            scriptName
          }
        }
      }
      zones(filter: { zoneTag: $zoneTag }) {
        httpRequests1hGroups(
          limit: 10000
          orderBy: [datetime_ASC]
          filter: {
            datetime_geq: $dateFromTraffic
            datetime_leq: $dateTo
          }
        ) {
          sum {
            edgeResponseBytes: bytes
          }
          dimensions {
            datetime
          }
        }
      }
    }
  }
`;

/**
 * 将所有 Worker 真实名称替换为匿名 ID (w1, w2, ...)，确保公开 data.json 绝不泄露真实名称。
 * 按 30 天总请求数降序分配编号，保证公开视图稳定可读。
 */
function anonymizeWorkerRecords(records) {
  const totals = new Map();
  for (const item of records) {
    const rawName = item?.dimensions?.scriptName || '(unknown)';
    const req = Number(item?.sum?.requests) || 0;
    totals.set(rawName, (totals.get(rawName) || 0) + req);
  }

  const sortedNames = Array.from(totals.entries())
    .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
    .map(([name]) => name);

  const nameToId = new Map();
  const idToName = {};
  sortedNames.forEach((name, idx) => {
    const id = `w${idx + 1}`;
    nameToId.set(name, id);
    idToName[id] = name;
  });

  const sanitizedData = records.map((item) => {
    const rawName = item?.dimensions?.scriptName || '(unknown)';
    return {
      dimensions: {
        datetime: item?.dimensions?.datetime,
        workerId: nameToId.get(rawName) || 'w0',
      },
      sum: {
        requests: Number(item?.sum?.requests) || 0,
        errors: Number(item?.sum?.errors) || 0,
      },
    };
  });

  return { sanitizedData, idToName, workerCount: sortedNames.length };
}

/**
 * 使用 PBKDF2-SHA256 + AES-256-GCM 加密 Worker 名称映射表。
 * 浏览器端通过 Web Crypto API 本地解密，密文与 16 字节 AuthTag 拼接输出，与 Web Crypto AES-GCM 完全兼容。
 */
function encryptWorkerNames(idToName, username, password) {
  if (!password) {
    return { enabled: false };
  }

  const salt = crypto.randomBytes(16);
  const iv = crypto.randomBytes(12);
  const material = JSON.stringify([username, password]);
  const key = crypto.pbkdf2Sync(material, salt, PBKDF2_ITERATIONS, 32, 'sha256');

  const payload = JSON.stringify({
    v: 1,
    u: username,
    names: idToName,
  });

  const cipher = crypto.createCipheriv('aes-256-gcm', key, iv);
  const encrypted = Buffer.concat([cipher.update(payload, 'utf8'), cipher.final()]);
  const authTag = cipher.getAuthTag();
  const combined = Buffer.concat([encrypted, authTag]);

  return {
    enabled: true,
    v: 1,
    alg: 'AES-256-GCM',
    kdf: 'PBKDF2-SHA256',
    iter: PBKDF2_ITERATIONS,
    salt: salt.toString('base64'),
    iv: iv.toString('base64'),
    ct: combined.toString('base64'),
  };
}

async function fetchData() {
  if (!ACCOUNT_ID || !API_TOKEN) {
    console.error('❌ 错误: 环境变量丢失。请检查 CF_ACCOUNT_ID 和 CF_API_TOKEN。');
    process.exitCode = 1;
    return;
  }

  // 1. 准备查询时间范围
  const now = Date.now();
  const dateTo = new Date(now).toISOString();
  const dateFromWorker = new Date(now - 30 * 24 * 60 * 60 * 1000).toISOString();
  const dateFromTraffic = new Date(now - 3 * 24 * 60 * 60 * 1000).toISOString();

  // 2. 使用 GraphQL variables 参数化构建请求体
  const payload = ZONE_ID
    ? {
        query: WORKER_AND_ZONE_QUERY,
        variables: {
          accountTag: ACCOUNT_ID,
          zoneTag: ZONE_ID,
          dateFromWorker,
          dateFromTraffic,
          dateTo,
        },
      }
    : {
        query: WORKER_QUERY,
        variables: {
          accountTag: ACCOUNT_ID,
          dateFrom: dateFromWorker,
          dateTo,
        },
      };

  try {
    console.log('📡 正在连接 Cloudflare GraphQL API...');

    const response = await fetch(ENDPOINT, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${API_TOKEN}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(payload),
      signal: AbortSignal.timeout(20000),
    });

    const json = await response.json().catch(() => null);

    if (!response.ok) {
      console.error(`❌ HTTP 错误: ${response.status} ${response.statusText}`);
      if (json) console.error('详情:', JSON.stringify(json, null, 2));
      process.exitCode = 1;
      return;
    }

    if (json?.errors?.length > 0) {
      console.error('❌ API 返回错误:', JSON.stringify(json.errors, null, 2));
      process.exitCode = 1;
      return;
    }

    const viewer = json?.data?.viewer;
    const accounts = viewer?.accounts;

    if (!accounts || accounts.length === 0) {
      console.error('❌ 未找到 Worker 数据');
      process.exitCode = 1;
      return;
    }

    // 3. 获取并脱敏整理新数据
    const rawWorkerData = accounts[0].workersInvocationsAdaptive || [];
    if (rawWorkerData.length >= 10000) {
      console.warn('⚠️ Worker 记录数达到 10000 上限，可能存在截断！');
    }

    const { sanitizedData, idToName, workerCount } = anonymizeWorkerRecords(rawWorkerData);
    const authPayload = encryptWorkerNames(idToName, DASHBOARD_USERNAME, DASHBOARD_PASSWORD);

    if (authPayload.enabled) {
      console.log(`🔐 已使用 AES-256-GCM 加密 ${workerCount} 个 Worker 真实名称（公开数据仅保留匿名编号）`);
    } else {
      console.log(`🛡️ 未配置 DASHBOARD_PASSWORD，公开数据已脱敏隐藏 ${workerCount} 个 Worker 真实名称`);
    }

    let newTrafficData = [];
    if (ZONE_ID && viewer.zones && viewer.zones.length > 0) {
      newTrafficData = viewer.zones[0].httpRequests1hGroups || [];
      console.log(`✅ 获取到最新流量数据: ${newTrafficData.length} 条 (最近3天)`);
    }

    // 4. 读取旧流量数据并增量合并
    let mergedTraffic = [];
    if (fs.existsSync(DATA_PATH)) {
      try {
        const fileContent = JSON.parse(fs.readFileSync(DATA_PATH, 'utf8'));
        if (Array.isArray(fileContent.traffic)) {
          mergedTraffic = fileContent.traffic;
          console.log(`📂 读取本地历史流量数据: ${mergedTraffic.length} 条`);
        }
      } catch {
        console.warn('⚠️ 本地数据读取失败，将重新建立历史记录');
      }
    }

    const trafficMap = new Map();
    for (const item of mergedTraffic) {
      if (item?.dimensions?.datetime) {
        trafficMap.set(item.dimensions.datetime, item);
      }
    }
    for (const item of newTrafficData) {
      if (item?.dimensions?.datetime) {
        trafficMap.set(item.dimensions.datetime, item);
      }
    }

    const cutoffMs = Date.now() - 35 * 24 * 60 * 60 * 1000;
    mergedTraffic = Array.from(trafficMap.values())
      .filter((item) => Date.parse(item.dimensions.datetime) > cutoffMs)
      .sort((a, b) => Date.parse(a.dimensions.datetime) - Date.parse(b.dimensions.datetime));

    // 5. 紧凑 JSON 写入
    const output = {
      updatedAt: new Date().toISOString(),
      granularity: 'hour',
      workerCount,
      auth: authPayload,
      data: sanitizedData,
      traffic: mergedTraffic,
    };

    const publicDir = path.dirname(DATA_PATH);
    if (!fs.existsSync(publicDir)) fs.mkdirSync(publicDir, { recursive: true });

    const serialized = JSON.stringify(output);
    fs.writeFileSync(DATA_PATH, serialized);

    const sizeKB = (Buffer.byteLength(serialized, 'utf8') / 1024).toFixed(1);
    console.log(
      `✅ 数据已保存 (${sizeKB} KB)！Worker 小时记录: ${sanitizedData.length} 条 | 流量记录: ${mergedTraffic.length} 条`
    );
  } catch (error) {
    console.error('❌ 请求异常:', error.message);
    process.exitCode = 1;
  }
}

if (require.main === module) {
  fetchData();
}

module.exports = { anonymizeWorkerRecords, encryptWorkerNames };
