# 彩云天气 Loon VIP 插件

解锁彩云天气 VIP/SVIP 会员（由 `caiyun.dylib` 转换）。

## 安装

在 Loon 中：**配置 → 插件 → 从 URL 添加**，粘贴：

```
https://raw.githubusercontent.com/aoconch/caiyun-loon/main/caiyun_vip.plugin
```

添加后开启 **MITM** 并信任 CA 证书，重启彩云天气 App（需登录）。

## 说明

- 拦截 `biz.cyapi.cn` 用户接口，改写 VIP 状态
- 新版 App（> 7.20.2）可能有额外校验，建议配合旧版使用
- 仅解锁会员，不含去广告功能
