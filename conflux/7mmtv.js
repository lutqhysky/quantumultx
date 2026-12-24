// Conflux 扩展包：7MMTV（7mmtv.sx）
// 日本 AV 站：无码破解、中字AV、有码AV、无码AV、素人AV。
// 列表/搜索/详情/播放走中转（/api/7mmtv/*）。播放默认
// MP4 流式线（不支持拖动），HLS 中转第二、直链第三。
// 国产分类只有外部播放器线路，不做。未成年指向、肛门、
// VR 全滤。
// v1.0.0（2026-12-24）：首版。widget headerIntent + list
// （grid，五段分类 + 搜索入口）。
// ref 约定：{ source: "custom", id: "<站方分类slug>:<数字id>",
// mediaType: "movie" | "tv"（多 CD 时 tv，详情页选集） }
var SEVEN_CAT_OPTIONS = [
  { value: "rm", title: "无码破解" },
  { value: "zhsub", title: "中字AV" },
  { value: "censored", title: "有码AV" },
  { value: "uncensored", title: "无码AV" },
  { value: "amateurjav", title: "素人AV" }
];

definePackage({
  id: "conflux.7mmtv",
  title: "7MMTV",
  description: "7MMTV：无码破解、中字AV、有码AV、无码AV、素人AV；搜番号，点播放看全片。",
  version: "1.0.0",
  icon: "https://conflux-javdb.lutqhysky.kdns.fr/icons/7mmtv.png",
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
      title: "7MMTV",
      template: "poster-grid",
      headerIntent: "list",
      ref: { source: "custom", id: "7mmtv-list", mediaType: "movie" },
      params: [
        { name: "cat", title: "分类", type: "select", default: "rm", options: SEVEN_CAT_OPTIONS }
      ],
      cache: { ttlSeconds: 300 },
      placeholderData: {
        items: [
          {
            ref: { source: "custom", id: "reducing-mosaic:113408", mediaType: "movie" },
            title: "START-695 神木麗",
            subtitle: "无码破解",
            genre: "无码破解",
            images: { poster: "https://conflux-javdb.lutqhysky.kdns.fr/icons/7mmtv.png" }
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
            "/api/7mmtv/list?cat=" + encodeURIComponent(cat) + "&page=1"
          );
          if (data && data.items && data.items.length) {
            console.log("7mmtv widget: cat=" + cat + " items=" + data.items.length);
            return { items: data.items };
          }
        } catch (e) {
          console.log("7mmtv widget: proxy failed: " + (e && e.message));
        }
        return { items: placeholderItems() };
      }
    },
    {
      type: "list",
      id: "main",
      title: "7MMTV列表",
      style: "grid",
      accepts: { sources: ["custom"], mediaTypes: ["movie", "tv"] },
      search: { id: "main" },
      cache: { ttlSeconds: 300 },
      tabs: async function (ctx, input) {
        return {
          tabs: SEVEN_CAT_OPTIONS.map(function (c) {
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
          "/api/7mmtv/list?cat=" + encodeURIComponent(cat) +
            "&page=" + encodeURIComponent(page)
        );
        var items = (data && data.items) || [];
        console.log("7mmtv list: cat=" + cat + " page=" + page + " items=" + items.length + " hasNext=" + !!(data && data.hasNext));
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
      title: "7MMTV搜索",
      cache: { ttlSeconds: 3600 },
      search: async function (ctx, input) {
        var query = (input.query || "").trim();
        if (!query) return { items: [] };
        var data = await fetchProxyJson(ctx, "/api/7mmtv/search?q=" + encodeURIComponent(query));
        var items = (data && data.items) || [];
        console.log("7mmtv search: q=" + query + " items=" + items.length);
        return { items: items };
      }
    },
    {
      type: "detail",
      id: "main",
      title: "7MMTV详情",
      accepts: { sources: ["custom"], mediaTypes: ["movie", "tv"] },
      cache: { ttlSeconds: 3600 },
      load: async function (ctx, input) {
        var id = splitRef(input.ref);
        if (!id || id === "7mmtv-list") {
          return null;
        }
        var data = await fetchProxyJson(ctx, "/api/7mmtv/detail?id=" + encodeURIComponent(id));
        console.log("7mmtv detail: proxy ok=" + !!(data && data.title));
        return data && data.title ? data : null;
      }
    },
    {
      type: "playback",
      id: "main",
      title: "7MMTV播放",
      accepts: { sources: ["custom"], mediaTypes: ["movie", "tv"] },
      cache: { ttlSeconds: 0 },
      sources: async function (ctx, input) {
        var id = splitRef(input.ref);
        if (!id || id === "7mmtv-list") {
          return [];
        }
        var ep = input.episode && input.episode > 0 ? input.episode : 1;
        var data = await fetchProxyJson(ctx, "/api/7mmtv/play?id=" + encodeURIComponent(id) + "&ep=" + encodeURIComponent(ep));
        console.log("7mmtv playback: ep=" + ep + " proxy lines=" + ((data && data.lines && data.lines.length) || 0));
        return (data && data.lines) || [];
      }
    }
  ]
});

function isCat(v) {
  for (var i = 0; i < SEVEN_CAT_OPTIONS.length; i++) {
    if (SEVEN_CAT_OPTIONS[i].value === v) return true;
  }
  return false;
}

function catParam(input) {
  var cat = input && input.params && input.params.cat;
  return isCat(cat) ? cat : "rm";
}

function placeholderItems() {
  return [{
    ref: { source: "custom", id: "reducing-mosaic:113408", mediaType: "movie" },
    title: "START-695 神木麗",
    subtitle: "无码破解",
    genre: "无码破解",
    images: { poster: "https://conflux-javdb.lutqhysky.kdns.fr/icons/7mmtv.png" }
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
  console.log("7mmtv proxy: " + url + " status=" + (res && res.status));
  if (!res || (res.status !== 200 && res.status !== 201)) {
    throw new ExtensionError({ code: "unavailable", message: "中转返回 " + (res ? res.status : "无响应"), retryable: true });
  }
  var data = res.data;
  if (typeof data === "string") {
    return JSON.parse(data);
  }
  return data;
}
