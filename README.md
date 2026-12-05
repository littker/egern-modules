# egern-modules

自用 Egern 模块合集。每个模块一个子目录，yaml 里引用的脚本就是同目录的 js。

## GLaDOS 签到

用你本人登录后的会话调用 GLaDOS 官方 API 签到。人机验证（Cloudflare Turnstile）
只挂在浏览器页面上，/api/user/* 接口不经过它，所以模块不碰验证码、不解题。

| 文件 | 说明 |
|---|---|
| glados/glados-checkin.yaml | 签到模块，schedule 每天 08:05 |
| glados/glados-checkin.js | 签到脚本 |
| glados/glados-capture.yaml | 可选：自动保存 Cookie + UA，需要 MITM |
| glados/glados-capture.js | 抓取脚本 |

### 安装

```
egern:/modules/new?name=glados-checkin&url=https%3A%2F%2Fraw.githubusercontent.com%2Flittker%2Fegern-modules%2Fmain%2Fglados%2Fglados-checkin.yaml
egern:/modules/new?name=glados-capture&url=https%3A%2F%2Fraw.githubusercontent.com%2Flittker%2Fegern-modules%2Fmain%2Fglados%2Fglados-capture.yaml
```

### 配置

签到模块的 env 里有三个字段：`GLADOS_COOKIE`、`GLADOS_USER_AGENT`、`GLADOS_DOMAIN`。

- 手动：浏览器 F12 → Network → 任意一次 `/api/user/status` 请求，复制完整 Cookie 请求头，
  User-Agent 用同一浏览器的值。两者必须来自同一次登录，否则服务端回
  `Automated check-in detected`。
- 自动：启用抓取模块（装 MITM 证书），Safari 打开官网登录一次，Cookie 与 UA 自动存进 storage。

### 判定逻辑

签到接口的措辞不可靠（2026-12 起是 `Today observation logged`），脚本一律以
 `/api/user/points` 里当天有没有 `business=system:checkin` 的正流水为准。
