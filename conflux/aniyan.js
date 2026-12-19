// Conflux 扩展包：Aniyan（aniyan.to）
// 英文动漫站：日语原音英文字幕（Sub）/英文配音（Dub），
// 无中文字幕。列表/搜索/详情/播放走 VPS 中转
// （/api/aniyan/*）。播放 Sub/Dub 两版各一条中转线深预检
// （分片要短命 token，直链手机播不了，只给中转线）。
// v1.0.0（2026-12-19）：首版。widget headerIntent + list
// （grid，五段分类 + 搜索入口）。
// ref 约定：{ source: "custom", id: "<slug>",
// mediaType: "movie" | "tv"（剧集 tv，详情页选集） }
var AN_CAT_OPTIONS = [
  { value: "latest", title: "最新" },
  { value: "trending", title: "热门" },
  { value: "movie", title: "电影" },
  { value: "completed", title: "完结" },
  { value: "ongoing", title: "连载" }
];

definePackage({
  id: "conflux.aniyan",
  title: "Aniyan",
  description: "Aniyan：英文动漫，最新、热门、电影、完结、连载；Sub英字/Dub英配，搜索选集看全片。",
  version: "1.0.0",
  icon: "https://conflux-javdb.lutqhysky.kdns.fr/icons/aniyan.png",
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
      title: "Aniyan",
      template: "poster-grid",
      headerIntent: "list",
      ref: { source: "custom", id: "aniyan-list", mediaType: "movie" },
      params: [
        { name: "cat", title: "分类", type: "select", default: "movie", options: AN_CAT_OPTIONS }
      ],
      cache: { ttlSeconds: 300 },
      placeholderData: {
        items: [
          {
            ref: { source: "custom", id: "frieren-beyond-journey-s-end-c6fbj", mediaType: "tv" },
            title: "Frieren: Beyond Journey's End",
            subtitle: "2023 · TV · Sub 28",
            genre: "TV",
            images: { poster: "https://conflux-javdb.lutqhysky.kdns.fr/icons/aniyan.png" }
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
            "/api/aniyan/list?cat=" + encodeURIComponent(cat) + "&page=1"
          );
          if (data && data.items && data.items.length) {
            console.log("aniyan widget: cat=" + cat + " items=" + data.items.length);
            return { items: data.items };
          }
        } catch (e) {
          console.log("aniyan widget: proxy failed: " + (e && e.message));
        }
        return { items: placeholderItems() };
      }
    },
    {
      type: "list",
      id: "main",
      title: "Aniyan列表",
      style: "grid",
      accepts: { sources: ["custom"], mediaTypes: ["movie", "tv"] },
      search: { id: "main" },
      cache: { ttlSeconds: 300 },
      tabs: async function (ctx, input) {
        return {
          tabs: AN_CAT_OPTIONS.map(function (c) {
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
          "/api/aniyan/list?cat=" + encodeURIComponent(cat) +
            "&page=" + encodeURIComponent(page)
        );
        var items = (data && data.items) || [];
        console.log("aniyan list: cat=" + cat + " page=" + page + " items=" + items.length + " hasNext=" + !!(data && data.hasNext));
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
      title: "Aniyan搜索",
      cache: { ttlSeconds: 3600 },
      search: async function (ctx, input) {
        var query = (input.query || "").trim();
        if (!query) return { items: [] };
        var data = await fetchProxyJson(ctx, "/api/aniyan/search?q=" + encodeURIComponent(query));
        var items = (data && data.items) || [];
        console.log("aniyan search: q=" + query + " items=" + items.length);
        return { items: items };
      }
    },
    {
      type: "detail",
      id: "main",
      title: "Aniyan详情",
      accepts: { sources: ["custom"], mediaTypes: ["movie", "tv"] },
      cache: { ttlSeconds: 3600 },
      load: async function (ctx, input) {
        var id = splitRef(input.ref);
        if (!id || id === "aniyan-list") {
          return null;
        }
        var data = await fetchProxyJson(ctx, "/api/aniyan/detail?id=" + encodeURIComponent(id));
        console.log("aniyan detail: proxy ok=" + !!(data && data.title));
        return data && data.title ? data : null;
      }
    },
    {
      type: "playback",
      id: "main",
      title: "Aniyan播放",
      accepts: { sources: ["custom"], mediaTypes: ["movie", "tv"] },
      cache: { ttlSeconds: 0 },
      sources: async function (ctx, input) {
        var id = splitRef(input.ref);
        if (!id || id === "aniyan-list") {
          return [];
        }
        var ep = input.episode && input.episode > 0 ? input.episode : 1;
        var data = await fetchProxyJson(ctx, "/api/aniyan/play?id=" + encodeURIComponent(id) + "&ep=" + encodeURIComponent(ep));
        console.log("aniyan playback: ep=" + ep + " proxy lines=" + ((data && data.lines && data.lines.length) || 0));
        return (data && data.lines) || [];
      }
    }
  ]
});

function isCat(v) {
  for (var i = 0; i < AN_CAT_OPTIONS.length; i++) {
    if (AN_CAT_OPTIONS[i].value === v) return true;
  }
  return false;
}

function catParam(input) {
  var cat = input && input.params && input.params.cat;
  return isCat(cat) ? cat : "latest";
}

function placeholderItems() {
  return [{
    ref: { source: "custom", id: "frieren-beyond-journey-s-end-c6fbj", mediaType: "tv" },
    title: "Frieren: Beyond Journey's End",
    subtitle: "2023 · TV · Sub 28",
    genre: "TV",
    images: { poster: "https://conflux-javdb.lutqhysky.kdns.fr/icons/aniyan.png" }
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
  console.log("aniyan proxy: " + url + " status=" + (res && res.status));
  if (!res || (res.status !== 200 && res.status !== 201)) {
    throw new ExtensionError({ code: "unavailable", message: "中转返回 " + (res ? res.status : "无响应"), retryable: true });
  }
  var data = res.data;
  if (typeof data === "string") {
    return JSON.parse(data);
  }
  return data;
}

