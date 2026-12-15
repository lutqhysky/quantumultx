// Conflux 扩展包：星影 StarFlix（star-flix.cc）
// 影视站：电影/电视剧/动漫/综艺，条目带评分年份集数。
// 列表/搜索/详情走 VPS 中转（/api/starflix/*，站方 API
// api.star-flix.cc）。播放优先星影自家源深预检双线（直链
// 在前、中转在后），拦机房的源按片名跨源补线、自家直链
// 兜底，个别冷门片可能暂时没有可用源。
// v1.0.0（2026-12-15）：首版。widget headerIntent + list
// （grid，四段分类 + 搜索入口）。
// ref 约定：{ source: "custom", id: "<数字id>|<source>",
// mediaType: "movie" | "tv"（剧集 tv，详情页选集） }

var SF_CAT_OPTIONS = [
  { value: "movie", title: "电影" },
  { value: "tv", title: "电视剧" },
  { value: "anime", title: "动漫" },
  { value: "variety", title: "综艺" }
];

definePackage({
  id: "conflux.starflix",
  title: "星影",
  description: "星影 StarFlix：电影、电视剧、动漫、综艺；搜索选集，点播放看全片。",
  version: "1.0.0",
  icon: "https://conflux-javdb.lutqhysky.kdns.fr/icons/starflix.png",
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
      title: "星影",
      template: "poster-grid",
      headerIntent: "list",
      ref: { source: "custom", id: "starflix-list", mediaType: "movie" },
      params: [
        { name: "cat", title: "分类", type: "select", default: "movie", options: SF_CAT_OPTIONS }
      ],
      cache: { ttlSeconds: 300 },
      placeholderData: {
        items: [
          {
            ref: { source: "custom", id: "57075|ikzy", mediaType: "tv" },
            title: "庆余年第二季",
            subtitle: "电视剧",
            genre: "电视剧",
            images: { poster: "https://conflux-javdb.lutqhysky.kdns.fr/icons/starflix.png" }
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
            "/api/starflix/list?cat=" + encodeURIComponent(cat) + "&page=1"
          );
          if (data && data.items && data.items.length) {
            console.log("starflix widget: cat=" + cat + " items=" + data.items.length);
            return { items: data.items };
          }
        } catch (e) {
          console.log("starflix widget: proxy failed: " + (e && e.message));
        }
        return { items: placeholderItems() };
      }
    },
    {
      type: "list",
      id: "main",
      title: "星影列表",
      style: "grid",
      accepts: { sources: ["custom"], mediaTypes: ["movie", "tv"] },
      search: { id: "main" },
      cache: { ttlSeconds: 300 },
      tabs: async function (ctx, input) {
        return {
          tabs: SF_CAT_OPTIONS.map(function (c) {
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
          "/api/starflix/list?cat=" + encodeURIComponent(cat) +
            "&page=" + encodeURIComponent(page)
        );
        var items = (data && data.items) || [];
        console.log("starflix list: cat=" + cat + " page=" + page + " items=" + items.length + " hasNext=" + !!(data && data.hasNext));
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
      title: "星影搜索",
      cache: { ttlSeconds: 3600 },
      search: async function (ctx, input) {
        var query = (input.query || "").trim();
        if (!query) return { items: [] };
        var data = await fetchProxyJson(ctx, "/api/starflix/search?q=" + encodeURIComponent(query));
        var items = (data && data.items) || [];
        console.log("starflix search: q=" + query + " items=" + items.length);
        return { items: items };
      }
    },
    {
      type: "detail",
      id: "main",
      title: "星影详情",
      accepts: { sources: ["custom"], mediaTypes: ["movie", "tv"] },
      cache: { ttlSeconds: 3600 },
      load: async function (ctx, input) {
        var id = splitRef(input.ref);
        if (!id || id === "starflix-list") {
          return null;
        }
        var data = await fetchProxyJson(ctx, "/api/starflix/detail?id=" + encodeURIComponent(id));
        console.log("starflix detail: proxy ok=" + !!(data && data.title));
        return data && data.title ? data : null;
      }
    },
    {
      type: "playback",
      id: "main",
      title: "星影播放",
      accepts: { sources: ["custom"], mediaTypes: ["movie", "tv"] },
      cache: { ttlSeconds: 0 },
      sources: async function (ctx, input) {
        var id = splitRef(input.ref);
        if (!id || id === "starflix-list") {
          return [];
        }
        var ep = input.episode && input.episode > 0 ? input.episode : 1;
        var data = await fetchProxyJson(ctx, "/api/starflix/play?id=" + encodeURIComponent(id) + "&ep=" + encodeURIComponent(ep));
        console.log("starflix playback: ep=" + ep + " proxy lines=" + ((data && data.lines && data.lines.length) || 0));
        return (data && data.lines) || [];
      }
    }
  ]
});

function isCat(v) {
  for (var i = 0; i < SF_CAT_OPTIONS.length; i++) {
    if (SF_CAT_OPTIONS[i].value === v) return true;
  }
  return false;
}

function catParam(input) {
  var cat = input && input.params && input.params.cat;
  return isCat(cat) ? cat : "movie";
}

function placeholderItems() {
  return [{
    ref: { source: "custom", id: "57075|ikzy", mediaType: "tv" },
    title: "庆余年第二季",
    subtitle: "电视剧",
    genre: "电视剧",
    images: { poster: "https://conflux-javdb.lutqhysky.kdns.fr/icons/starflix.png" }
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
  console.log("starflix proxy: " + url + " status=" + (res && res.status));
  if (!res || (res.status !== 200 && res.status !== 201)) {
    throw new ExtensionError({ code: "unavailable", message: "中转返回 " + (res ? res.status : "无响应"), retryable: true });
  }
  var data = res.data;
  if (typeof data === "string") {
    return JSON.parse(data);
  }
  return data;
}

