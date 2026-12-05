/**
 * GLaDOS 会话抓取 —— Egern http_response 脚本（可选，需要 MITM）
 *
 * 你在 Safari 里打开官网控制台时，把这次请求的 Cookie 和 User-Agent
 * 原样存进 ctx.storage，签到脚本直接复用。
 * 只读请求头，不改响应、不碰验证码。
 */

export default async function (ctx) {
  const req = ctx.request;
  if (!req) return;

  const h = req.headers;
  const cookie = (h['cookie'] || h.get('cookie') || '').trim();
  const ua = (h['user-agent'] || h.get('user-agent') || '').trim();
  if (!cookie) return;

  const prev = ctx.storage.get('glados.cookie') || '';
  if (cookie === prev) return;

  ctx.storage.set('glados.cookie', cookie);
  if (ua) ctx.storage.set('glados.ua', ua);
  ctx.storage.set('glados.domain', 'glados-facility.com');
  ctx.storage.setJSON('glados.capturedAt', { at: new Date().toISOString(), ua: ua });

  const has = cookie.indexOf('gld:sess') >= 0 ? 'gld:sess' : 'koa:sess';
  ctx.notify({
    title: 'GLaDOS 会话已保存',
    body: 'Cookie ' + cookie.length + ' 字符（' + has + '），UA 已同步。明天 08:05 自动签到。',
  });
}
