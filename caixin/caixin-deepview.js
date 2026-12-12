// caixin-deepview.js —— Egern 原生版
// 作用：递归遍历 data.configJSON，把所有 props.showPayWall 改成 false。
// 原脚本：scripts/caixin-deepview.js

function clearPayWall(node) {
  if (Array.isArray(node)) {
    for (const child of node) clearPayWall(child);
  } else if (node && typeof node === "object") {
    if (node.props && typeof node.props === "object" && "showPayWall" in node.props) {
      node.props.showPayWall = false;
    }
    for (const child of Object.values(node)) clearPayWall(child);
  }
  return node;
}

export default async function (ctx) {
  let root;
  try {
    root = JSON.parse(await ctx.response.text());
  } catch (e) {
    return;
  }
  const config = root && root.data && root.data.configJSON;
  if (!config) return;
  clearPayWall(config);
  return { status: (ctx.response && ctx.response.status) || 200, body: JSON.stringify(root) };
}
