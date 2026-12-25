# egern-modules

自用 Egern 模块合集。每个模块一个子目录，yaml 里引用的脚本就是同目录的 js。

| 模块 | 目录 | 内容 |
|---|---|---|
| [GLaDOS 签到](glados/) | `glados/` | 用本人会话调官方 API 签到，不碰验证码 |
| [番茄小说去广告](modules/fanqie-ads.yaml) | `modules/` | 章末贴片、开屏素材、埋点上报（4 源合并） |
| [淘宝去广告（杏九版）](taobao/taobao-xingjiu.yaml) | `taobao/` | 开屏/弹窗/金刚区/信息流/角标/购物车瀑布流/搜索热词/商详浮条/菜鸟引流，19 个开关 |
| [淘宝自制净化](taobao/taobao-clean.yaml) | `taobao/` | 阿里妈妈广告、PopLayer 弹窗、直播流/弹幕、埋点 |
| [财新文章解锁](caixin/caixin-unlock.yaml) | `caixin/` | 文章正文、收听、deepview 付费墙、首页广告位 |
| [中国移动签到](cmcc/cmcc.yaml) | `cmcc/` | 抓 Cookie、每日 08:20 自动签到；小组件手动触发 |
| [节点筛选](filters/node-filters.yaml) | `filters/` | 21 国 × 6 档倍率的 `filter` 正则 |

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

## 淘宝净化

Loon 插件「淘宝自制净化插件」逐条等价转换。**31 条规则 / 3 条重写 / 3 个 MITM 域**，
与原插件做集合比对结果是 `SET-EQUAL`，三条 rewrite 用真实形态 URL 跑过正反例。

```
egern:/modules/new?name=taobao-clean&url=https%3A%2F%2Fraw.githubusercontent.com%2Flittker%2Fegern-modules%2Fmain%2Ftaobao%2Ftaobao-clean.yaml
```

### 五个已知风险点

这些域名原插件就拦，我没改语义，但拦掉可能影响功能：

| 域名 | 可能影响 |
|---|---|
| `impaas.alicdn.com` | 阿里 IM 通道 → 消息 / 客服会话 |
| `ald-lamp.alicdn.com` | Lamp 小程序框架 → App 内小程序 |
| `sjarvis.taobao.com` | 客户端采集 → 部分页面拿不到算法数据 |
| `moq-proxy-live.qianwen.com` | 直播 MOQ 代理（qianwen 域名被复用） |
| `app-monitor.ele.me` | 饿了么埋点 → 淘宝内嵌饿了么入口 |

踩到问题就把对应那两条 `domain` 注释掉。

## 财新文章解锁

由 Surge 模块移植。**2 规则 / 6 条 map_local / 5 条 scriptings / 7 个 MITM 域**。

```
egern:/modules/new?name=caixin-unlock&url=https%3A%2F%2Fraw.githubusercontent.com%2Flittker%2Fegern-modules%2Fmain%2Fcaixin%2Fcaixin-unlock.yaml
```

### 两个脚本有外部依赖

`caixin-article.js` 与 `caixin-audio.js` 运行时仍会请求 `caixin-surge.pages.dev` 的 `/api` 与 `/audio`。
**服务端代码不在本仓库**，原站下线时「正文解锁 / 收听解锁」会失效；规则、map_local 去广告、
`caixin-vip.js` 不受影响。

### 四个脚本的移植方式

| 脚本 | 方式 |
|---|---|
| `caixin-vip.js` | 原生重写（改 `power`/`errorCode`/`tipsMsg`） |
| `caixin-deepview.js` | 原生重写（递归把 `props.showPayWall` 置 false） |
| `caixin-article.js` | 外壳适配：原脚本逐字节内嵌，4 处构建期替换去 `globalThis` 依赖 |
| `caixin-audio.js` | 同上 |

外壳不读写 `globalThis`：把 `$request`/`$response`/`$done`/`$httpClient`/`$argument`/
`$script`/`$environment` 全部作为 `new Function` 的具名参数注入。实测跑完后
`Object.keys(globalThis)` 无新增。

## 节点筛选

21 个国家 × 6 档倍率的 `filter` 正则，另含「日常 / AI」两个常用桶，共 50 个策略组。

```yaml
- select:
    name: 日常
    urls: [你的订阅]
    filter: '(?i)^(?=.*(?:free|免费|免費|0\.5|(?<![\d.])2(?:\.0)?(?!\.?\d))).*$'
- select:
    name: AI
    urls: [你的订阅]
    filter: '(?i)^(?=.*(?:3\.5|3\.8|(?<![\d.])3(?:\.0)?(?!\.?\d))).*$'
```

装之前把 `urls` 里的 `https://example.com/sub` 换成你自己的订阅地址；策略组名必须全局唯一。

## 通用约定

- 每条规则上方注明拦的是什么；模块头部写清来源与裁决。
- `author` 只写原作者，原作者未署名的如实标注，不把搬运者写上去。
- `mitm.hostnames` 只放本模块真正会命中的域。domain 级 REJECT 在 TLS 前生效，**不进 mitm**。
- 去广告/解锁类规则普遍需要**清 App 缓存或重装**才生效。
- 规则是全局的：Egern 没有按 App 匹配的规则类型，共享基础设施标注风险而不是默默拦掉。

## 校验

每个模块都做过等价性验证：

- **淘宝**：与原 Loon 插件比对 31 规则 / 3 重写 / 3 MITM → `SET-EQUAL`；rewrite 正则跑正反例 → 全通过
- **财新**：Surge 版与 Egern 版逐字节比对，只有 `script-path` 不同；四个脚本在 Node 里 mock `ctx` 实跑 → 全通过
- **节点筛选**：16 个样本节点名断言国家/倍率归属 → 0 失败
- 提交前跑 `verify.py`：元数据、`match` 锚定、reject token、jq 语法、mitm 非空

## 免责声明

仅供学习与交流，请勿用于商业用途。模块内容版权归原作者所有，本仓库只做格式转换。

## 淘宝：两个模块的取舍

`taobao/` 下有两套，**来源不同、覆盖不同，不要同时装**（埋点域会重复拦截，虽然不冲突但没必要）：

| | [taobao-xingjiu.yaml](taobao/taobao-xingjiu.yaml) | [taobao-clean.yaml](taobao/taobao-clean.yaml) |
|---|---|---|
| 来源 | Loon 插件 `Taobao-AD.lpx`（作者 杏九） | Loon 插件「淘宝自制净化插件」（原作者未署名） |
| 规模 | 28 规则 · 16 重写 · 14 头重写 · 8 脚本 · 6 MITM | 31 规则 · 3 重写 · 3 MITM |
| 手段 | 域名 + **逻辑规则** + 网关接口 reject-dict + **脚本修剪 UI 结构** | 纯域名/URL 拦截 |
| 能力 | 开屏、弹窗、金刚区图标栏、顶栏频道、底栏角标、购物车瀑布流、搜索热搜、商详浮条、菜鸟引流、订单页推荐流 | 阿里妈妈广告、PopLayer 弹窗、直播流、埋点 |
| 可配置 | 19 个开关（Egern 会生成开关 UI） | 无 |
| 依赖 | 3 个远程脚本 + ASN 数据库 | 无 |

**要"精修 UI"选 xingjiu 版；只想安静去广告、不想引入脚本选 clean 版。**

### xingjiu 版的三条高影响规则

| 规则 | 影响 |
|---|---|
| `AND((IP-ASN,37963),(PROTOCOL,UDP),(DEST-PORT,443)) → REJECT` | 掐掉整个阿里 ASN 的 UDP/443，等价于对阿里系全线禁 QUIC。钉钉/支付宝/高德异常时先注释这条 |
| `AND((IP-ASN,37963),(DEST-PORT,443),(NOT,((PROTOCOL,HTTPS)))) → REJECT` | 掐阿里 ASN 的 443 非 HTTPS 私有连接 |
| `asn` / `dest_port` 规则 | 依赖 ASN 数据库，首次命中会有轻微延迟 |

### xingjiu 版的脚本处理

三个脚本（`Taobao.js` 1369 行 / `TaobaoBadge.js` 95 行 / `TaobaoGlobal.js` 295 行）都是**可读源码，非混淆**。
但 1369 行手写重写风险大于收益，所以用「外壳 + 原逻辑零改动」：把 `ctx` 翻译成
`$request`/`$response`/`$done`/`$argument`，原始代码用 `new Function` 作为函数体执行，
**不经字符串改写、不读写 `globalThis`**。

19 个开关通过 `ctx.env` 以对象形式传入 —— 脚本本身支持对象/数组/字符串三种 `$argument` 形态，
对象形态按名字匹配，不依赖参数顺序。

