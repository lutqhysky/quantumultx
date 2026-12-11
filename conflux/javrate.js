// Conflux 扩展包：Javrate 查片 + 站内播放
// 数据与播放都来自 Javrate（javrate.com）：最新更新列表、搜索、详情、
// 站内签名 HLS（720p/1080p 两档）。普通请求会被 Javrate 拦（列表 000、
// 详情 403），所以跟 JavDB 扩展一样走 VPS 中转 conflux-javdb-proxy：
// 中转用真浏览器抓页面解析成 JSON，播放线路也改写成 HLS 中转地址，
// Conflux 只跟中转域名说话，不直连 Javrate。
// v1.0.0（2026-12-11）：首版。实测依据（PPPE-461）：
//   列表 https://www.javrate.com/movie/new 60 条；搜索 /search/<关键词>；
//   详情 /movie/detail/<uuid>.html；播放经详情 JSON-LD 的 embedUrl 到
//   /player 页取 signedUrl，变体/分片必须带 token 查询串，中转已处理。
// ref 约定：{ source: "custom", id: "<详情 uuid>|<番号>", mediaType: "movie" }

definePackage({
  id: "conflux.javrate",
  title: "Javrate",
  description: "Javrate 查片：最新更新、搜番号/女優、看封面评分；点播走站内高清流。",
  version: "1.0.0",
  engine: 1,
  permissions: {
    network: [
      "https://conflux-javdb.lutqhysky.kdns.fr"
    ]
  },
  settings: [],
  extensions: [
    {
      type: "widget",
      id: "new",
      title: "Javrate 最新",
      template: "poster-grid",
      params: [
        { name: "sort", title: "列表", type: "select", default: "new", options: [{ value: "new", title: "最新更新" }, { value: "pick", title: "本日優選" }, { value: "hot", title: "最多人看" }] }
      ],
      cache: { ttlSeconds: 300 },
      placeholderData: {
        items: [
          {
            ref: { source: "custom", id: "b7de6eb8-7831-439a-ad7d-443a85c28a8e|PPPE-461", mediaType: "movie" },
            title: "PPPE-461 巨乳女社團經理被輪姦幹到精子逆流 體育名校合宿的暗黑面 絕倫部員狂亂16連射 ~ 楪可憐",
            subtitle: "無碼·中字 · 楪可憐",
            rating: 4.3,
            genre: "無碼·中字",
            images: { poster: "https://picture.avking.xyz/compressed/20261211/20261211022544416416_14623_thumbnail.webp" }
          }
        ]
      },
      load: async function (ctx, input) {
        var sort = (input.params && input.params.sort) || "new";
        try {
          var data = await fetchProxyJson(ctx, "/api/javrate/list?sort=" + encodeURIComponent(sort));
          if (data && data.items && data.items.length) {
            console.log("Javrate widget: proxy items=" + data.items.length);
            return { items: data.items };
          }
          console.log("Javrate widget: proxy 0 items");
        } catch (e) {
          console.log("Javrate widget: proxy failed: " + (e && e.message));
        }
        // 只显示占位这一条 = 取数据被拦或中转没通（跟 JavDB 扩展同一个信号约定）
        return { items: placeholderItems() };
      }
    },
    {
      type: "search",
      id: "main",
      title: "Javrate 搜索",
      cache: { ttlSeconds: 3600 },
      search: async function (ctx, input) {
        var query = (input.query || "").trim();
        if (!query) {
          return { items: [] };
        }
        var data = await fetchProxyJson(ctx, "/api/javrate/search?q=" + encodeURIComponent(query));
        console.log("Javrate search: proxy items=" + ((data && data.items && data.items.length) || 0));
        return { items: (data && data.items) || [] };
      }
    },
    {
      type: "detail",
      id: "main",
      title: "Javrate 详情",
      accepts: { sources: ["custom"], mediaTypes: ["movie"] },
      cache: { ttlSeconds: 60 },
      load: async function (ctx, input) {
        var uuid = splitRef(input.ref);
        if (!uuid) {
          return null;
        }
        var data = await fetchProxyJson(ctx, "/api/javrate/detail?id=" + encodeURIComponent(uuid));
        console.log("Javrate detail: proxy ok=" + !!(data && data.title));
        return data && data.title ? data : null;
      }
    },
    {
      type: "playback",
      id: "main",
      title: "Javrate 播放",
      accepts: { sources: ["custom"], mediaTypes: ["movie"] },
      cache: { ttlSeconds: 0 },
      sources: async function (ctx, input) {
        var uuid = splitRef(input.ref);
        if (!uuid) {
          return [];
        }
        // 中转返回的线路已经是 HLS 中转地址，原样透传，不再改写。
        var data = await fetchProxyJson(ctx, "/api/javrate/play?id=" + encodeURIComponent(uuid));
        console.log("Javrate playback: proxy lines=" + ((data && data.lines && data.lines.length) || 0));
        return (data && data.lines) || [];
      }
    }
  ]
});

// ---------- 通用 ----------

function placeholderItems() {
  return [{
    ref: { source: "custom", id: "b7de6eb8-7831-439a-ad7d-443a85c28a8e|PPPE-461", mediaType: "movie" },
    title: "PPPE-461 巨乳女社團經理被輪姦幹到精子逆流 體育名校合宿的暗黑面 絕倫部員狂亂16連射 ~ 楪可憐",
    subtitle: "無碼·中字 · 楪可憐",
    rating: 4.3,
    genre: "無碼·中字",
    images: { poster: "https://picture.avking.xyz/compressed/20261211/20261211022544416416_14623_thumbnail.webp" }
  }];
}

// ref id 是 "<详情 uuid>|<番号>"，详情/播放只用 uuid 那段。
function splitRef(ref) {
  var id = (ref && ref.id) || "";
  var idx = id.indexOf("|");
  return idx === -1 ? id : id.slice(0, idx);
}

// VPS 中转代理：用真浏览器抓页面再返回干净 JSON，Conflux 直接抓会被拦。
var PROXY_HOST = "conflux-javdb.lutqhysky.kdns.fr";

async function fetchProxyJson(ctx, path) {
  var url = "https://" + PROXY_HOST + path;
  var res = await ctx.http.get(url, {
    headers: { Accept: "application/json" },
    followRedirects: true,
    timeoutMs: 60000
  });
  console.log("Javrate proxy: " + url + " status=" + (res && res.status));
  if (!res || (res.status !== 200 && res.status !== 201)) {
    throw new ExtensionError({ code: "unavailable", message: "中转返回 " + (res ? res.status : "无响应"), retryable: true });
  }
  var data = res.data;
  if (typeof data === "string") {
    return JSON.parse(data);
  }
  return data;
}
