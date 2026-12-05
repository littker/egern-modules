/**
 * GLaDOS 每日签到 —— Egern schedule 脚本
 *
 * 用你本人登录后的会话调官方 API（/api/user/checkin）。
 * 不解验证码、不伪造 Turnstile token：人机验证只挂在浏览器页面，API 不经过它。
 *
 * 判定逻辑与本地 Python 版一致：签到接口的措辞不可靠，最终看
 * /api/user/points 里当天有没有 business=system:checkin 的正流水。
 *
 * 凭据来源（优先级从高到低）：
 *   1. 模块 env：GLADOS_COOKIE / GLADOS_USER_AGENT / GLADOS_DOMAIN
 *   2. ctx.storage：glados.cookie / glados.ua（由 glados-capture.js 自动写入）
 */

const DEFAULT_DOMAIN = 'glados-facility.com';
const DEFAULT_UA =
  'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 ' +
  '(KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36';

function fromEnvOrStore(ctx, envKey, storeKey) {
  const env = ctx.env || {};
  const v = env[envKey];
  if (v !== undefined && v !== null && String(v).trim() !== '') return String(v).trim();
  const s = ctx.storage.get(storeKey);
  return s ? String(s).trim() : '';
}

function cleanCookie(raw) {
  return String(raw).replace(/^cookie:\s*/i, '').replace(/^["']+|["']+$/g, '').trim();
}

// 服务端把 3 天写成 "3.0000000000000000"
function num(value) {
  if (value === null || value === undefined || value === '') return null;
  const f = Number(value);
  if (!isFinite(f)) return null;
  return f === Math.round(f) && Math.abs(f) < 1e15 ? Math.round(f) : Math.round(f * 100) / 100;
}

function ymd(d) {
  const p = (n) => (n < 10 ? '0' + n : '' + n);
  return d.getFullYear() + '-' + p(d.getMonth() + 1) + '-' + p(d.getDate());
}

function classify(status, body) {
  const b = body || {};
  const msg = String(b.message || b.msg || '').trim();
  const low = msg.toLowerCase();
  if (low.indexOf('automated check-in detected') >= 0 || low.indexOf('automated checkin') >= 0) {
    return ['automated', msg];
  }
  if (/turnstile|captcha|challenge|人机验证|验证码/.test(low + msg)) return ['challenge', msg];
  if (status === 401 || status === 403) return ['auth', msg || 'HTTP ' + status];
  const ok = ['checkin! got', 'checkin got', 'checkin success', 'observation logged', 'return tomorrow'];
  for (const h of ok) if (low.indexOf(h) >= 0) return ['success', msg];
  if (msg.indexOf('签到成功') >= 0) return ['success', msg];
  if (low.indexOf('repeats') >= 0 || low.indexOf('try tomorrow') >= 0 || low.indexOf('already checked') >= 0) {
    return ['already', msg];
  }
  if (msg.indexOf('没有权限') >= 0 || low.indexOf('unauthorized') >= 0 || b.code === -2) {
    return ['auth', msg];
  }
  if (status === 200 && b.code === 0) return ['ok', msg];
  return ['error', msg || 'HTTP ' + status + ' / code=' + b.code];
}

async function call(ctx, method, url, headers, body) {
  const options = { headers: headers, timeout: 20000, redirect: 'follow' };
  if (body !== undefined) options.body = body;
  const resp = await ctx.http[method](url, options);
  let text = '';
  try {
    text = await resp.text();
  } catch (e) {
    text = '';
  }
  let data = null;
  try {
    data = JSON.parse(text);
  } catch (e) {
    data = { _raw: text.slice(0, 300) };
  }
  return { status: resp.status, data: data };
}

async function snapshot(ctx, base, headers) {
  const snap = { email: null, left: null, points: null, today: null };
  try {
    const r = await call(ctx, 'get', base + '/api/user/status', headers);
    const d = (r.data && r.data.data) || {};
    snap.email = d.email || d.name || null;
    snap.left = num(d.leftDays);
  } catch (e) {}
  try {
    const r = await call(ctx, 'get', base + '/api/user/points', headers);
    snap.points = num(r.data && r.data.points);
    const today = ymd(new Date());
    const rows = (r.data && r.data.history) || [];
    for (const row of rows) {
      if (!row || !row.business) continue;
      if (String(row.business).indexOf('system:checkin') === 0 && String(row.detail) === today) {
        snap.today = { business: row.business, change: num(row.change) };
        break;
      }
    }
  } catch (e) {}
  return snap;
}

function describe(snap) {
  const parts = [];
  if (snap.email) parts.push(String(snap.email));
  if (snap.left !== null) parts.push('剩余 ' + snap.left + ' 天');
  if (snap.points !== null) parts.push('积分 ' + snap.points);
  return parts.join(' · ') || '账号信息不可读';
}

function notify(ctx, title, body) {
  try {
    ctx.notify({ title: title, body: body });
  } catch (e) {
    console.log(title + ' | ' + body);
  }
}

export default async function (ctx) {
  const domain = fromEnvOrStore(ctx, 'GLADOS_DOMAIN', 'glados.domain') || DEFAULT_DOMAIN;
  const cookie = cleanCookie(fromEnvOrStore(ctx, 'GLADOS_COOKIE', 'glados.cookie'));
  const ua = fromEnvOrStore(ctx, 'GLADOS_USER_AGENT', 'glados.ua') || DEFAULT_UA;
  const base = 'https://' + domain;

  if (!cookie) {
    notify(ctx, 'GLaDOS 未配置', '没有 Cookie：填 GLADOS_COOKIE，或启用「会话抓取」模块后用 Safari 打开一次官网。');
    return 'no-cookie';
  }

  const headers = {
    'User-Agent': ua,
    'Accept': 'application/json, text/plain, */*',
    'Accept-Language': 'zh-CN,zh;q=0.9',
    'Origin': base,
    'Referer': base + '/console/checkin',
    'Cookie': cookie,
  };

  try {
    const st = await call(ctx, 'get', base + '/api/user/status', headers);
    if (classify(st.status, st.data)[0] === 'auth') {
      notify(ctx, 'GLaDOS 会话失效', '没有权限：Cookie 过期了。重新登录官网再跑一次，或启用「会话抓取」模块自动更新。');
      ctx.storage.setJSON('glados.last', { at: new Date().toISOString(), kind: 'auth' });
      return 'auth';
    }

    const before = await snapshot(ctx, base, headers);
    const post = await call(ctx, 'post', base + '/api/user/checkin', headers, { token: domain });
    const res = classify(post.status, post.data);
    const kind = res[0];
    const msg = res[1];
    const after = await snapshot(ctx, base, headers);

    let delta = null;
    if (before.points !== null && after.points !== null) {
      delta = Math.round((after.points - before.points) * 100) / 100;
    }
    const line = describe(after);
    const ledger = after.today ? '今日流水 ' + after.today.business + ' +' + after.today.change : '';
    const gained = delta ? '积分 +' + delta : ledger;

    if (kind === 'success' || kind === 'already') {
      const title = kind === 'already' ? 'GLaDOS 今天已签' : 'GLaDOS 签到成功';
      notify(ctx, title, [msg, line, gained].filter(Boolean).join('\n'));
    } else if (kind === 'automated') {
      notify(ctx, 'GLaDOS 被判自动化', 'Cookie 与 UA 不是同一次登录的：' + msg);
    } else if (kind === 'challenge') {
      notify(ctx, 'GLaDOS 要求验证', '去官网手工点一次：' + msg);
    } else if (kind === 'auth') {
      notify(ctx, 'GLaDOS 会话失效', msg);
    } else {
      notify(ctx, 'GLaDOS 签到异常', [msg, line].filter(Boolean).join('\n'));
    }

    ctx.storage.setJSON('glados.last', {
      at: new Date().toISOString(),
      kind: kind,
      message: msg,
      account: line,
      delta: delta,
    });
    console.log('[glados] ' + kind + ' | ' + msg + ' | ' + line);
    return kind;
  } catch (err) {
    notify(ctx, 'GLaDOS 签到失败', '网络或解析异常：' + (err && err.message ? err.message : err));
    console.log('[glados] error ' + err);
    return 'error';
  }
}
