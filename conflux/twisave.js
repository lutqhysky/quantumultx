// Conflux 扩展包：TwiSave（twisave.jp）
// X(Twitter) 動画保存ランキング：DL排行、急上昇、浏览
// 排行、点赞排行、新着、随机。列表/搜索/详情/播放走
// 中转（/api/twisave/*）。播放 X 原视频 mp4 直链在前、
// 中转 Range 透传第二。未成年指向、肛门、VR 全滤。
// v1.0.0（2026-12-25）：首版。widget headerIntent + list
// （grid，七段分类 + 搜索入口）。
// ref 约定：{ source: "custom", id: "<tweet数字id>",
// mediaType: "movie" }
var TWISAVE_CAT_OPTIONS = [
  { value: "dl24", title: "DL排行24h" },
  { value: "trend", title: "急上昇" },
  { value: "dl7", title: "DL排行1周" },
  { value: "view", title: "浏览排行" },
  { value: "like", title: "点赞排行" },
  { value: "new", title: "新着" },
  { value: "random", title: "随机" }
];

definePackage({
  id: "conflux.twisave",
  title: "TwiSave",
  description: "TwiSave：X(Twitter) 热门動画 DL/浏览/点赞排行榜、新着、随机；搜索，点播放看原视频全长。",
  version: "1.0.0",
  icon: "https://conflux-javdb.lutqhysky.kdns.fr/icons/twisave.png",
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
      title: "TwiSave",
      template: "poster-grid",
      headerIntent: "list",
      ref: { source: "custom", id: "twisave-list", mediaType: "movie" },
      params: [
        { name: "cat", title: "分类", type: "select", default: "dl24", options: TWISAVE_CAT_OPTIONS }
      ],
      cache: { ttlSeconds: 300 },
      placeholderData: {
        items: [
          {
            ref: { source: "custom", id: "2135347494582464558", mediaType: "movie" },
            title: "#1 ⬇235 · 👁1.1万",
            subtitle: "DL排行24h",
            genre: "DL排行24h",
            images: { poster: "https://conflux-javdb.lutqhysky.kdns.fr/icons/twisave.png" }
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
            "/api/twisave/list?cat=" + encodeURIComponent(cat) + "&page=1"
          );
          if (data && data.items && data.items.length) {
            console.log("twisave widget: cat=" + cat + " items=" + data.items.length);
            return { items: data.items };
          }
        } catch (e) {
          console.log("twisave widget: proxy failed: " + (e && e.message));
        }
        return { items: placeholderItems() };
      }
    },
    {
      type: "list",
      id: "main",
      title: "TwiSave列表",
      style: "grid",
      accepts: { sources: ["custom"], mediaTypes: ["movie"] },
      search: { id: "main" },
      cache: { ttlSeconds: 300 },
      tabs: async function (ctx, input) {
        return {
          tabs: TWISAVE_CAT_OPTIONS.map(function (c) {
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
          "/api/twisave/list?cat=" + encodeURIComponent(cat) +
            "&page=" + encodeURIComponent(page)
        );
        var items = (data && data.items) || [];
        console.log("twisave list: cat=" + cat + " page=" + page + " items=" + items.length + " hasNext=" + !!(data && data.hasNext));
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
      title: "TwiSave搜索",
      cache: { ttlSeconds: 3600 },
      search: async function (ctx, input) {
        var query = (input.query || "").trim();
        if (!query) return { items: [] };
        var data = await fetchProxyJson(ctx, "/api/twisave/search?q=" + encodeURIComponent(query));
        var items = (data && data.items) || [];
        console.log("twisave search: q=" + query + " items=" + items.length);
        return { items: items };
      }
    },
    {
      type: "detail",
      id: "main",
      title: "TwiSave详情",
      accepts: { sources: ["custom"], mediaTypes: ["movie"] },
      cache: { ttlSeconds: 3600 },
      load: async function (ctx, input) {
        var id = splitRef(input.ref);
        if (!id || id === "twisave-list") {
          return null;
        }
        var data = await fetchProxyJson(ctx, "/api/twisave/detail?id=" + encodeURIComponent(id));
        console.log("twisave detail: proxy ok=" + !!(data && data.title));
        return data && data.title ? data : null;
      }
    },
    {
      type: "playback",
      id: "main",
      title: "TwiSave播放",
      accepts: { sources: ["custom"], mediaTypes: ["movie"] },
      cache: { ttlSeconds: 0 },
      sources: async function (ctx, input) {
        var id = splitRef(input.ref);
        if (!id || id === "twisave-list") {
          return [];
        }
        var data = await fetchProxyJson(ctx, "/api/twisave/play?id=" + encodeURIComponent(id));
        console.log("twisave playback: proxy lines=" + ((data && data.lines && data.lines.length) || 0));
        return (data && data.lines) || [];
      }
    }
  ]
});

function isCat(v) {
  for (var i = 0; i < TWISAVE_CAT_OPTIONS.length; i++) {
    if (TWISAVE_CAT_OPTIONS[i].value === v) return true;
  }
  return false;
}

function catParam(input) {
  var cat = input && input.params && input.params.cat;
  return isCat(cat) ? cat : "dl24";
}

function placeholderItems() {
  return [{
    ref: { source: "custom", id: "2135347494582464558", mediaType: "movie" },
    title: "#1 ⬇235 · 👁1.1万",
    subtitle: "DL排行24h",
    genre: "DL排行24h",
    images: { poster: "https://conflux-javdb.lutqhysky.kdns.fr/icons/twisave.png" }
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
  console.log("twisave proxy: " + url + " status=" + (res && res.status));
  if (!res || (res.status !== 200 && res.status !== 201)) {
    throw new ExtensionError({ code: "unavailable", message: "中转返回 " + (res ? res.status : "无响应"), retryable: true });
  }
  var data = res.data;
  if (typeof data === "string") {
    return JSON.parse(data);
  }
  return data;
}
