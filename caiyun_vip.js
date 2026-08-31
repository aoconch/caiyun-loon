/*
 * 彩云天气 VIP/SVIP 解锁
 * 由 caiyun.dylib 本地 Hook 逻辑转换而来
 *
 * 原 Hook 映射:
 *   is_vip            → result.is_vip = 1
 *   vipExpiredString  → 到期日 9999-12-31
 *   svipExpiredString → 到期日 9999-12-31
 *   vip_type          → 2 (SVIP)
 */

const EXPIRE_TS = 253402271999; // 9999-12-31 23:59:59 +08:00
const EXPIRE_STR = "9999-12-31";

const url = $request.url;
let body = {};

try {
  body = JSON.parse($response.body);
} catch (e) {
  $done({});
}

if (url.includes("/v2/user") || url.includes("/v1/user")) {
  if (body.result) {
    body.result.is_vip = 1;
    body.result.vip_type = 2;
    body.result.svip_take_effect = 1;
    body.result.svip_expired_at = EXPIRE_TS;
    body.result.vip_expired_at = EXPIRE_TS;
    body.result.vip_expired_string = EXPIRE_STR;
    body.result.svip_expired_string = EXPIRE_STR;
    if (body.result.wt?.vip) {
      body.result.wt.vip.expired_at = EXPIRE_TS;
    }
  }
} else if (url.includes("user_detail")) {
  if (body.vip_info) {
    ["vip", "svip"].forEach((key) => {
      if (body.vip_info[key]) {
        body.vip_info[key] = {
          expires_time: String(EXPIRE_TS),
          is_auto_renewal: true,
        };
      }
    });
  }
  body.is_vip = 1;
  body.vip_type = 2;
}

$done({ body: JSON.stringify(body) });
