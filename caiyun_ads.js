/*
 * 彩云天气去广告
 * 由 caiyun.dylib 转换：
 *   CYADLaunchViewController.setAdArray: → activity 接口清空
 *   CYAdvertCardView.showFeedView:ad:   → feeds 信息流过滤
 * 兼容 7.62.x Base64 响应
 */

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

const url = $request.url;
const parsed = parseBody($response.body);
let body = parsed.data;
let changed = false;
const mode = parsed.mode === "base64" ? "base64" : "json";

if (url.includes("/activity")) {
  // 启动页/图层推广 → 对应 setAdArray:nil
  body =
    url.includes("type_id=A03")
      ? {
          status: "ok",
          activities: [{ type: "tabbar", name: "aichat", feature: false }],
        }
      : { status: "ok", activities: [] };
  changed = true;
} else if (url.includes("operation/homefeatures")) {
  body = { data: [] };
  changed = true;
} else if (url.includes("notification/message_center")) {
  body = { messages: [] };
  changed = true;
} else if (url.includes("config/cypage") && !url.includes("/conditions/")) {
  body = { popups: [], actions: [] };
  changed = true;
} else if (url.includes("operation/feeds")) {
  // 信息流广告 → 对应 showFeedView:ad:nil
  if (!body) body = { data: [] };
  if (Array.isArray(body.data)) {
    body.data = body.data.filter((item) =>
      String(item.category_times_text || "").includes("人查看")
    );
    changed = true;
  }
} else if (url.includes("operation/banners")) {
  body = {
    data: [
      {
        avatar:
          "https://cdn-w.caiyunapp.com/p/app/operation/prod/banner/668502d5c3a2362582a2a5da/d9f198473e7f387d13ea892719959ddb.jpg",
        url: "https://cdn-w.caiyunapp.com/p/app/operation/prod/article/66850143c3a2362582a2a5d9/index.html",
        title: "暴雨来袭，这些避险「秘籍」你学会了吗？",
        banner_type: "article",
      },
    ],
  };
  changed = true;
} else if (url.includes("operation/features")) {
  if (!body) body = { data: [] };
  if (Array.isArray(body.data)) {
    body.data = body.data.filter((item) =>
      String(item.url || "").includes("cy://")
    );
    changed = true;
  }
} else if (url.includes("/campaigns")) {
  body = {
    campaigns: [
      {
        name: "driveweather",
        title: "驾驶天气新功能",
        url: "cy://page_driving_weather",
        cover:
          "https://cdn-w.caiyunapp.com/p/banner/test/668d442c4fe75aca7251c161.png",
      },
    ],
  };
  changed = true;
} else if (url.includes("/p/v1/entries") || url.includes("/trial_card/") || url.includes("/v2/product")) {
  body = {};
  changed = true;
}

if (!changed) {
  $done({});
} else {
  $done({ body: serialize(body, mode) });
}
