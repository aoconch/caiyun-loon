# 彩云天气 Loon 净化插件

去广告 + SVIP 解锁。

## 安装

```
https://raw.githubusercontent.com/aoconch/caiyun-loon/main/caiyun_vip.plugin
```

## v3 SVIP 策略（`caiyun_svip.js`）

无法伪造 ES256 签名，采用**双 JWT 分流**：

| 域名 | JWT 处理 | 原因 |
|------|---------|------|
| `starplucker.cyapi.cn` | 保持原始 token | 服务端严格验签，篡改会 401 |
| `biz.cyapi.cn` | 保持原始 token | 同上 |
| `wrapper.cyapi.cn` | `user_type` → 2 | 不严格验签，可解锁部分功能 |
| `api.caiyunapp.com` | `user_type` → 2 | 同上 |

同时改写响应体中的会员字段（`user_detail`、`membership/*` 等）。

原始 JWT 缓存在 Loon `$persistentStore`，首次请求自动保存。

## 使用

1. 开启 MITM，信任证书
2. 更新插件后**完全退出并重启**彩云天气
3. 若无效：退出登录 → 重新登录 → 再试

## 文件

| 文件 | 作用 |
|------|------|
| `caiyun_svip.js` | SVIP 双 JWT + 响应改写 |
| `caiyun_ads.js` | 去广告 |
| `caiyun_vip.js` | 旧版（已被 svip 替代） |

## 限制

- `starplucker` 上的服务端权限校验**无法绕过**
- 7.62.x 部分 SVIP 功能可能仍不可用
- 完整解锁建议：IPA 注入 `caiyun.dylib` 或降级 ≤ 7.20.2
