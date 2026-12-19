// Conflux 扩展包：AGE动漫（agedm.io）
// 在线动漫站：最近更新、推荐、排行榜、TV、剧场版、OVA、
// 国产、完结、连载。列表/搜索/详情/播放走 VPS 中转
// （/api/agedm/*）。播放多源深预检，中转线在前、直链第二；
// 自家源全不过按片名跨源补线。未成年指向标题全滤。
// v1.0.0（2026-12-20）：首版。widget headerIntent + list
// （grid，九段分类 + 搜索入口）。
// ref 约定：{ source: "custom", id: "<数字id>",
// mediaType: "movie" | "tv"（剧集 tv，详情页选集） }
var AGE_CAT_OPTIONS = [
  { value: "latest", title: "最近更新" },
  { value: "recommend", title: "推荐" },
  { value: "rank", title: "排行榜" },
  { value: "tv", title: "TV" },
  { value: "movie", title: "剧场版" },
  { value: "ova", title: "OVA" },
  { value: "china", title: "国产" },
  { value: "completed", title: "完结" },
  { value: "ongoing", title: "连载" }
];

definePackage({
  id: "conflux.agedm",
  title: "AGE动漫",
  description: "AGE动漫：最近更新、推荐、排行榜、TV、剧场版、OVA、国产、完结、连载；搜索选集看全片。",
  version: "1.0.0",
  icon: "https://conflux-javdb.lutqhysky.kdns.fr/icons/agedm.png",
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
      title: "AGE动漫",
      template: "poster-grid",
      headerIntent: "list",
      ref: { source: "custom", id: "agedm-list", mediaType: "tv" },
      params: [
        { name: "cat", title: "分类", type: "select", default: "latest", options: AGE_CAT_OPTIONS }
      ],
      cache: { ttlSeconds: 300 },
      placeholderData: {
        items: [
          {
            ref: { source: "custom", id: "20000001", mediaType: "tv" },
            title: "海贼王",
            subtitle: "TV · 连载",
            genre: "TV",
            images: { poster: "https://conflux-javdb.lutqhysky.kdns.fr/icons/agedm.png" }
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
            "/api/agedm/list?cat=" + encodeURIComponent(cat) + "&page=1"
          );
          if (data && data.items && data.items.length) {
            console.log("agedm widget: cat=" + cat + " items=" + data.items.length);
            return { items: data.items };
          }
        } catch (e) {
          console.log("agedm widget: proxy failed: " + (e && e.message));
        }
        return { items: placeholderItems() };
      }
    },
    {
      type: "list",
      id: "main",
      title: "AGE动漫列表",
      style: "grid",
      accepts: { sources: ["custom"], mediaTypes: ["movie", "tv"] },
      search: { id: "main" },
      cache: { ttlSeconds: 300 },
      tabs: async function (ctx, input) {
        return {
          tabs: AGE_CAT_OPTIONS.map(function (c) {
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
          "/api/agedm/list?cat=" + encodeURIComponent(cat) +
            "&page=" + encodeURIComponent(page)
        );
        var items = (data && data.items) || [];
        console.log("agedm list: cat=" + cat + " page=" + page + " items=" + items.length + " hasNext=" + !!(data && data.hasNext));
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
      title: "AGE动漫搜索",
      cache: { ttlSeconds: 3600 },
      search: async function (ctx, input) {
        var query = (input.query || "").trim();
        if (!query) return { items: [] };
        var data = await fetchProxyJson(ctx, "/api/agedm/search?q=" + encodeURIComponent(query));
        var items = (data && data.items) || [];
        console.log("agedm search: q=" + query + " items=" + items.length);
        return { items: items };
      }
    },
    {
      type: "detail",
      id: "main",
      title: "AGE动漫详情",
      accepts: { sources: ["custom"], mediaTypes: ["movie", "tv"] },
      cache: { ttlSeconds: 3600 },
      load: async function (ctx, input) {
        var id = splitRef(input.ref);
        if (!id || id === "agedm-list") {
          return null;
        }
        var data = await fetchProxyJson(ctx, "/api/agedm/detail?id=" + encodeURIComponent(id));
        console.log("agedm detail: proxy ok=" + !!(data && data.title));
        return data && data.title ? data : null;
      }
    },
    {
      type: "playback",
      id: "main",
      title: "AGE动漫播放",
      accepts: { sources: ["custom"], mediaTypes: ["movie", "tv"] },
      cache: { ttlSeconds: 0 },
      sources: async function (ctx, input) {
        var id = splitRef(input.ref);
        if (!id || id === "agedm-list") {
          return [];
        }
        var ep = input.episode && input.episode > 0 ? input.episode : 1;
        var data = await fetchProxyJson(ctx, "/api/agedm/play?id=" + encodeURIComponent(id) + "&ep=" + encodeURIComponent(ep));
        console.log("agedm playback: ep=" + ep + " proxy lines=" + ((data && data.lines && data.lines.length) || 0));
        return (data && data.lines) || [];
      }
    }
  ]
});

function isCat(v) {
  for (var i = 0; i < AGE_CAT_OPTIONS.length; i++) {
    if (AGE_CAT_OPTIONS[i].value === v) return true;
  }
  return false;
}

function catParam(input) {
  var cat = input && input.params && input.params.cat;
  return isCat(cat) ? cat : "latest";
}

function placeholderItems() {
  return [{
    ref: { source: "custom", id: "20000001", mediaType: "tv" },
    title: "海贼王",
    subtitle: "TV · 连载",
    genre: "TV",
    images: { poster: "https://conflux-javdb.lutqhysky.kdns.fr/icons/agedm.png" }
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
  console.log("agedm proxy: " + url + " status=" + (res && res.status));
  if (!res || (res.status !== 200 && res.status !== 201)) {
    throw new ExtensionError({ code: "unavailable", message: "中转返回 " + (res ? res.status : "无响应"), retryable: true });
  }
  var data = res.data;
  if (typeof data === "string") {
    return JSON.parse(data);
  }
  return data;
}
