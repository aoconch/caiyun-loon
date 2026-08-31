/*
 * 彩云天气 VIP/SVIP 解锁
 * 仅改写响应体，不修改 JWT（避免 401）
 */

const EXPIRE_TS = 253402271999;
const EXPIRE_STR = "9999-12-31";

function parseBody(raw) {
  if (!raw) return { data: null, mode: "empty" };
  const text = String(raw).trim();
  if (!text) return { data: null, mode: "empty" };
  try {
    return { data: JSON.parse(text), mode: "json" };
  } catch (e) {}
  try {
    return { data: JSON.parse(atob(text)), mode: "base64" };
  } catch (e) {}
  return { data: null, mode: "raw" };
}

function serialize(data, mode) {
  if (mode === "base64") return btoa(JSON.stringify(data));
  return JSON.stringify(data);
}

function patchVipObject(obj) {
  if (!obj || typeof obj !== "object") return false;
  let changed = false;

  const set = (k, v) => {
    if (k in obj && obj[k] !== v) {
      obj[k] = v;
      changed = true;
    }
  };

  set("is_vip", 1);
  set("vip_type", 2);
  set("svip_take_effect", 1);
  set("svip_expired_at", EXPIRE_TS);
  set("vip_expired_at", EXPIRE_TS);
  set("vip_expired_string", EXPIRE_STR);
  set("svip_expired_string", EXPIRE_STR);

  if (obj.vip_info) {
    ["vip", "svip"].forEach((key) => {
      obj.vip_info[key] = {
        expires_time: String(EXPIRE_TS),
        is_auto_renewal: true,
      };
      changed = true;
    });
  }

  if (obj.result && typeof obj.result === "object") {
    changed = patchVipObject(obj.result) || changed;
  }

  if (obj.wt?.vip) {
    obj.wt.vip.expired_at = EXPIRE_TS;
    changed = true;
  }

  return changed;
}

const url = $request.url;
const parsed = parseBody($response.body);

if (!parsed.data) {
  $done({});
}

let changed = false;

if (url.includes("/v2/user") || url.includes("/v1/user") || url.includes("user_detail")) {
  changed = patchVipObject(parsed.data);
}

if (!changed) {
  $done({});
} else {
  const headers = Object.assign({}, $response.headers || {});
  Object.keys(headers).forEach((k) => {
    if (k.toLowerCase() === "x-signature") delete headers[k];
  });
  $done({
    body: serialize(parsed.data, parsed.mode),
    headers,
  });
}
