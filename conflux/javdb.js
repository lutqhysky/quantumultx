// Conflux 扩展包：JavDB 查片 + MissAV / Jable / 123AV / AVgle 播放
// 数据来源：JavDB（元数据：封面、评分、女优、标签、日期）
// 播放来源：JavDB 本身没有正片，点播放时按顺序试 MissAV、Jable、123AV、AVgle，
//          哪个能挖到真正的 m3u8 地址就返回哪条线路，全部在 Conflux 里播，不跳网页。
// v1.2.0（2026-12-11）：首页小组件加全屏列表入口。
//   Dashboard 只展示模板能容纳的前几条（poster-grid 手机两行 6 张），
//   热榜数据本身有 60 条；看全部走 widget 标题箭头打开全屏 list——
//   widget 声明 headerIntent: "list" + ref，包里加 type: "list" 扩展
//   （style: "grid" 海报墙，search 指向同包搜索）。list 顶部三段
//   日榜/周榜/月榜，默认段跟小组件实例的 period 参数走，分类仍用
//   实例的 category 参数。JavDB 热榜实测无分页，一页 60 条全返回。
// v1.1.1（2026-12-10）：播放走 HLS 中转。
//   热榜/搜索/详情通了，但点播放一直卡“解析媒体...”：m3u8 本身没问题，
//   VPS 出口能拿到 Jable 真 playlist（57KB，AES-128 分片），但 iPhone 上
//   Surge 走 VPS 出口时同一地址每次只回约 6KB（Cloudflare 403 错误页量级）。
//   所以中转 /api/play 先从 VPS 出口预检每条线路，能拿到真 playlist 的才保留，
//   url 改写成 https://conflux-javdb.lutqhysky.kdns.fr/api/hls/playlist.m3u8?...，
//   playlist 里的分片/key 再重写成 /api/hls-media/...，播放器全程走中转拿数据。
//   MissAV 的 surrit m3u8 在机房 IP 上直接 403，预检通不过，直接丢掉。
//   扩展侧：中转返回的线路已经是中转地址，fetchProxyJson 原样透传，不再改写；
//   直连兜底的线路保持原样不动。
// v1.1.0（2026-12-10）：改走 VPS 中转代理。
//   直接抓 JavDB 在真机上被 Cloudflare 全拦（三个域名普通请求一律 403，
//   v1.0.2 占位信号已证实），所以 VPS 上起了中转服务 conflux-javdb-proxy：
//   用真浏览器抓页面、解析成干净 JSON，Conflux 只跟中转说话。
//   中转地址 https://conflux-javdb.lutqhysky.kdns.fr（NPM 71，通配符证书 npm-10）。
//   扩展先走中转（超时 60 秒，真浏览器首调慢），中转失败再直连一次兜底。
//   注意：中转域名要在 Cloudflare 加 A 记录指向 113.20.1.118 才能在公网用，
//   写本版时该记录还没有（1.1.1.1 查是 NXDOMAIN），加完记录即通。
//   新查到的：三个域名（javdb.com / 581 / 582）用普通 HTTP 请求全是 Cloudflare 403，
//   Cookie 有没有都一样；自家 RSSHub 的 JavDB 路由也 503。所以换镜像这条路走不通，
//   Conflux 的普通请求过不了 Cloudflare 的浏览器验证是最大嫌疑。
//   另外一个嫌疑是缓存：widget 缓存 3600 秒，第一次失败的空结果可能被缓存 1 小时，
//   重装后马上重加小组件仍命中旧缓存。本版：缓存改 300 秒；load 失败时不再抛空，
//   而是返回占位那一条 SSIS-703——如果小组件只显示 SSIS-703，就证明是取数据被拦；
//   如果显示真榜单，就是好了；如果还是 No items，就是缓存或加载根本没跑起来。
// v1.0.1（2026-12-10）：热榜在真机上显示 No items 的修复尝试。
//   实测：榜单页本身结构没问题（抓到的真实榜单页有 60 条，本地解析能出 60 条），
//   但机房 IP 用普通 HTTP 请求 JavDB 会被 Cloudflare 直接 403（25 字节），
//   Conflux 的 ctx.http 是普通 HTTP 请求、过不了浏览器验证，所以 load 抛错就变 No items。
//   本版改动：① 请求加 Cookie: over18=1；② 把 javdb581.com / javdb582.com
//   也加进白名单，依次试三个域名，哪个返回带 movie-list 的真页面就用哪个；
//   ③ 各处加 console.log（URL、状态码、HTML 长度、出几条），在 Conflux 调试页能看到。
// v1.0.0 实测依据（2026-12-10，测试番号 SSIS-703）：
//  - JavDB 搜索页 https://javdb.com/search?q=SSIS-703&f=all 可直接打开，
//    结构为 div.movie-list > div.item，a.box href=/v/rmX0Pv，
//    封面 https://c0.jdbstatic.com/covers/rm/rmX0Pv.jpg，评分 4.46（1613 人），日期 2023-05-10。
//  - MissAV 详情页 https://missav.ws/en/ssis-703 原始 HTML 里含混淆的 m3u8 串，
//    解出 UUID 后拼成 https://surrit.com/<uuid>/playlist.m3u8，播放须带 Referer: https://missav.ws/。
//    注意：surrit.com 的 m3u8 在机房 IP 上 curl 会被 Cloudflare 挡（403），
//    在真机 / 真浏览器上能拿到页面，Conflux 里能不能播以 iPhone 实测为准。
//  - Jable 详情页 https://jable.tv/videos/ssis-703/ 在本地 Chrome 能打开，
//    在 VPS 机房 IP 上被 Cloudflare 挡（Just a moment），hlsUrl 未在机房侧实测到，
//    只按多家开源实现一致的 var hlsUrl = '...m3u8' 写法提取，拿不到就跳过这条线。
//  - 123AV / AVgle 未在真机侧实测到 SSIS-703 的可播地址，只按公开写法提取，拿不到就跳过。
// ref 约定：{ source: "custom", id: "<javdb不透明ID>|<番号>", mediaType: "movie" }
//   例如 "rmX0Pv|SSIS-703"。详情用 | 前面的 ID 拼 /v/，播放用 | 后面的番号拼各播放站。
//   这样同一番号有蓝光版、普通版多个 JavDB 条目时也不会撞在一起。

definePackage({
  id: "conflux.javdb",
  title: "JavDB",
  description: "JavDB 查片：热榜、搜番号、评分磁力；点播放走 Jable 线看全片。",
  version: "1.2.1",
  icon: "https://conflux-javdb.lutqhysky.kdns.fr/icons/javdb.png",
  engine: 1,
  permissions: {
    network: [
      "https://conflux-javdb.lutqhysky.kdns.fr",
      "https://javdb.com",
      "https://javdb581.com",
      "https://javdb582.com",
      "https://missav.ws",
      "https://jable.tv",
      "https://123av.com",
      "https://api.avgle.com",
      "https://avgle.com"
    ]
  },
  requestRules: [
    { host: "*.jdbstatic.com", headers: { Referer: "https://javdb.com/" } }
  ],
  settings: [],
  extensions: [
    {
      type: "widget",
      id: "rankings",
      title: "JavDB 热榜",
      template: "poster-grid",
      // 标题箭头打开全屏列表：App 拿这个 ref 在同源包里找 accepts 匹配
      // 且有 style 的 list 扩展（就是下面 id "main" 那个）。
      headerIntent: "list",
      ref: { source: "custom", id: "javdb-list", mediaType: "movie" },
      params: [
        { name: "javdbHost", title: "JavDB 域名", type: "text", default: "javdb.com", description: "主站打不开时可改成镜像，如 javdb36.com" },
        { name: "period", title: "榜单周期", type: "select", default: "daily", options: [{ value: "daily", title: "日榜" }, { value: "weekly", title: "周榜" }, { value: "monthly", title: "月榜" }] },
        { name: "category", title: "分类", type: "select", default: "censored", options: [{ value: "censored", title: "有码" }, { value: "uncensored", title: "无码" }, { value: "western", title: "欧美" }] }
      ],
      cache: { ttlSeconds: 300 },
      placeholderData: {
        items: [
          {
            ref: { source: "custom", id: "rmX0Pv|SSIS-703", mediaType: "movie" },
            title: "SSIS-703 激揉み！激突き！激いじり！Jcupブルンブルン揺れまくり神乳大痙攣3本番 凪ひかる",
            subtitle: "2023-05-10",
            rating: 4.46,
            releaseDate: "2023-05-10",
            genre: "單體作品",
            images: { poster: "https://c0.jdbstatic.com/covers/rm/rmX0Pv.jpg" }
          }
        ]
      },
      load: async function (ctx, input) {
        // 第一页已返回全部 60 条；带 page 再调是“展开全部”式的重复调用，
        // 回空避免重复条目（看全部走标题箭头的全屏 list）。
        if (input.page) {
          return { items: [] };
        }
        var period = (input.params && input.params.period) || "daily";
        var category = (input.params && input.params.category) || "censored";
        var items = await fetchRankingsItems(ctx, input, period, category);
        if (items.length) {
          return { items: items };
        }
        console.log("JavDB widget: 0 items, return placeholder as signal");
        return { items: placeholderItems() };
      }
    },
    {
      type: "list",
      id: "main",
      title: "JavDB 热榜",
      style: "grid",
      accepts: { sources: ["custom"], mediaTypes: ["movie"] },
      search: { id: "main" },
      cache: { ttlSeconds: 300 },
      tabs: async function (ctx, input) {
        var period = (input.params && input.params.period) || "daily";
        if (period !== "daily" && period !== "weekly" && period !== "monthly") {
          period = "daily";
        }
        return {
          tabs: [
            { id: "daily", title: "日榜" },
            { id: "weekly", title: "周榜" },
            { id: "monthly", title: "月榜" }
          ],
          default: period
        };
      },
      load: async function (ctx, input) {
        // 热榜无分页，一页 60 条全返回，不给 next；第二页调用回空防重复。
        if (input.page) {
          return { items: [] };
        }
        var period = input.tab || (input.params && input.params.period) || "daily";
        var category = (input.params && input.params.category) || "censored";
        var items = await fetchRankingsItems(ctx, input, period, category);
        console.log("JavDB list: period=" + period + " category=" + category + " items=" + items.length);
        return { items: items };
      }
    },
    {
      type: "search",
      id: "main",
      title: "JavDB 搜索",
      params: [
        { name: "javdbHost", title: "JavDB 域名", type: "text", default: "javdb.com", description: "主站打不开时可改成镜像，如 javdb36.com" }
      ],
      cache: { ttlSeconds: 3600 },
      search: async function (ctx, input) {
        var query = (input.query || "").trim();
        if (!query) {
          return { items: [] };
        }
        var host = javdbHost(input);
        var q = encodeURIComponent(query);
        try {
          var data = await fetchProxyJson(ctx, "/api/search?q=" + q);
          if (data && data.items && data.items.length) {
            console.log("JavDB search: proxy items=" + data.items.length);
            return { items: data.items };
          }
          console.log("JavDB search: proxy 0 items, fallback direct");
        } catch (e) {
          console.log("JavDB search: proxy failed: " + (e && e.message) + ", fallback direct");
        }
        var path = "/search?q=" + q + "&f=all";
        var got = await fetchJavdbHtml(ctx, path, input, "movie-list");
        console.log("JavDB search: host=" + got.host + " htmlLen=" + got.html.length);
        var items = parseJavdbList(ctx, got.html, got.host);
        console.log("JavDB search: items=" + items.length);
        return { items: items };
      }
    },
    {
      type: "detail",
      id: "main",
      title: "JavDB 详情",
      accepts: { sources: ["custom"], mediaTypes: ["movie"] },
      cache: { ttlSeconds: 60 },
      load: async function (ctx, input) {
        var parts = splitRef(input.ref);
        if (!parts.opaque) {
          return null;
        }
        var path = "/api/detail?id=" + encodeURIComponent(parts.opaque) + "&code=" + encodeURIComponent(parts.code || "");
        try {
          var data = await fetchProxyJson(ctx, path);
          if (data && data.title) {
            console.log("JavDB detail: proxy ok");
            return data;
          }
          console.log("JavDB detail: proxy no title, fallback direct");
        } catch (e) {
          console.log("JavDB detail: proxy failed: " + (e && e.message) + ", fallback direct");
        }
        var dPath = "/v/" + encodeURIComponent(parts.opaque) + "?locale=zh";
        var got = await fetchJavdbHtml(ctx, dPath, input, "movie-panel-info");
        console.log("JavDB detail: host=" + got.host + " htmlLen=" + got.html.length);
        return parseJavdbDetail(ctx, got.html, got.host, parts);
      }
    },
    {
      type: "playback",
      id: "main",
      title: "JavDB 播放",
      accepts: { sources: ["custom"], mediaTypes: ["movie"] },
      cache: { ttlSeconds: 0 },
      sources: async function (ctx, input) {
        var parts = splitRef(input.ref);
        var code = parts.code;
        if (!code) {
          return [];
        }
        var lines = [];
        // 先走中转：中转用真浏览器抓播放站，Conflux 直接抓会被 Cloudflare 拦。
        // v1.1.1：中转返回的线路已经是 HLS 中转地址（/api/hls/playlist.m3u8?...），
        // 这里原样透传，不要再改写；headers 已由中转服务端自己加。
        try {
          var data = await fetchProxyJson(ctx, "/api/play?code=" + encodeURIComponent(code));
          if (data && data.lines && data.lines.length) {
            console.log("JavDB playback: proxy lines=" + data.lines.length);
            return data.lines;
          }
          console.log("JavDB playback: proxy 0 lines, fallback direct");
        } catch (e) {
          console.log("JavDB playback: proxy failed: " + (e && e.message) + ", fallback direct");
        }
        // 直连兜底：按顺序都试，哪个拿到地址就留哪条线；拿不到的静默跳过，不报错。
        var missav = await tryMissav(ctx, code, input);
        lines = lines.concat(missav);
        var jable = await tryJable(ctx, code, input);
        lines = lines.concat(jable);
        var av123 = await try123av(ctx, code, input);
        lines = lines.concat(av123);
        var avgle = await tryAvgle(ctx, code, input);
        lines = lines.concat(avgle);
        return lines;
      }
    }
  ]
});

// ---------- 通用 ----------

function placeholderItems() {
  return [{
    ref: { source: "custom", id: "rmX0Pv|SSIS-703", mediaType: "movie" },
    title: "SSIS-703 激揉み！激突き！激いじり！Jcupブルンブルン揺れまくり神乳大痙攣3本番 凪ひかる",
    subtitle: "2023-05-10",
    rating: 4.46,
    releaseDate: "2023-05-10",
    genre: "單體作品",
    images: { poster: "https://c0.jdbstatic.com/covers/rm/rmX0Pv.jpg" }
  }];
}

function javdbHost(input) {
  var host = input.params && input.params.javdbHost;
  if (typeof host === "string" && host.trim()) {
    return host.trim().replace(/^https?:\/\//, "").replace(/\/$/, "");
  }
  return "javdb.com";
}

function missavHost(input) {
  var host = input.params && input.params.missavHost;
  if (typeof host === "string" && host.trim()) {
    return host.trim().replace(/^https?:\/\//, "").replace(/\/$/, "");
  }
  return "missav.ws";
}

function splitRef(ref) {
  var id = (ref && ref.id) || "";
  var idx = id.indexOf("|");
  if (idx === -1) {
    // 兼容只有番号或只有不透明 ID 的旧 ref
    if (/^[A-Za-z0-9]{4,8}$/.test(id)) {
      return { opaque: id, code: "" };
    }
    return { opaque: "", code: id.toUpperCase() };
  }
  return { opaque: id.slice(0, idx), code: id.slice(idx + 1).toUpperCase() };
}

function httpHeaders(extra) {
  var headers = {
    "User-Agent": "Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Mobile/15E148 Safari/604.1",
    "Accept-Language": "zh-CN,zh;q=0.9",
    "Accept": "text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8",
    "Cookie": "over18=1"
  };
  if (extra) {
    for (var k in extra) {
      headers[k] = extra[k];
    }
  }
  return headers;
}

// VPS 中转代理：用真浏览器抓页面再返回干净 JSON，Conflux 直接抓会被 Cloudflare 拦。
var PROXY_HOST = "conflux-javdb.lutqhysky.kdns.fr";

async function fetchProxyJson(ctx, path) {
  var url = "https://" + PROXY_HOST + path;
  var res = await ctx.http.get(url, {
    headers: { Accept: "application/json" },
    followRedirects: true,
    timeoutMs: 60000
  });
  console.log("JavDB proxy: " + url + " status=" + (res && res.status));
  if (!res || (res.status !== 200 && res.status !== 201)) {
    throw new ExtensionError({ code: "unavailable", message: "中转返回 " + (res ? res.status : "无响应"), retryable: true });
  }
  var data = res.data;
  if (typeof data === "string") {
    return JSON.parse(data);
  }
  return data;
}

// 热榜取数：widget 和全屏 list 共用同一条路——先走中转，中转失败或
// 0 条再直连 JavDB 兜底；两边都拿不到就回空数组，widget 自己换占位信号。
async function fetchRankingsItems(ctx, input, period, category) {
  var path = "/api/rankings?p=" + encodeURIComponent(period) + "&t=" + encodeURIComponent(category);
  try {
    var data = await fetchProxyJson(ctx, path);
    if (data && data.items && data.items.length) {
      console.log("JavDB rankings: proxy items=" + data.items.length);
      return data.items;
    }
    console.log("JavDB rankings: proxy 0 items, fallback direct");
  } catch (e) {
    console.log("JavDB rankings: proxy failed: " + (e && e.message) + ", fallback direct");
  }
  var dPath = "/rankings/movies?p=" + encodeURIComponent(period) + "&t=" + encodeURIComponent(category);
  try {
    var got = await fetchJavdbHtml(ctx, dPath, input, "movie-list");
    console.log("JavDB rankings: host=" + got.host + " htmlLen=" + got.html.length);
    var items = parseJavdbList(ctx, got.html, got.host);
    console.log("JavDB rankings: items=" + items.length);
    return items;
  } catch (e) {
    console.log("JavDB rankings: failed: " + (e && e.message));
    return [];
  }
}

async function fetchHtml(ctx, url, extraHeaders) {
  var res = await ctx.http.get(url, { headers: httpHeaders(extraHeaders), followRedirects: true, timeoutMs: 20000 });
  console.log("JavDB http: " + url + " status=" + (res && res.status) + " len=" + (res && typeof res.data === "string" ? res.data.length : "?"));
  if (!res || (res.status !== 200 && res.status !== 201)) {
    var code = "unavailable";
    if (res && res.status === 429) {
      code = "rate_limited";
    } else if (res && res.status === 404) {
      code = "not_found";
    }
    throw new ExtensionError({ code: code, message: "上游返回 " + (res ? res.status : "无响应"), retryable: code !== "not_found" });
  }
  var data = res.data;
  if (typeof data !== "string") {
    data = JSON.stringify(data);
  }
  return data;
}

// 依次试 JavDB 主站和两个镜像，哪个返回带 marker 的真页面就用哪个。
// Conflux 的 ctx.http 是普通请求，某个域名被 Cloudflare 挡（403）时就换下一个。
async function fetchJavdbHtml(ctx, path, input, marker) {
  var first = javdbHost(input);
  var hosts = [first];
  ["javdb.com", "javdb581.com", "javdb582.com"].forEach(function (h) {
    if (hosts.indexOf(h) === -1) {
      hosts.push(h);
    }
  });
  var lastErr = null;
  var lastHtml = "";
  var lastHost = first;
  for (var i = 0; i < hosts.length; i++) {
    var host = hosts[i];
    var url = "https://" + host + path;
    try {
      var html = await fetchHtml(ctx, url);
      lastHtml = html;
      lastHost = host;
      if (html.indexOf(marker) !== -1) {
        return { html: html, host: host };
      }
      console.log("JavDB http: " + host + " no marker " + marker + ", try next");
    } catch (e) {
      lastErr = e;
      console.log("JavDB http: " + host + " failed: " + (e && e.message));
    }
  }
  if (lastHtml) {
    return { html: lastHtml, host: lastHost };
  }
  throw lastErr || new ExtensionError({ code: "unavailable", message: "JavDB 三个域名都没拿到页面", retryable: true });
}

async function fetchText(ctx, url, extraHeaders) {
  try {
    var res = await ctx.http.get(url, { headers: httpHeaders(extraHeaders), followRedirects: true, timeoutMs: 20000 });
    if (!res || res.status !== 200) {
      return null;
    }
    var data = res.data;
    return typeof data === "string" ? data : JSON.stringify(data);
  } catch (e) {
    return null;
  }
}

function absUrl(url, host) {
  if (!url) {
    return "";
  }
  if (url.indexOf("http://") === 0 || url.indexOf("https://") === 0) {
    return url;
  }
  if (url.indexOf("//") === 0) {
    return "https:" + url;
  }
  if (url.indexOf("/") === 0) {
    return "https://" + host + url;
  }
  return url;
}

function parseCodeFromTitle(text) {
  var m = (text || "").match(/(FC2-PPV-\d+|[A-Z]{2,6}-?\d{3,6})/i);
  return m ? m[1].toUpperCase() : "";
}

function parseJavdbDate(text) {
  // JavDB 列表页日期是 MM/DD/YYYY，详情页是 YYYY-MM-DD
  var m = (text || "").match(/(\d{4})-(\d{2})-(\d{2})/);
  if (m) {
    return m[1] + "-" + m[2] + "-" + m[3];
  }
  m = (text || "").match(/(\d{1,2})\/(\d{1,2})\/(\d{4})/);
  if (m) {
    var mm = m[1].length === 1 ? "0" + m[1] : m[1];
    var dd = m[2].length === 1 ? "0" + m[2] : m[2];
    return m[3] + "-" + mm + "-" + dd;
  }
  return "";
}

// ---------- JavDB 列表解析（搜索 / 热榜共用） ----------

function parseJavdbList(ctx, html, host) {
  var $ = ctx.html.load(html);
  var items = [];
  var seen = {};
  $("div.movie-list div.item").each(function (i, el) {
    var $el = $(el);
    var $box = $el.find("a.box");
    var href = $box.attr("href") || "";
    var m = href.match(/\/v\/([A-Za-z0-9]+)/);
    if (!m) {
      return;
    }
    var opaque = m[1];
    var titleText = ($el.find(".video-title").text() || "").replace(/\s+/g, " ").trim();
    if (!titleText) {
      return;
    }
    var code = parseCodeFromTitle(titleText);
    var refId = code ? opaque + "|" + code : opaque;
    if (seen[refId]) {
      return;
    }
    seen[refId] = true;
    var img = $el.find("img").attr("src") || "";
    var scoreText = $el.find(".score .value").text() || "";
    var ratingMatch = scoreText.match(/([0-9]+(?:\.[0-9]+)?)/);
    var metaText = $el.find(".meta").text() || "";
    var tags = [];
    $el.find(".tags .tag").each(function (j, t) {
      var txt = $(t).text().trim();
      if (txt) {
        tags.push(txt);
      }
    });
    var item = {
      ref: { source: "custom", id: refId, mediaType: "movie" },
      title: titleText,
      releaseDate: parseJavdbDate(metaText),
      images: {}
    };
    if (img) {
      item.images.poster = absUrl(img, host);
    }
    if (ratingMatch) {
      item.rating = parseFloat(ratingMatch[1]);
    }
    if (tags.length) {
      item.genre = tags[0];
      item.subtitle = tags.join(" · ");
    }
    items.push(item);
  });
  return items;
}

// ---------- JavDB 详情解析 ----------

function parseJavdbDetail(ctx, html, host, parts) {
  var $ = ctx.html.load(html);
  var titleText = ($("h2.title strong.current-title").text() || $("h2.title").text() || $("title").text() || "").replace(/\s+/g, " ").trim();
  // <title> 后面带 " | JavDB ..." 后缀，去掉
  titleText = titleText.replace(/\s*\|\s*JavDB.*$/, "").trim();
  if (!titleText) {
    return null;
  }
  var code = parts.code || parseCodeFromTitle(titleText);
  var cover = $("img.video-cover").attr("src") || "";
  var panelText = ($(".movie-panel-info").text() || "").replace(/\u00a0/g, " ").replace(/\s+/g, " ");
  var date = parseJavdbDate(panelText);
  var durationMatch = panelText.match(/時長:\s*(\d+)\s*分/);
  var ratingMatch = panelText.match(/評分:\s*([0-9]+(?:\.[0-9]+)?)/);
  var directorMatch = panelText.match(/導演:\s*(.*?)\s*(?:片商:|評分:|類別:|演員:|$)/);
  var makerMatch = panelText.match(/片商:\s*(.*?)\s*(?:評分:|類別:|演員:|$)/);
  var genres = [];
  var genreMatch = panelText.match(/類別:\s*(.*?)\s*(?:演員:|$)/);
  if (genreMatch) {
    genreMatch[1].split(/[,，、]/).forEach(function (g) {
      var t = g.trim();
      if (t) {
        genres.push({ id: t, title: t });
      }
    });
  }
  var people = [];
  var seenPeople = {};
  $("a[href^=\"/actors/\"]").each(function (i, el) {
    var href = $(el).attr("href") || "";
    if (!/^\/actors\/[A-Za-z0-9]{3,6}$/.test(href)) {
      return;
    }
    var name = $(el).text().trim();
    if (!name || seenPeople[name]) {
      return;
    }
    seenPeople[name] = true;
    people.push({ id: href.replace("/actors/", ""), title: name });
  });
  var stills = [];
  $(".preview-images a.tile-item").each(function (i, el) {
    var href = $(el).attr("href") || "";
    if (href && stills.length < 10) {
      stills.push(absUrl(href, host));
    }
  });
  var related = [];
  var seenRelated = {};
  $("article.message.video-panel a.tile-item").each(function (i, el) {
    var $a = $(el);
    var href = $a.attr("href") || "";
    var mm = href.match(/\/v\/([A-Za-z0-9]+)/);
    if (!mm) {
      return;
    }
    var rTitle = ($a.find(".video-title").text() || $a.attr("title") || "").replace(/\s+/g, " ").trim();
    var rCode = ($a.find(".video-number").text() || "").trim() || parseCodeFromTitle(rTitle);
    var rId = rCode ? mm[1] + "|" + rCode : mm[1];
    if (seenRelated[rId] || related.length >= 10) {
      return;
    }
    seenRelated[rId] = true;
    var rImg = $a.find("img").attr("src") || "";
    var rItem = {
      ref: { source: "custom", id: rId, mediaType: "movie" },
      title: rTitle || rCode,
      images: {}
    };
    if (rImg) {
      rItem.images.poster = absUrl(rImg, host);
    }
    related.push(rItem);
  });
  if (code && titleText.indexOf(code) === -1) {
    titleText = code + " " + titleText;
  }
  var detail = {
    ref: { source: "custom", id: parts.opaque + (code ? "|" + code : ""), mediaType: "movie" },
    title: titleText,
    releaseDate: date,
    images: {}
  };
  if (cover) {
    detail.images.poster = absUrl(cover, host);
    detail.images.backdrop = absUrl(cover, host);
  }
  if (stills.length) {
    detail.images.stills = stills;
  }
  if (ratingMatch) {
    detail.rating = parseFloat(ratingMatch[1]);
  }
  if (durationMatch) {
    detail.runtimeSeconds = parseInt(durationMatch[1], 10) * 60;
  }
  if (genres.length) {
    detail.genres = genres;
  }
  if (people.length) {
    detail.people = people;
  }
  if (directorMatch && directorMatch[1].trim()) {
    detail.description = "導演：" + directorMatch[1].trim() + (makerMatch && makerMatch[1].trim() ? " · 片商：" + makerMatch[1].trim() : "");
  } else if (makerMatch && makerMatch[1].trim()) {
    detail.description = "片商：" + makerMatch[1].trim();
  }
  if (related.length) {
    detail.related = related;
  }
  return detail;
}

// ---------- 播放：MissAV ----------

function formatUuid(hex32) {
  return hex32.slice(0, 8) + "-" + hex32.slice(8, 12) + "-" + hex32.slice(12, 16) + "-" + hex32.slice(16, 20) + "-" + hex32.slice(20, 32);
}

function extractMissavM3u8(html) {
  if (!html) {
    return null;
  }
  // 1) 明文 playlist
  var m = html.match(/https:\/\/(surrit|nineyu|fourhoi)\.com\/[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}\/playlist\.m3u8/);
  if (m) {
    return m[0];
  }
  // 2) 混淆串：'m3u8|<32 位 hex 分段>|com|surrit|https|...'
  //    实测 SSIS-703：m3u8|d622b9ba37ad|bb0c|4bb8|fbd2|c273372c|com|surrit|https|...
  //    把 | 之间的 hex 段拼起来就是 32 位 UUID（去横线）。
  m = html.match(/m3u8\|([a-f0-9\|]+)\|com\|(surrit|nineyu|fourhoi)\|https/);
  if (m) {
    var hex = m[1].replace(/\|/g, "");
    if (hex.length === 32) {
      return "https://" + m[2] + ".com/" + formatUuid(hex) + "/playlist.m3u8";
    }
  }
  // 3) .../<uuid>/seek 再拼 playlist
  m = html.match(/https:\/\/(surrit|nineyu|fourhoi)\.com\/([a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12})\/seek/);
  if (m) {
    return "https://" + m[1] + ".com/" + m[2] + "/playlist.m3u8";
  }
  return null;
}

async function tryMissav(ctx, code, input) {
  var lines = [];
  var host = missavHost(input);
  var variants = [
    { slug: code.toLowerCase(), name: "MissAV" },
    { slug: (code + "-uncensored-leak").toLowerCase(), name: "MissAV 无码流出" },
    { slug: (code + "-chinese-subtitle").toLowerCase(), name: "MissAV 中字" }
  ];
  for (var i = 0; i < variants.length; i++) {
    var v = variants[i];
    var html = await fetchText(ctx, "https://" + host + "/en/" + v.slug, { Referer: "https://" + host + "/" });
    var url = extractMissavM3u8(html);
    if (url) {
      // 同一个 m3u8 别重复出两条线
      var dup = false;
      for (var j = 0; j < lines.length; j++) {
        if (lines[j].url === url) {
          dup = true;
        }
      }
      if (!dup) {
        lines.push({
          id: "missav-" + v.slug,
          name: v.name,
          url: url,
          headers: { Referer: "https://" + host + "/" },
          skipRedirectProbe: true
        });
      }
    }
    // 主线拿到了就够了，别为变体多等三次请求；无码/中字只在主线没有时才继续试
    if (lines.length > 0 && i === 0) {
      break;
    }
  }
  return lines;
}

// ---------- 播放：Jable ----------

async function tryJable(ctx, code, input) {
  var html = await fetchText(ctx, "https://jable.tv/videos/" + code.toLowerCase() + "/", { Referer: "https://jable.tv/" });
  if (!html) {
    return [];
  }
  var m = html.match(/var\s+hlsUrl\s*=\s*'([^']+\.m3u8[^']*)'/);
  if (!m) {
    return [];
  }
  return [{
    id: "jable",
    name: "Jable",
    url: m[1],
    headers: { Referer: "https://jable.tv/" },
    skipRedirectProbe: true
  }];
}

// ---------- 播放：123AV ----------

async function try123av(ctx, code, input) {
  var searchHtml = await fetchText(ctx, "https://123av.com/cn/search?keyword=" + encodeURIComponent(code) + "&page=1", { Referer: "https://123av.com/" });
  if (!searchHtml) {
    return [];
  }
  var m = searchHtml.match(/\/cn\/v\/([A-Za-z0-9_-]+)/);
  if (!m) {
    return [];
  }
  var detailHtml = await fetchText(ctx, "https://123av.com/cn/v/" + m[1], { Referer: "https://123av.com/" });
  if (!detailHtml) {
    return [];
  }
  var u = detailHtml.match(/https:\/\/[^\s"'<>]+\/v\.m3u8[^\s"'<>]*/);
  if (!u) {
    return [];
  }
  return [{
    id: "123av",
    name: "123AV",
    url: u[0],
    headers: { Referer: "https://123av.com/" },
    skipRedirectProbe: true
  }];
}

// ---------- 播放：AVgle ----------

async function tryAvgle(ctx, code, input) {
  var apiText = await fetchText(ctx, "https://api.avgle.com/v1/jav/" + encodeURIComponent(code) + "/0", { Referer: "https://avgle.com/" });
  if (!apiText) {
    return [];
  }
  var data = null;
  try {
    data = JSON.parse(apiText);
  } catch (e) {
    return [];
  }
  if (!data || !data.success || !data.response || !data.response.videos || !data.response.videos.length) {
    return [];
  }
  var video = data.response.videos[0];
  var embedUrl = video.embedded_url || "";
  if (!embedUrl) {
    return [];
  }
  var embedHtml = await fetchText(ctx, embedUrl, { Referer: "https://avgle.com/" });
  if (!embedHtml) {
    return [];
  }
  var m = embedHtml.match(/<source[^>]+src="([^"]+\.m3u8[^"]*)"/) || embedHtml.match(/https:\/\/[^\s"'<>]+\.m3u8[^\s"'<>]*/);
  if (!m) {
    return [];
  }
  var url = m[1] || m[0];
  return [{
    id: "avgle",
    name: "AVgle",
    url: url,
    headers: { Referer: "https://avgle.com/" },
    skipRedirectProbe: true
  }];
}
