# 彩云天气 Loon VIP 插件

解锁彩云天气 VIP/SVIP 会员。

## 安装

Loon → 配置 → 插件 → 从 URL 添加：

```
https://raw.githubusercontent.com/aoconch/caiyun-loon/main/caiyun_vip.plugin
```

## 使用

1. 开启 MITM，信任 CA 证书
2. 启用本插件
3. **退出彩云天气 → 重新登录**（触发 token 刷新）
4. 若仍无效，尝试完全关闭 App 后重开

## v2 更新（适配 7.62.x）

- 扩展 MITM：`biz` / `starplucker` / `wrapper`.cyapi.cn
- 支持 Base64 编码响应体自动解码/回写
- 尝试修补 JWT 中 `user_type` 字段（请求 + 响应双向）
- 移除被篡改响应的 `x-signature` 头

## 说明

7.62.x 使用 JWT + 响应签名校验，**不保证 100% 生效**。若无效建议降级至 ≤ 7.20.2。
