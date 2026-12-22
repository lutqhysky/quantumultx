// Conflux 扩展包：极速追剧（jisuzhuiju.com）
// 影视站：电视剧、电影、动漫、综艺、短剧。列表/搜索/详情/
// 播放走 VPS 中转（/api/jisuzhuiju/*）。播放站方服务端解析
// m3u8 多线路深预检，中转线在前、直链第二。未成年指向全滤。
// v1.0.0（2026-12-22）：首版。widget headerIntent + list
// （grid，五段分类 + 搜索入口）。
// ref 约定：{ source: "custom", id: "<数字id>",
// mediaType: "movie" | "tv"（剧集 tv，详情页选集） }
var JISU_CAT_OPTIONS = [
  { value: "tv", title: "电视剧" },
  { value: "movie", title: "电影" },
  { value: "anime", title: "动漫" },
  { value: "variety", title: "综艺" },
  { value: "short", title: "短剧" }
];

definePackage({
  id: "conflux.jisuzhuiju",
  title: "极速追剧",
  description: "极速追剧：电视剧、电影、动漫、综艺、短剧；搜索选集，点播放看全片。",
  version: "1.0.0",
  icon: "https://conflux-javdb.lutqhysky.kdns.fr/icons/jisuzhuiju.png",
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
      title: "极速追剧",
      template: "poster-grid",
      headerIntent: "list",
      ref: { source: "custom", id: "jisuzhuiju-list", mediaType: "tv" },
      params: [
        { name: "cat", title: "分类", type: "select", default: "tv", options: JISU_CAT_OPTIONS }
      ],
      cache: { ttlSeconds: 300 },
      placeholderData: {
        items: [
          {
            ref: { source: "custom", id: "565", mediaType: "tv" },
            title: "诛仙最终季",
            subtitle: "动漫",
            genre: "动漫",
            images: { poster: "https://conflux-javdb.lutqhysky.kdns.fr/icons/jisuzhuiju.png" }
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
            "/api/jisuzhuiju/list?cat=" + encodeURIComponent(cat) + "&page=1"
          );
          if (data && data.items && data.items.length) {
            console.log("jisuzhuiju widget: cat=" + cat + " items=" + data.items.length);
            return { items: data.items };
          }
        } catch (e) {
          console.log("jisuzhuiju widget: proxy failed: " + (e && e.message));
        }
        return { items: placeholderItems() };
      }
    },
    {
      type: "list",
      id: "main",
      title: "极速追剧列表",
      style: "grid",
      accepts: { sources: ["custom"], mediaTypes: ["movie", "tv"] },
      search: { id: "main" },
      cache: { ttlSeconds: 300 },
      tabs: async function (ctx, input) {
        return {
          tabs: JISU_CAT_OPTIONS.map(function (c) {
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
          "/api/jisuzhuiju/list?cat=" + encodeURIComponent(cat) +
            "&page=" + encodeURIComponent(page)
        );
        var items = (data && data.items) || [];
        console.log("jisuzhuiju list: cat=" + cat + " page=" + page + " items=" + items.length + " hasNext=" + !!(data && data.hasNext));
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
      title: "极速追剧搜索",
      cache: { ttlSeconds: 3600 },
      search: async function (ctx, input) {
        var query = (input.query || "").trim();
        if (!query) return { items: [] };
        var data = await fetchProxyJson(ctx, "/api/jisuzhuiju/search?q=" + encodeURIComponent(query));
        var items = (data && data.items) || [];
        console.log("jisuzhuiju search: q=" + query + " items=" + items.length);
        return { items: items };
      }
    },
    {
      type: "detail",
      id: "main",
      title: "极速追剧详情",
      accepts: { sources: ["custom"], mediaTypes: ["movie", "tv"] },
      cache: { ttlSeconds: 3600 },
      load: async function (ctx, input) {
        var id = splitRef(input.ref);
        if (!id || id === "jisuzhuiju-list") {
          return null;
        }
        var data = await fetchProxyJson(ctx, "/api/jisuzhuiju/detail?id=" + encodeURIComponent(id));
        console.log("jisuzhuiju detail: proxy ok=" + !!(data && data.title));
        return data && data.title ? data : null;
      }
    },
    {
      type: "playback",
      id: "main",
      title: "极速追剧播放",
      accepts: { sources: ["custom"], mediaTypes: ["movie", "tv"] },
      cache: { ttlSeconds: 0 },
      sources: async function (ctx, input) {
        var id = splitRef(input.ref);
        if (!id || id === "jisuzhuiju-list") {
          return [];
        }
        var ep = input.episode && input.episode > 0 ? input.episode : 1;
        var data = await fetchProxyJson(ctx, "/api/jisuzhuiju/play?id=" + encodeURIComponent(id) + "&ep=" + encodeURIComponent(ep));
        console.log("jisuzhuiju playback: ep=" + ep + " proxy lines=" + ((data && data.lines && data.lines.length) || 0));
        return (data && data.lines) || [];
      }
    }
  ]
});

function isCat(v) {
  for (var i = 0; i < JISU_CAT_OPTIONS.length; i++) {
    if (JISU_CAT_OPTIONS[i].value === v) return true;
  }
  return false;
}

function catParam(input) {
  var cat = input && input.params && input.params.cat;
  return isCat(cat) ? cat : "tv";
}

function placeholderItems() {
  return [{
    ref: { source: "custom", id: "565", mediaType: "tv" },
    title: "诛仙最终季",
    subtitle: "动漫",
    genre: "动漫",
    images: { poster: "https://conflux-javdb.lutqhysky.kdns.fr/icons/jisuzhuiju.png" }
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
  console.log("jisuzhuiju proxy: " + url + " status=" + (res && res.status));
  if (!res || (res.status !== 200 && res.status !== 201)) {
    throw new ExtensionError({ code: "unavailable", message: "中转返回 " + (res ? res.status : "无响应"), retryable: true });
  }
  var data = res.data;
  if (typeof data === "string") {
    return JSON.parse(data);
  }
  return data;
}
