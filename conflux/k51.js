// Conflux 扩展包：51K（a1.by006.xyz，永久域名 51k.pro/51k.app）
// 国产/日韩成人站：黑料吃瓜、国产私拍、探花优选、传媒
// 出品、高清无码、中文字幕等十二分类。列表/搜索/详情走
// VPS 中转（/api/k51/*）。播放自家源双线（直链在前、中转
// 在后），番号片自家源播不了自动按番号补全长线，国产片
// 无补线。学生与特供分类不做，未成年标题全滤。
// v1.0.0（2026-12-15）：首版。widget headerIntent + list
// （grid，十二段分类 + 搜索入口）。
// ref 约定：{ source: "custom", id: "<数字id>",
// mediaType: "movie" }
var K51_CAT_OPTIONS = [
  { value: "20", title: "黑料吃瓜" },
  { value: "9", title: "国产私拍" },
  { value: "8", title: "探花优选" },
  { value: "16", title: "传媒出品" },
  { value: "13", title: "撸管必看" },
  { value: "15", title: "玩转户外" },
  { value: "14", title: "偷情乱伦" },
  { value: "11", title: "SM反差" },
  { value: "25", title: "高清无码" },
  { value: "10", title: "中文字幕" },
  { value: "24", title: "颜值明星" },
  { value: "21", title: "AV解说" }
];

definePackage({
  id: "conflux.k51",
  title: "51K",
  description: "51K：黑料吃瓜、国产私拍、探花、传媒、无码、中文字幕；搜片，点播放看全片。",
  version: "1.0.0",
  icon: "https://conflux-javdb.lutqhysky.kdns.fr/icons/k51.png",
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
      title: "51K",
      template: "poster-grid",
      headerIntent: "list",
      ref: { source: "custom", id: "k51-list", mediaType: "movie" },
      params: [
        { name: "cat", title: "分类", type: "select", default: "movie", options: K51_CAT_OPTIONS }
      ],
      cache: { ttlSeconds: 300 },
      placeholderData: {
        items: [
          {
            ref: { source: "custom", id: "86245", mediaType: "movie" },
            title: "51K",
            subtitle: "黑料吃瓜",
            genre: "黑料吃瓜",
            images: { poster: "https://conflux-javdb.lutqhysky.kdns.fr/icons/k51.png" }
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
            "/api/k51/list?cat=" + encodeURIComponent(cat) + "&page=1"
          );
          if (data && data.items && data.items.length) {
            console.log("k51 widget: cat=" + cat + " items=" + data.items.length);
            return { items: data.items };
          }
        } catch (e) {
          console.log("k51 widget: proxy failed: " + (e && e.message));
        }
        return { items: placeholderItems() };
      }
    },
    {
      type: "list",
      id: "main",
      title: "51K列表",
      style: "grid",
      accepts: { sources: ["custom"], mediaTypes: ["movie", "tv"] },
      search: { id: "main" },
      cache: { ttlSeconds: 300 },
      tabs: async function (ctx, input) {
        return {
          tabs: K51_CAT_OPTIONS.map(function (c) {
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
          "/api/k51/list?cat=" + encodeURIComponent(cat) +
            "&page=" + encodeURIComponent(page)
        );
        var items = (data && data.items) || [];
        console.log("k51 list: cat=" + cat + " page=" + page + " items=" + items.length + " hasNext=" + !!(data && data.hasNext));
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
      title: "51K搜索",
      cache: { ttlSeconds: 3600 },
      search: async function (ctx, input) {
        var query = (input.query || "").trim();
        if (!query) return { items: [] };
        var data = await fetchProxyJson(ctx, "/api/k51/search?q=" + encodeURIComponent(query));
        var items = (data && data.items) || [];
        console.log("k51 search: q=" + query + " items=" + items.length);
        return { items: items };
      }
    },
    {
      type: "detail",
      id: "main",
      title: "51K详情",
      accepts: { sources: ["custom"], mediaTypes: ["movie", "tv"] },
      cache: { ttlSeconds: 3600 },
      load: async function (ctx, input) {
        var id = splitRef(input.ref);
        if (!id || id === "k51-list") {
          return null;
        }
        var data = await fetchProxyJson(ctx, "/api/k51/detail?id=" + encodeURIComponent(id));
        console.log("k51 detail: proxy ok=" + !!(data && data.title));
        return data && data.title ? data : null;
      }
    },
    {
      type: "playback",
      id: "main",
      title: "51K播放",
      accepts: { sources: ["custom"], mediaTypes: ["movie", "tv"] },
      cache: { ttlSeconds: 0 },
      sources: async function (ctx, input) {
        var id = splitRef(input.ref);
        if (!id || id === "k51-list") {
          return [];
        }
        var ep = input.episode && input.episode > 0 ? input.episode : 1;
        var data = await fetchProxyJson(ctx, "/api/k51/play?id=" + encodeURIComponent(id) + "&ep=" + encodeURIComponent(ep));
        console.log("k51 playback: ep=" + ep + " proxy lines=" + ((data && data.lines && data.lines.length) || 0));
        return (data && data.lines) || [];
      }
    }
  ]
});

function isCat(v) {
  for (var i = 0; i < K51_CAT_OPTIONS.length; i++) {
    if (K51_CAT_OPTIONS[i].value === v) return true;
  }
  return false;
}

function catParam(input) {
  var cat = input && input.params && input.params.cat;
  return isCat(cat) ? cat : "20";
}

function placeholderItems() {
  return [{
    ref: { source: "custom", id: "86245", mediaType: "movie" },
    title: "51K",
    subtitle: "黑料吃瓜",
    genre: "黑料吃瓜",
    images: { poster: "https://conflux-javdb.lutqhysky.kdns.fr/icons/k51.png" }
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
  console.log("k51 proxy: " + url + " status=" + (res && res.status));
  if (!res || (res.status !== 200 && res.status !== 201)) {
    throw new ExtensionError({ code: "unavailable", message: "中转返回 " + (res ? res.status : "无响应"), retryable: true });
  }
  var data = res.data;
  if (typeof data === "string") {
    return JSON.parse(data);
  }
  return data;
}

