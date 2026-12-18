const fs = require('fs');
const path = require('path');

const ACCOUNT_ID = process.env.CF_ACCOUNT_ID;
const API_TOKEN = process.env.CF_API_TOKEN;
const ZONE_ID = process.env.CF_ZONE_ID;
const ENDPOINT = 'https://api.cloudflare.com/client/v4/graphql';

// 数据文件路径
const DATA_PATH = path.join(__dirname, '../public/data.json');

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

async function fetchData() {
  if (!ACCOUNT_ID || !API_TOKEN) {
    console.error('❌ 错误: 环境变量丢失。请检查 CF_ACCOUNT_ID 和 CF_API_TOKEN。');
    process.exitCode = 1;
    return;
  }

  // 1. 准备查询时间范围
  const now = Date.now();
  const dateTo = new Date(now).toISOString();
  // Worker 请求数：按小时聚合可稳定覆盖完整 30 天
  const dateFromWorker = new Date(now - 30 * 24 * 60 * 60 * 1000).toISOString();
  // 流量数据：免费版 API 仅允许查最近 3 天，采用增量合并保存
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

    // 3. 获取并整理新数据
    const newWorkerData = accounts[0].workersInvocationsAdaptive || [];
    if (newWorkerData.length >= 10000) {
      console.warn('⚠️ Worker 记录数达到 10000 上限，可能存在截断！');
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

    // 5. 紧凑 JSON 写入，减少带宽与仓库体积
    const output = {
      updatedAt: new Date().toISOString(),
      granularity: 'hour',
      data: newWorkerData,
      traffic: mergedTraffic,
    };

    const publicDir = path.dirname(DATA_PATH);
    if (!fs.existsSync(publicDir)) fs.mkdirSync(publicDir, { recursive: true });

    const serialized = JSON.stringify(output);
    fs.writeFileSync(DATA_PATH, serialized);

    const sizeKB = (Buffer.byteLength(serialized, 'utf8') / 1024).toFixed(1);
    console.log(
      `✅ 数据已保存 (${sizeKB} KB)！Worker 小时记录: ${newWorkerData.length} 条 | 流量记录: ${mergedTraffic.length} 条`
    );
  } catch (error) {
    console.error('❌ 请求异常:', error.message);
    process.exitCode = 1;
  }
}

fetchData();
