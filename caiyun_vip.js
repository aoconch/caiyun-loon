/*
 * 彩云天气 VIP/SVIP 解锁 v2
 * 适配 7.62.x：Base64 响应 + JWT user_type 修补
 */

const EXPIRE_TS = 253402271999; // 9999-12-31 23:59:59 +08:00
const EXPIRE_STR = "9999-12-31";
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
    if ("user_type" in payload && payload.user_type !== 2) {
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
    const decoded = atob(text);
    return { data: JSON.parse(decoded), mode: "base64" };
  } catch (e) {}

  return { data: null, mode: "raw", raw: text };
}

function serializeBody(data, mode) {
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
  set("user_type", 2);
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

  if (Array.isArray(obj)) {
    obj.forEach((item) => {
      changed = patchVipObject(item) || changed;
    });
    return changed;
  }

  for (const key of Object.keys(obj)) {
    const val = obj[key];
    if (val && typeof val === "object") {
      changed = patchVipObject(val) || changed;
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

function stripSignature(headers) {
  const out = Object.assign({}, headers || {});
  Object.keys(out).forEach((k) => {
    if (k.toLowerCase() === "x-signature") delete out[k];
  });
  return out;
}

function patchAuthHeader(headers) {
  const out = Object.assign({}, headers || {});
  let changed = false;
  for (const key of Object.keys(out)) {
    if (key.toLowerCase() !== "authorization") continue;
    const val = out[key];
    if (!val || !val.startsWith("Bearer ")) continue;
    const patched = patchJwt(val.slice(7));
    if (patched !== val.slice(7)) {
      out[key] = "Bearer " + patched;
      changed = true;
    }
  }
  return { headers: out, changed };
}

// http-request：修补请求 JWT 中的 user_type（影响客户端本地解析）
if (typeof $response === "undefined" || !$response) {
  const reqPatch = patchAuthHeader($request.headers);
  if (reqPatch.changed) {
    $done({ headers: reqPatch.headers });
  } else {
    $done({});
  }
} else {
  // http-response：修补响应体
  const url = $request.url;
  const parsed = parseBody($response.body);
  let changed = false;
  let newBody = $response.body;

  if (parsed.data) {
    changed = patchVipObject(parsed.data);
    if (changed) newBody = serializeBody(parsed.data, parsed.mode);
  } else if (parsed.raw && JWT_RE.test(parsed.raw)) {
    const patched = patchJwt(parsed.raw);
    if (patched !== parsed.raw) {
      newBody = patched;
      changed = true;
    }
  }

  // 旧版接口专用逻辑
  if (!changed && parsed.data) {
    if (url.includes("/v2/user") || url.includes("/v1/user")) {
      changed = patchVipObject(parsed.data);
      if (changed) newBody = serializeBody(parsed.data, parsed.mode);
    } else if (url.includes("user_detail")) {
      changed = patchVipObject(parsed.data);
      if (changed) newBody = serializeBody(parsed.data, parsed.mode);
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
