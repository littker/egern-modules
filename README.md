# Egern 模块

自用的 Egern 去广告 / 解锁模块。声明式优先：能 `response_jq` 不写正则，能 `response_regex` 不写脚本，脚本只留给二进制协议。

## 模块列表

订阅方式：复制 Raw 链接 → Egern → 模块 → 从 URL 安装。

| 模块 | 内容 | 规模 | 来源 |
|---|---|---|---|
| [番茄小说去广告](modules/fanqie-ads.yaml) | 章末贴片、开屏素材、埋点上报；保留阅读/听书/评论/排行榜 | 33 规则 · 13 重写 · 10 MITM | zqzess, 可莉🅥, changzhaoCZ, fmz200 |

Raw 链接：

```text
https://raw.githubusercontent.com/littker/egern-modules/main/modules/fanqie-ads.yaml
```

## 生效方式

- 去广告/解锁类规则普遍**需要清缓存或重装 App** 才生效。
- 番茄小说还有一个更省事的办法（来自 changzhaoCZ）：先关模块 → 打开番茄等首页加载完 → 立刻开模块 → 重启 App。

## 约定

- 每个模块头部写清：解锁了什么、原脚本地址、要 MITM 的域名、合并了哪些源、冲突怎么裁决的。
- `author` 只写原作者，不写搬运者。
- `mitm.hostnames` 只放重写真正会命中的域（MITM 是全局成本）。
- 规则是全局的：Egern 没有按 App 匹配的规则类型，共享基础设施一律进「默认不拦」注释区并写明理由。

## 免责声明

仅供学习与交流，请勿用于商业用途。内容版权归原作者所有，本仓库只做声明式格式转换。
