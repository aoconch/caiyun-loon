# 彩云天气 Loon 净化插件

去广告 + VIP 解锁，由 `caiyun.dylib` 转换。

## 安装

```
https://raw.githubusercontent.com/aoconch/caiyun-loon/main/caiyun_vip.plugin
```

## 功能

### 去广告（`caiyun_ads.js`）

| dylib Hook | 网络层对应 |
|---|---|
| `CYADLaunchViewController.setAdArray:` | `wrapper/api activity` 清空推广 |
| `CYAdvertCardView.showFeedView:ad:` | `operation/feeds` 过滤信息流广告 |

额外屏蔽：
- 启动推广、弹窗、消息中心营销
- 发现页 banners/features/campaigns
- `ad.cyapi.cn` / `abyss.cyapi.cn` / 友盟上报域名 REJECT

### VIP 解锁（`caiyun_vip.js`）

拦截 `biz.cyapi.cn` 用户接口改写会员状态（仅对旧版或本地校验有效）。

**不修改 JWT 请求头**，避免 7.62.x 出现 401。

## 使用

1. 开启 MITM，信任 CA 证书
2. 添加插件并启用
3. 重启彩云天气

## 说明

- 7.62.x 服务端 JWT 验签，VIP 解锁可能无效，**去广告通常有效**
- VIP 建议降级 ≤ 7.20.2 或使用 IPA 注入方案
