// caixin-vip.js —— Egern 原生版（原脚本 281 字节，逻辑等价）
// 作用：把文章权限校验响应里的 power 置 1、errorCode 置 0、清掉提示语。
// 原脚本：scripts/caixin-vip.js

export default async function (ctx) {
  let o;
  try {
    o = JSON.parse(await ctx.response.text());
  } catch (e) {
    return; // 非 JSON：原样放行
  }
  if (o && o.data && o.data.info) {
    o.data.info.power = 1;
    o.data.info.errorCode = 0;
    o.data.info.tipsMsg = "";
  }
  return { body: JSON.stringify(o) };
}
