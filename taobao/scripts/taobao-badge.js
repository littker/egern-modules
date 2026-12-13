// taobao-badge.js —— Egern 原生外壳（原始逻辑零改动）
// 源码：https://raw.githubusercontent.com/xingjiu29/Taobao/refs/heads/main/TaobaoBadge.js
//
// 外壳只做一件事：把 Egern 的 ctx 翻译成脚本所期待的 $request / $response / $done / $argument，
// 再把 $done 的结果翻译成 Egern 的返回值。原始代码作为函数体原样执行（new Function，不经字符串改写），
// 不读写 globalThis，跑完不留全局变量。

const ORIGINAL = "function b64dec(s) {\n  var c = \"ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/\";\n  var out = [], buf = 0, bits = 0;\n  for (var i = 0; i < s.length; i++) {\n    var ch = s.charAt(i);\n    if (ch === \"=\") break;\n    var v = c.indexOf(ch);\n    if (v < 0) continue;\n    buf = (buf << 6) | v;\n    bits += 6;\n    if (bits >= 8) { bits -= 8; out.push((buf >> bits) & 0xff); }\n  }\n  return out;\n}\n\nfunction b64enc(bytes) {\n  var c = \"ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/\";\n  var out = \"\";\n  for (var i = 0; i < bytes.length; i += 3) {\n    var b0 = bytes[i];\n    var b1 = i + 1 < bytes.length ? bytes[i + 1] : 0;\n    var b2 = i + 2 < bytes.length ? bytes[i + 2] : 0;\n    out += c.charAt(b0 >> 2);\n    out += c.charAt(((b0 & 3) << 4) | (b1 >> 4));\n    out += i + 1 < bytes.length ? c.charAt(((b1 & 15) << 2) | (b2 >> 6)) : \"=\";\n    out += i + 2 < bytes.length ? c.charAt(b2 & 63) : \"=\";\n  }\n  return out;\n}\n\nfunction toStr(a) {\n  var s = \"\";\n  for (var i = 0; i < a.length; i++) s += String.fromCharCode(a[i]);\n  try { return decodeURIComponent(escape(s)); } catch (e) { return s; }\n}\n\nfunction bodyToString(b) {\n  if (b === null || b === undefined) return \"\";\n  if (typeof b === \"string\") return b.replace(/^\\s+|\\s+$/g, \"\");\n  if (typeof b === \"object\" && typeof b.length === \"number\") {\n    var a = [];\n    for (var i = 0; i < b.length; i++) a.push(b[i] & 0xff);\n    return toStr(a).replace(/^\\s+|\\s+$/g, \"\");\n  }\n  return String(b);\n}\n\nvar raw = bodyToString($response.body);\nvar layers = 0;\nvar text = raw;\nwhile (layers < 3 && text.charAt(0) !== \"{\") {\n  var next = toStr(b64dec(text));\n  if (!next || next === text) break;\n  text = next;\n  layers++;\n}\n\nvar j;\ntry {\n  j = JSON.parse(text);\n} catch (e) {\n  $done({});\n  throw new Error(\"parse\");\n}\n\nvar d = j.data;\nif (d && typeof d === \"object\") {\n  // Hard-reset the video/drama tab icon. Use explicit empty values instead of\n  // delete: some Taobao builds treat a missing field as \"keep the cached icon\",\n  // while an empty value tells them to drop the promotional cover.\n  d.picUrl = \"\";\n  d.iconStreams = \"[]\";\n  d.topRight = {};\n  d.recReason = \"\";\n  d.recReasonPic = \"\";\n  d.displayVideoIcon = \"false\";\n  d.liveAnimation = \"false\";\n  d.live = \"false\";\n  d.admissibleTriggers = [];\n  if (Object.prototype.toString.call(d.topTabConfigs) === \"[object Array]\") {\n    for (var ti = 0; ti < d.topTabConfigs.length; ti++) {\n      var tab = d.topTabConfigs[ti];\n      if (tab && tab.options && tab.options.badge) tab.options.badge = {};\n    }\n  }\n}\n\nvar outStr = JSON.stringify(j);\nfor (var L = 0; L < layers; L++) {\n  var arr = [];\n  for (var i = 0; i < outStr.length; i++) arr.push(outStr.charCodeAt(i) & 0xff);\n  outStr = b64enc(arr);\n}\n\n$done({ body: outStr });\n";

function plainHeaders(h) {
  const o = {};
  if (!h) return o;
  if (typeof h.forEach === "function") { h.forEach((v, k) => { o[k] = v; }); return o; }
  return Object.assign(o, h);
}

export default async function (ctx) {
  const req = ctx.request || {};
  const resp = ctx.response || null;
  const isRequestPhase = !resp;

  let reqBody = null;
  if (false && isRequestPhase) {
    try { reqBody = await ctx.request.text(); } catch (e) { reqBody = null; }
  }

  let respBody = null;
  if (!isRequestPhase) {
    try { respBody = await ctx.response.text(); } catch (e) { respBody = null; }
  }

  const $request = { url: req.url || "", headers: plainHeaders(req.headers), body: reqBody };
  const $response = isRequestPhase ? undefined : {
    status: resp.status || 200,
    headers: plainHeaders(resp.headers),
    body: respBody,
  };
  const $argument = ctx.env || {};

  let called = false;
  let result = null;
  const $done = (obj) => { called = true; result = obj || {}; };

  try {
    new Function("$request", "$response", "$done", "$argument", ORIGINAL)(
      $request, $response, $done, $argument
    );
  } catch (e) {
    return;
  }

  if (!called) return;

  // 请求阶段用 $done({response:{...}}) 直接合成响应 → ctx.respond
  if (isRequestPhase) {
    if (result && result.response) {
      const r = result.response;
      return ctx.respond({
        status: r.status || 200,
        headers: r.headers || {},
        body: r.body,
      });
    }
    return;
  }

  // 响应阶段：$done({body}) → return {body}
  const out = {};
  if (result && result.body !== undefined && result.body !== null) out.body = result.body;
  if (result && result.headers !== undefined) out.headers = result.headers;
  if (result && result.status !== undefined) out.status = result.status;
  return Object.keys(out).length ? out : undefined;
}
