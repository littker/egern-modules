// taobao-global.js —— Egern 原生外壳（原始逻辑零改动）
// 源码：https://raw.githubusercontent.com/xingjiu29/Taobao/refs/heads/main/TaobaoGlobal.js
//
// 外壳只做一件事：把 Egern 的 ctx 翻译成脚本所期待的 $request / $response / $done / $argument，
// 再把 $done 的结果翻译成 Egern 的返回值。原始代码作为函数体原样执行（new Function，不经字符串改写），
// 不读写 globalThis，跑完不留全局变量。

const ORIGINAL = "function b64dec(s) {\n  var c = \"ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/\";\n  var out = [], buf = 0, bits = 0;\n  for (var i = 0; i < s.length; i++) {\n    var ch = s.charAt(i);\n    if (ch === \"=\") break;\n    var v = c.indexOf(ch);\n    if (v < 0) continue;\n    buf = (buf << 6) | v;\n    bits += 6;\n    if (bits >= 8) { bits -= 8; out.push((buf >> bits) & 0xff); }\n  }\n  return out;\n}\n\nfunction b64enc(bytes) {\n  var c = \"ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/\";\n  var out = \"\";\n  for (var i = 0; i < bytes.length; i += 3) {\n    var b0 = bytes[i];\n    var b1 = i + 1 < bytes.length ? bytes[i + 1] : 0;\n    var b2 = i + 2 < bytes.length ? bytes[i + 2] : 0;\n    out += c.charAt(b0 >> 2);\n    out += c.charAt(((b0 & 3) << 4) | (b1 >> 4));\n    out += i + 1 < bytes.length ? c.charAt(((b1 & 15) << 2) | (b2 >> 6)) : \"=\";\n    out += i + 2 < bytes.length ? c.charAt(b2 & 63) : \"=\";\n  }\n  return out;\n}\n\nfunction toStr(a) {\n  var s = \"\";\n  for (var i = 0; i < a.length; i++) s += String.fromCharCode(a[i]);\n  try { return decodeURIComponent(escape(s)); } catch (e) { return s; }\n}\n\nfunction bodyToString(b) {\n  if (b === null || b === undefined) return \"\";\n  if (typeof b === \"string\") return b.replace(/^\\s+|\\s+$/g, \"\");\n  if (typeof b === \"object\" && typeof b.length === \"number\") {\n    var a = [];\n    for (var i = 0; i < b.length; i++) a.push(b[i] & 0xff);\n    return toStr(a).replace(/^\\s+|\\s+$/g, \"\");\n  }\n  return String(b);\n}\n\nvar BLOCK_TITLES = [\n  \"神店榜\", \"TopPicks\", \"Top Picks\", \"淘金币\", \"飞猪旅行\", \"物流中心\",\n  \"看短剧\", \"AI陪你逛\", \"Bonus\", \"短剧\", \"淘宝秒杀\", \"淘宝直播\",\n  \"大牌补贴\", \"淘工厂\", \"芭芭农场\"\n];\n\nvar BLOCK_IMG_IDS = [\"O1CN01XiFCojoDqHJ2ulb4\"];\n\nfunction titleOf(el) {\n  try {\n    if (el.smartContent && typeof el.smartContent === \"object\" && typeof el.smartContent.title === \"string\") return el.smartContent.title;\n    if (typeof el.title === \"string\") return el.title;\n    if (el[\"0\"] && typeof el[\"0\"] === \"object\" && typeof el[\"0\"].title === \"string\") return el[\"0\"].title;\n  } catch (e) {}\n  return \"\";\n}\n\nfunction shouldDrop(el) {\n  var t = titleOf(el);\n  if (t && BLOCK_TITLES.indexOf(t) >= 0) return true;\n  try {\n    var s = JSON.stringify(el);\n    if (s.length > 80000) return false;\n    for (var i = 0; i < BLOCK_IMG_IDS.length; i++) {\n      if (s.indexOf(BLOCK_IMG_IDS[i]) >= 0) return true;\n    }\n  } catch (e) {}\n  return false;\n}\n\nfunction trim(root) {\n  var removed = 0;\n  (function walk(o, depth) {\n    if (!o || typeof o !== \"object\" || depth > 12) return;\n    if (Array.isArray(o)) {\n      for (var i = o.length - 1; i >= 0; i--) {\n        var el = o[i];\n        if (el && typeof el === \"object\" && shouldDrop(el)) { o.splice(i, 1); removed++; continue; }\n        walk(el, depth + 1);\n      }\n      return;\n    }\n    for (var k in o) walk(o[k], depth + 1);\n  })(root, 0);\n  return removed;\n}\n\nfunction isIntlSection(sec) {\n  var t = \"\";\n  try { t = String((sec && sec.template && sec.template.name) || \"\").toLowerCase(); } catch (e) {}\n  return t.indexOf(\"homeintl\") >= 0 || t.indexOf(\"_intl\") >= 0;\n}\n\nfunction hdrValue(name) {\n  var h = ($request && $request.headers) || {};\n  for (var k in h) {\n    if (String(k).toLowerCase() === name) return String(h[k] || \"\");\n  }\n  return \"\";\n}\n\nvar REGION = hdrValue(\"x-region-channel\").toUpperCase();\nvar I18N = hdrValue(\"x-app-i18n\").toUpperCase();\nvar SITE_KNOWN = REGION.length > 0 || I18N.length > 0;\nvar IS_GLOBAL_SITE = !SITE_KNOWN || REGION.indexOf(\"GLOBAL\") >= 0 || I18N.indexOf(\"GLOBAL\") >= 0;\n\nfunction clearWords(node, depth) {\n  if (!node || typeof node !== \"object\" || depth > 14) return 0;\n  var n = 0;\n  if (Array.isArray(node)) {\n    for (var i = 0; i < node.length; i++) n += clearWords(node[i], depth + 1);\n    return n;\n  }\n  for (var k in node) {\n    var v = node[k];\n    var lk = k.toLowerCase();\n    if (typeof v === \"string\") {\n      if (lk === \"searchtext\" || lk === \"displaytext\") {\n        if (v.length > 0) { node[k] = \"\"; n++; }\n      }\n    } else if (v && typeof v === \"object\") {\n      n += clearWords(v, depth + 1);\n    }\n  }\n  return n;\n}\n\nfunction cleanSearchBar(sec) {\n  var sub = sec && sec.subSection;\n  if (!sub || typeof sub !== \"object\") return 0;\n  var n = 0;\n\n  var tb = sub.tabBar;\n  if (tb && tb.item && typeof tb.item === \"object\" && !Array.isArray(tb.item)) {\n    var keys = Object.keys(tb.item).sort(function (a, b) { return Number(a) - Number(b); });\n    var kept = [];\n    for (var i = 0; i < keys.length; i++) {\n      var it = tb.item[keys[i]];\n      var c = (it && it.content) || {};\n      var title = String(c.title || c.selectTitle || \"\");\n      var biz = String(c.bizCode || \"\").toLowerCase();\n      if (title.indexOf(\"推荐\") >= 0 || title.indexOf(\"关注\") >= 0 ||\n          biz.indexOf(\"tuijian\") >= 0 || biz.indexOf(\"subscribe\") >= 0) {\n        kept.push(it);\n      } else {\n        n++;\n      }\n    }\n    if (n > 0) {\n      var m = {};\n      for (var j = 0; j < kept.length; j++) m[String(j)] = kept[j];\n      tb.item = m;\n    }\n  }\n\n  var boxes = [];\n  if (sub.intl_tuijian && sub.intl_tuijian.subSection && sub.intl_tuijian.subSection.searchBox) {\n    boxes.push(sub.intl_tuijian.subSection.searchBox);\n  }\n  for (var k in sub) {\n    if (k === \"tabBar\") continue;\n    var node = sub[k];\n    if (node && typeof node === \"object\" && node.subSection && node.subSection.searchBox) {\n      boxes.push(node.subSection.searchBox);\n    }\n  }\n  for (var q = 0; q < boxes.length; q++) n += clearWords(boxes[q], 0);\n\n  return n;\n}\n\nfunction trimHome(root) {\n  if (!IS_GLOBAL_SITE) return 0;\n  var conts = root && root.data && root.data.containers;\n  if (!conts || typeof conts !== \"object\") return 0;\n  var n = 0;\n  for (var ck in conts) {\n    var c = conts[ck];\n    if (!c || typeof c !== \"object\") continue;\n    for (var bi = 0; bi < 2; bi++) {\n      var b = c[bi === 0 ? \"base\" : \"delta\"];\n      if (!b || typeof b !== \"object\" || !Array.isArray(b.sections)) continue;\n      var secs = b.sections;\n      var next = [];\n      for (var i = 0; i < secs.length; i++) {\n        var sec = secs[i];\n        if (!sec || typeof sec !== \"object\") { next.push(sec); continue; }\n        var bc = String(sec.sectionBizCode || \"\").toLowerCase();\n        var intl = isIntlSection(sec);\n        if (intl && (bc === \"bigsales\" || bc.indexOf(\"bigsales\") === 0)) { n++; continue; }\n        if (intl && (bc === \"newbox\" || bc.indexOf(\"newbox\") === 0)) { n++; continue; }\n        if (intl && (bc.indexOf(\"icon_convert_slide\") === 0 || bc.indexOf(\"icon_slider\") >= 0 || bc.indexOf(\"slider_icons\") >= 0)) { n++; continue; }\n        if (intl && (bc === \"dxsearchbar\" || bc.indexOf(\"searchbar\") >= 0)) n += cleanSearchBar(sec);\n        next.push(sec);\n      }\n      if (next.length !== secs.length) b.sections = next;\n    }\n  }\n  return n;\n}\n\nvar MINE_DROP_PREFIX = [\"promotioncardmodule\", \"appmodule\"];\n\nfunction stripStructure(structure, names) {\n  var set = {};\n  for (var i = 0; i < names.length; i++) set[names[i]] = 1;\n  for (var k in structure) {\n    var v = structure[k];\n    if (!Array.isArray(v)) continue;\n    var next = [];\n    for (var j = 0; j < v.length; j++) {\n      if (typeof v[j] === \"string\" && set[v[j]]) continue;\n      next.push(v[j]);\n    }\n    structure[k] = next;\n  }\n}\n\nfunction trimMine(root) {\n  if (!IS_GLOBAL_SITE) return 0;\n  var d = root && root.data;\n  if (!d || typeof d !== \"object\") return 0;\n  var n = 0;\n  var removed = [];\n  var maps = [];\n  if (d.data && typeof d.data === \"object\") maps.push(d.data);\n  if (d.hierarchyData && typeof d.hierarchyData === \"object\") maps.push(d.hierarchyData);\n  for (var mi = 0; mi < maps.length; mi++) {\n    var mp = maps[mi];\n    for (var k in mp) {\n      var lk = k.toLowerCase();\n      var hit = false;\n      for (var pi = 0; pi < MINE_DROP_PREFIX.length; pi++) {\n        if (lk.indexOf(MINE_DROP_PREFIX[pi]) === 0) { hit = true; break; }\n      }\n      if (!hit) continue;\n      delete mp[k];\n      removed.push(k);\n      n++;\n    }\n  }\n  if (removed.length > 0 && d.hierarchy && d.hierarchy.structure && typeof d.hierarchy.structure === \"object\") {\n    stripStructure(d.hierarchy.structure, removed);\n  }\n  return n;\n}\n\nfunction strToBytes(s) {\n  var a = [];\n  try {\n    var e = unescape(encodeURIComponent(s));\n    for (var i = 0; i < e.length; i++) a.push(e.charCodeAt(i) & 0xff);\n  } catch (err) {\n    for (var j = 0; j < s.length; j++) a.push(s.charCodeAt(j) & 0xff);\n  }\n  return a;\n}\n\nvar url = $request.url;\nvar raw = bodyToString($response.body);\nvar layers = 0;\nvar text = raw;\n\nwhile (layers < 3 && text.charAt(0) !== \"{\") {\n  var next = toStr(b64dec(text));\n  if (!next || next === text) break;\n  text = next;\n  layers++;\n}\n\nvar j = null;\ntry { j = JSON.parse(text); } catch (e) { j = null; }\n\nif (!j || typeof j !== \"object\") {\n  $done({});\n} else {\n  var n = trim(j);\n  var n2 = 0;\n  try { n2 = trimHome(j) + trimMine(j); } catch (e2) {}\n\n  console.log(\"TAOBAO_TRIM removed=\" + n + \"+\" + n2 + \" url=\" + url.slice(0, 60));\n\n  var outStr = JSON.stringify(j);\n  for (var L = 0; L < layers; L++) {\n    outStr = b64enc(strToBytes(outStr));\n  }\n  $done({ body: outStr });\n}\n";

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
