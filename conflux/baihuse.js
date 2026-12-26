// Conflux 扩展包：白虎色（baihuse.com）
// 日本 AV 站：最新、推荐、巨乳、中出、人妻、无码、
// 素人。列表/搜索/详情/播放走中转（/api/baihuse/*）。
// 免费档低清全长 mp4：签名直链在前、中转透传第二，
// 高清档站方要登录/VIP 未接入。
// 未成年指向、肛门、VR 全滤。
// v1.0.0（2026-12-27）：首版。widget headerIntent +
// list（grid，七段分类 + 搜索入口）。
// ref 约定：{ source: "custom", id: "<数字id>",
// mediaType: "movie" }
var BAIHUSE_CAT_OPTIONS = [
  { value: "latest", title: "最新" },
  { value: "recommend", title: "推荐" },
  { value: "kyonyu", title: "巨乳" },
  { value: "nakadashi", title: "中出" },
  { value: "hitozuma", title: "人妻" },
  { value: "musyuusei", title: "无码" },
  { value: "shirouto", title: "素人" }
];

definePackage({
  id: "conflux.baihuse",
  title: "白虎色",
  description: "白虎色：最新、推荐、巨乳、中出、人妻、无码、素人；搜番号女优，点播放看低清全片。",
  version: "1.0.0",
  icon: "https://conflux-javdb.lutqhysky.kdns.fr/icons/baihuse.png",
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
      title: "白虎色",
      template: "poster-grid",
      headerIntent: "list",
      ref: { source: "custom", id: "baihuse-list", mediaType: "movie" },
      params: [
        { name: "cat", title: "分类", type: "select", default: "latest", options: BAIHUSE_CAT_OPTIONS }
      ],
      cache: { ttlSeconds: 300 },
      placeholderData: {
        items: [
          {
            ref: { source: "custom", id: "8607", mediaType: "movie" },
            title: "CAWD-148 - W无毛潮吹失禁大高潮特别篇 松本いちか 永濑ゆい",
            subtitle: "最新 · 松本いちか · kawaii",
            genre: "最新",
            images: { poster: "https://conflux-javdb.lutqhysky.kdns.fr/icons/baihuse.png" }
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
            "/api/baihuse/list?cat=" + encodeURIComponent(cat) + "&page=1"
          );
          if (data && data.items && data.items.length) {
            console.log("baihuse widget: cat=" + cat + " items=" + data.items.length);
            return { items: data.items };
          }
        } catch (e) {
          console.log("baihuse widget: proxy failed: " + (e && e.message));
        }
        return { items: placeholderItems() };
      }
    },
    {
      type: "list",
      id: "main",
      title: "白虎色列表",
      style: "grid",
      accepts: { sources: ["custom"], mediaTypes: ["movie"] },
      search: { id: "main" },
      cache: { ttlSeconds: 300 },
      tabs: async function (ctx, input) {
        return {
          tabs: BAIHUSE_CAT_OPTIONS.map(function (c) {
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
          "/api/baihuse/list?cat=" + encodeURIComponent(cat) +
            "&page=" + encodeURIComponent(page)
        );
        var items = (data && data.items) || [];
        console.log("baihuse list: cat=" + cat + " page=" + page + " items=" + items.length + " hasNext=" + !!(data && data.hasNext));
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
      title: "白虎色搜索",
      cache: { ttlSeconds: 3600 },
      search: async function (ctx, input) {
        var query = (input.query || "").trim();
        if (!query) return { items: [] };
        var data = await fetchProxyJson(ctx, "/api/baihuse/search?q=" + encodeURIComponent(query) + "&page=1");
        var items = (data && data.items) || [];
        console.log("baihuse search: q=" + query + " items=" + items.length);
        return { items: items };
      }
    },
    {
      type: "detail",
      id: "main",
      title: "白虎色详情",
      accepts: { sources: ["custom"], mediaTypes: ["movie"] },
      cache: { ttlSeconds: 3600 },
      load: async function (ctx, input) {
        var id = splitRef(input.ref);
        if (!id || id === "baihuse-list") {
          return null;
        }
        var data = await fetchProxyJson(ctx, "/api/baihuse/detail?id=" + encodeURIComponent(id));
        console.log("baihuse detail: proxy ok=" + !!(data && data.title));
        return data && data.title ? data : null;
      }
    },
    {
      type: "playback",
      id: "main",
      title: "白虎色播放",
      accepts: { sources: ["custom"], mediaTypes: ["movie"] },
      cache: { ttlSeconds: 0 },
      sources: async function (ctx, input) {
        var id = splitRef(input.ref);
        if (!id || id === "baihuse-list") {
          return [];
        }
        var data = await fetchProxyJson(
          ctx,
          "/api/baihuse/play?id=" + encodeURIComponent(id)
        );
        console.log("baihuse playback: proxy lines=" + ((data && data.lines && data.lines.length) || 0));
        return (data && data.lines) || [];
      }
    }
  ]
});

function isCat(v) {
  for (var i = 0; i < BAIHUSE_CAT_OPTIONS.length; i++) {
    if (BAIHUSE_CAT_OPTIONS[i].value === v) return true;
  }
  return false;
}

function catParam(input) {
  var cat = input && input.params && input.params.cat;
  return isCat(cat) ? cat : "latest";
}

function placeholderItems() {
  return [{
    ref: { source: "custom", id: "8607", mediaType: "movie" },
    title: "CAWD-148 - W无毛潮吹失禁大高潮特别篇 松本いちか 永濑ゆい",
    subtitle: "最新 · 松本いちか · kawaii",
    genre: "最新",
    images: { poster: "https://conflux-javdb.lutqhysky.kdns.fr/icons/baihuse.png" }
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
  console.log("baihuse proxy: " + url + " status=" + (res && res.status));
  if (!res || (res.status !== 200 && res.status !== 201)) {
    throw new ExtensionError({ code: "unavailable", message: "中转返回 " + (res ? res.status : "无响应"), retryable: true });
  }
  var data = res.data;
  if (typeof data === "string") {
    return JSON.parse(data);
  }
  return data;
}
