/*
 * 彩云天气 SVIP 解锁 v3
 *
 * 策略：
 * 1. http-request 双 JWT
 *    - starplucker / biz → 原始 JWT（通过服务端 ES256 验签）
 *    - wrapper / api.caiyunapp → 修改 user_type=2（wrapper 不严格验签）
 * 2. http-response 改写会员字段 + 登录态 token 响应
 */

const EXPIRE_TS = 253402271999;
const EXPIRE_STR = "9999-12-31";
const STORE_KEY = "caiyun_jwt_original";
const JWT_RE = /^eyJ[A-Za-z0-9_-]+\.eyJ[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+$/;

function b64urlDecode(str) {
  let s = str.replace(/-/g, "+").replace(/_/g, "/");
  while (s.length % 4) s += "=";
  return decodeURIComponent(escape(atob(s)));
}

function b64urlEncode(str) {
  return btoa(unescape(encodeURIComponent(str)))
    .replace(/\+/g, "-")
    .replace(/\//g, "_")
    .replace(/=+$/g, "");
}

function patchJwt(token) {
  const parts = token.split(".");
  if (parts.length !== 3) return token;
  try {
    const payload = JSON.parse(b64urlDecode(parts[1]));
    let changed = false;
    if (payload.user_type !== 2) {
      payload.user_type = 2;
      changed = true;
    }
    if ("vip_type" in payload && payload.vip_type !== 2) {
      payload.vip_type = 2;
      changed = true;
    }
    if ("is_vip" in payload && !payload.is_vip) {
      payload.is_vip = 1;
      changed = true;
    }
    if (!changed) return token;
    parts[1] = b64urlEncode(JSON.stringify(payload));
    return parts.join(".");
  } catch (e) {
    return token;
  }
}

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
  return { data: null, mode: "raw", raw: text };
}

function serialize(data, mode) {
  if (mode === "base64") return btoa(JSON.stringify(data));
  return JSON.stringify(data);
}

function getAuthEntry(headers) {
  const h = headers || {};
  for (const key of Object.keys(h)) {
    if (key.toLowerCase() === "authorization") return { key, value: h[key] };
  }
  return null;
}

function stripSignature(headers) {
  const out = Object.assign({}, headers || {});
  Object.keys(out).forEach((k) => {
    if (k.toLowerCase() === "x-signature") delete out[k];
  });
  return out;
}

function patchMembershipDeep(obj, depth) {
  if (!obj || typeof obj !== "object" || depth > 14) return false;
  let changed = false;

  const set = (k, v) => {
    if (k in obj && obj[k] !== v) {
      obj[k] = v;
      changed = true;
    }
  };

  set("is_vip", 1);
  set("is_svip", 1);
  set("is_member", true);
  set("is_subscribed", true);
  set("vip_type", 2);
  set("user_type", 2);
  set("svip_type", 2);
  set("member_type", "svip");
  set("subscription_status", "active");
  set("svip_take_effect", 1);
  set("vip_take_effect", 1);
  set("svip_expired_at", EXPIRE_TS);
  set("vip_expired_at", EXPIRE_TS);
  set("vip_expired_string", EXPIRE_STR);
  set("svip_expired_string", EXPIRE_STR);

  if (obj.vip_info) {
    ["vip", "svip"].forEach((key) => {
      obj.vip_info[key] = {
        expires_time: String(EXPIRE_TS),
        is_auto_renewal: true,
        active: true,
      };
      changed = true;
    });
  }

  if (obj.membership) {
    obj.membership = Object.assign(obj.membership, {
      level: "svip",
      type: "svip",
      active: true,
      expires_at: EXPIRE_TS,
    });
    changed = true;
  }

  if (obj.result && typeof obj.result === "object") {
    changed = patchMembershipDeep(obj.result, depth + 1) || changed;
  }

  if (obj.wt && obj.wt.vip) {
    obj.wt.vip.expired_at = EXPIRE_TS;
    changed = true;
  }

  if (Array.isArray(obj)) {
    obj.forEach((item) => {
      changed = patchMembershipDeep(item, depth + 1) || changed;
    });
    return changed;
  }

  for (const key of Object.keys(obj)) {
    const val = obj[key];
    if (val && typeof val === "object") {
      changed = patchMembershipDeep(val, depth + 1) || changed;
    } else if (typeof val === "string" && JWT_RE.test(val)) {
      const patched = patchJwt(val);
      if (patched !== val) {
        obj[key] = patched;
        changed = true;
      }
    }
  }

  return changed;
}

function isRequestPhase() {
  return typeof $response === "undefined" || !$response;
}

// ── http-request：按域名分流 JWT ──
if (isRequestPhase()) {
  const url = $request.url;
  const auth = getAuthEntry($request.headers);
  if (!auth || !auth.value.startsWith("Bearer ")) {
    $done({});
  } else {
    const token = auth.value.slice(7);
    let original = $persistentStore.read(STORE_KEY);
    if (!original) {
      $persistentStore.write(token, STORE_KEY);
      original = token;
    }

    const headers = Object.assign({}, $request.headers);
    let useToken = token;

    if (url.includes("starplucker.cyapi.cn") || url.includes("biz.cyapi.cn")) {
      // 严格验签域名：强制还原原始 JWT，避免 App 缓存了被篡改的 token
      useToken = original;
    } else if (
      url.includes("wrapper.cyapi.cn") ||
      url.includes("api.caiyunapp.com")
    ) {
      // 宽松验签域名：注入 user_type=2
      useToken = patchJwt(original);
    }

    if (useToken !== token) {
      headers[auth.key] = "Bearer " + useToken;
      $done({ headers });
    } else {
      $done({});
    }
  }
} else {
  // ── http-response：改写会员响应 ──
  const url = $request.url;
  const parsed = parseBody($response.body);
  let changed = false;
  let newBody = $response.body;

  const shouldPatch =
    /user|vip|svip|member|subscri|entitle|rights|auth|token|session|login|product|trial/i.test(
      url
    );

  if (parsed.data && shouldPatch) {
    changed = patchMembershipDeep(parsed.data, 0);
    if (changed) newBody = serialize(parsed.data, parsed.mode);
  }

  if (!changed && parsed.data) {
    if (
      url.includes("/v2/user") ||
      url.includes("/v1/user") ||
      url.includes("user_detail") ||
      url.includes("membership")
    ) {
      changed = patchMembershipDeep(parsed.data, 0);
      if (changed) newBody = serialize(parsed.data, parsed.mode);
    }
  }

  if (!changed) {
    $done({});
  } else {
    $done({
      body: newBody,
      headers: stripSignature($response.headers),
    });
  }
}
