// Conflux 扩展包：AV01（av01.media）
// 日本 AV 站：最新、热门、中文字幕、巨乳、中出。
// 列表/搜索/详情/播放走中转（/api/av01/*）。播放
// MP4 拼接流在前（不支持拖动）、HLS 中转随后，
// 最高 1080p 全长。未成年指向、肛门、VR 全滤。
// v1.0.0（2026-12-25）：首版。widget headerIntent + list
// （grid，五段分类 + 搜索入口）。
// ref 约定：{ source: "custom", id: "<数字id>",
// mediaType: "movie" }
var AV01_CAT_OPTIONS = [
  { value: "latest", title: "最新" },
  { value: "hottest", title: "热门" },
  { value: "zhsub", title: "中文字幕" },
  { value: "kyonyu", title: "巨乳" },
  { value: "nakadashi", title: "中出" }
];

definePackage({
  id: "conflux.av01",
  title: "AV01",
  description: "AV01：最新、热门、中文字幕、巨乳、中出；搜番号，点播放看 1080p 全片。",
  version: "1.0.0",
  icon: "https://conflux-javdb.lutqhysky.kdns.fr/icons/av01.png",
  engine: 1,
  permissions: {
    network: [
      "https://conflux-javdb.lutqhysky.kdns.fr"
    ]
  },
  extensions: [
    {
      type: "widget",
      id: "home",
      title: "AV01",
      template: "poster-grid",
      headerIntent: "list",
      ref: { source: "custom", id: "av01-list", mediaType: "movie" },
      params: [
        { name: "cat", title: "分类", type: "select", default: "latest", options: AV01_CAT_OPTIONS }
      ],
      cache: { ttlSeconds: 300 },
      placeholderData: {
        items: [
          {
            ref: { source: "custom", id: "230434", mediaType: "movie" },
            title: "RKI-778",
            subtitle: "最新",
            genre: "最新",
            images: { poster: "https://conflux-javdb.lutqhysky.kdns.fr/icons/av01.png" }
          }
        ]
      },
      load: async function (ctx, input) {
        if (input.page) {
          return { items: [] };
        }
        var cat = catParam(input);
        try {
          var data = await fetchProxyJson(
            ctx,
            "/api/av01/list?cat=" + encodeURIComponent(cat) + "&page=1"
          );
          if (data && data.items && data.items.length) {
            console.log("av01 widget: cat=" + cat + " items=" + data.items.length);
            return { items: data.items };
          }
        } catch (e) {
          console.log("av01 widget: proxy failed: " + (e && e.message));
        }
        return { items: placeholderItems() };
      }
    },
    {
      type: "list",
      id: "main",
      title: "AV01列表",
      style: "grid",
      accepts: { sources: ["custom"], mediaTypes: ["movie"] },
      search: { id: "main" },
      cache: { ttlSeconds: 300 },
      tabs: async function (ctx, input) {
        return {
          tabs: AV01_CAT_OPTIONS.map(function (c) {
            return { id: c.value, title: c.title };
          }),
          default: catParam(input)
        };
      },
      load: async function (ctx, input) {
        var cat = input.tab && isCat(input.tab) ? input.tab : catParam(input);
        var page = 1;
        if (input.page) {
          page = typeof input.page === "number" ? input.page : (input.page.page || 1);
        }
        var data = await fetchProxyJson(
          ctx,
          "/api/av01/list?cat=" + encodeURIComponent(cat) +
            "&page=" + encodeURIComponent(page)
        );
        var items = (data && data.items) || [];
        console.log("av01 list: cat=" + cat + " page=" + page + " items=" + items.length + " hasNext=" + !!(data && data.hasNext));
        var out = { items: items };
        if (data && data.hasNext) {
          out.next = { page: page + 1 };
        }
        return out;
      }
    },
    {
      type: "search",
      id: "main",
      title: "AV01搜索",
      cache: { ttlSeconds: 3600 },
      search: async function (ctx, input) {
        var query = (input.query || "").trim();
        if (!query) return { items: [] };
        var data = await fetchProxyJson(ctx, "/api/av01/search?q=" + encodeURIComponent(query));
        var items = (data && data.items) || [];
        console.log("av01 search: q=" + query + " items=" + items.length);
        return { items: items };
      }
    },
    {
      type: "detail",
      id: "main",
      title: "AV01详情",
      accepts: { sources: ["custom"], mediaTypes: ["movie"] },
      cache: { ttlSeconds: 3600 },
      load: async function (ctx, input) {
        var id = splitRef(input.ref);
        if (!id || id === "av01-list") {
          return null;
        }
        var data = await fetchProxyJson(ctx, "/api/av01/detail?id=" + encodeURIComponent(id));
        console.log("av01 detail: proxy ok=" + !!(data && data.title));
        return data && data.title ? data : null;
      }
    },
    {
      type: "playback",
      id: "main",
      title: "AV01播放",
      accepts: { sources: ["custom"], mediaTypes: ["movie"] },
      cache: { ttlSeconds: 0 },
      sources: async function (ctx, input) {
        var id = splitRef(input.ref);
        if (!id || id === "av01-list") {
          return [];
        }
        var data = await fetchProxyJson(ctx, "/api/av01/play?id=" + encodeURIComponent(id));
        console.log("av01 playback: proxy lines=" + ((data && data.lines && data.lines.length) || 0));
        return (data && data.lines) || [];
      }
    }
  ]
});

function isCat(v) {
  for (var i = 0; i < AV01_CAT_OPTIONS.length; i++) {
    if (AV01_CAT_OPTIONS[i].value === v) return true;
  }
  return false;
}

function catParam(input) {
  var cat = input && input.params && input.params.cat;
  return isCat(cat) ? cat : "latest";
}

function placeholderItems() {
  return [{
    ref: { source: "custom", id: "230434", mediaType: "movie" },
    title: "RKI-778",
    subtitle: "最新",
    genre: "最新",
    images: { poster: "https://conflux-javdb.lutqhysky.kdns.fr/icons/av01.png" }
  }];
}

function splitRef(ref) {
  return (ref && ref.id) || "";
}

var PROXY_HOST = "conflux-javdb.lutqhysky.kdns.fr";

async function fetchProxyJson(ctx, path) {
  var url = "https://" + PROXY_HOST + path;
  var res = await ctx.http.get(url, {
    headers: { Accept: "application/json" },
    followRedirects: true,
    timeoutMs: 120000
  });
  console.log("av01 proxy: " + url + " status=" + (res && res.status));
  if (!res || (res.status !== 200 && res.status !== 201)) {
    throw new ExtensionError({ code: "unavailable", message: "中转返回 " + (res ? res.status : "无响应"), retryable: true });
  }
  var data = res.data;
  if (typeof data === "string") {
    return JSON.parse(data);
  }
  return data;
}
