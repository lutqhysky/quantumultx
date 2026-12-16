// Conflux 扩展包：好好看（hhkan0.com）
// 影视站：电影/连续剧/动漫/综艺纪录/短剧，今日更新多。
// 列表/搜索/详情走 VPS 中转（/api/hhkan/*，站方 cdndefend
// 验证由中转过）。播放优先好好看自家源深预检双线（中转在
// 前、直链在后），自家源播不了按片名跨源补线，个别冷门片
// 可能暂时没有可用源。
// v1.0.0（2026-12-16）：首版。widget headerIntent + list
// （grid，五段分类 + 搜索入口）。
// ref 约定：{ source: "custom", id: "<数字id>",
// mediaType: "movie" | "tv"（剧集 tv，详情页选集） }
var HH_CAT_OPTIONS = [
  { value: "movie", title: "电影" },
  { value: "tv", title: "连续剧" },
  { value: "anime", title: "动漫" },
  { value: "variety", title: "综艺纪录" },
  { value: "short", title: "短剧" }
];

definePackage({
  id: "conflux.hhkan",
  title: "好好看",
  description: "好好看：电影、连续剧、动漫、综艺纪录、短剧；搜索选集，点播放看全片。",
  version: "1.0.0",
  icon: "https://conflux-javdb.lutqhysky.kdns.fr/icons/hhkan.png",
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
      title: "好好看",
      template: "poster-grid",
      headerIntent: "list",
      ref: { source: "custom", id: "hhkan-list", mediaType: "movie" },
      params: [
        { name: "cat", title: "分类", type: "select", default: "movie", options: HH_CAT_OPTIONS }
      ],
      cache: { ttlSeconds: 300 },
      placeholderData: {
        items: [
          {
            ref: { source: "custom", id: "386221", mediaType: "movie" },
            title: "什么意思夫妇",
            subtitle: "电影",
            genre: "电影",
            images: { poster: "https://conflux-javdb.lutqhysky.kdns.fr/icons/hhkan.png" }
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
            "/api/hhkan/list?cat=" + encodeURIComponent(cat) + "&page=1"
          );
          if (data && data.items && data.items.length) {
            console.log("hhkan widget: cat=" + cat + " items=" + data.items.length);
            return { items: data.items };
          }
        } catch (e) {
          console.log("hhkan widget: proxy failed: " + (e && e.message));
        }
        return { items: placeholderItems() };
      }
    },
    {
      type: "list",
      id: "main",
      title: "好好看列表",
      style: "grid",
      accepts: { sources: ["custom"], mediaTypes: ["movie", "tv"] },
      search: { id: "main" },
      cache: { ttlSeconds: 300 },
      tabs: async function (ctx, input) {
        return {
          tabs: HH_CAT_OPTIONS.map(function (c) {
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
          "/api/hhkan/list?cat=" + encodeURIComponent(cat) +
            "&page=" + encodeURIComponent(page)
        );
        var items = (data && data.items) || [];
        console.log("hhkan list: cat=" + cat + " page=" + page + " items=" + items.length + " hasNext=" + !!(data && data.hasNext));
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
      title: "好好看搜索",
      cache: { ttlSeconds: 3600 },
      search: async function (ctx, input) {
        var query = (input.query || "").trim();
        if (!query) return { items: [] };
        var data = await fetchProxyJson(ctx, "/api/hhkan/search?q=" + encodeURIComponent(query));
        var items = (data && data.items) || [];
        console.log("hhkan search: q=" + query + " items=" + items.length);
        return { items: items };
      }
    },
    {
      type: "detail",
      id: "main",
      title: "好好看详情",
      accepts: { sources: ["custom"], mediaTypes: ["movie", "tv"] },
      cache: { ttlSeconds: 3600 },
      load: async function (ctx, input) {
        var id = splitRef(input.ref);
        if (!id || id === "hhkan-list") {
          return null;
        }
        var data = await fetchProxyJson(ctx, "/api/hhkan/detail?id=" + encodeURIComponent(id));
        console.log("hhkan detail: proxy ok=" + !!(data && data.title));
        return data && data.title ? data : null;
      }
    },
    {
      type: "playback",
      id: "main",
      title: "好好看播放",
      accepts: { sources: ["custom"], mediaTypes: ["movie", "tv"] },
      cache: { ttlSeconds: 0 },
      sources: async function (ctx, input) {
        var id = splitRef(input.ref);
        if (!id || id === "hhkan-list") {
          return [];
        }
        var ep = input.episode && input.episode > 0 ? input.episode : 1;
        var data = await fetchProxyJson(ctx, "/api/hhkan/play?id=" + encodeURIComponent(id) + "&ep=" + encodeURIComponent(ep));
        console.log("hhkan playback: ep=" + ep + " proxy lines=" + ((data && data.lines && data.lines.length) || 0));
        return (data && data.lines) || [];
      }
    }
  ]
});

function isCat(v) {
  for (var i = 0; i < HH_CAT_OPTIONS.length; i++) {
    if (HH_CAT_OPTIONS[i].value === v) return true;
  }
  return false;
}

function catParam(input) {
  var cat = input && input.params && input.params.cat;
  return isCat(cat) ? cat : "movie";
}

function placeholderItems() {
  return [{
    ref: { source: "custom", id: "386221", mediaType: "movie" },
    title: "什么意思夫妇",
    subtitle: "电影",
    genre: "电影",
    images: { poster: "https://conflux-javdb.lutqhysky.kdns.fr/icons/hhkan.png" }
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
  console.log("hhkan proxy: " + url + " status=" + (res && res.status));
  if (!res || (res.status !== 200 && res.status !== 201)) {
    throw new ExtensionError({ code: "unavailable", message: "中转返回 " + (res ? res.status : "无响应"), retryable: true });
  }
  var data = res.data;
  if (typeof data === "string") {
    return JSON.parse(data);
  }
  return data;
}

