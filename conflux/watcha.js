// Conflux 扩展包：WatchaFlix（watcha.one）
// 葡萄牙语影视站：电影、剧集、动漫、纪录片、日韩剧、
// 高分、获奖。列表/搜索/详情/播放走中转
// （/api/watcha/*）。播放 MP4 葡语配音在前（可拖）、
// MP4 英语原声第二、HLS 中转第三，全长，无中文字幕。
// 个别条目站方还没上源，点播放会提示暂无片源。
// 未成年指向、肛门、VR 全滤。
// v1.0.0（2026-12-25）：首版。widget headerIntent +
// list（grid，七段分类 + 搜索入口），剧集选集。
// ref 约定：{ source: "custom", id: "movie:<TMDB id>"
// 或 "tv:<TMDB id>", mediaType: "movie" | "tv" }
var WATCHA_CAT_OPTIONS = [
  { value: "filmes", title: "电影" },
  { value: "series", title: "剧集" },
  { value: "animes", title: "动漫" },
  { value: "documentarios", title: "纪录片" },
  { value: "doramas", title: "日韩剧" },
  { value: "aclamados", title: "高分" },
  { value: "premiados", title: "获奖" }
];

definePackage({
  id: "conflux.watcha",
  title: "WatchaFlix",
  description: "WatchaFlix：电影、剧集、动漫、纪录片、日韩剧、高分、获奖；葡语配音/英语原声，无中字，搜索选集点播放看全片。",
  version: "1.0.0",
  icon: "https://conflux-javdb.lutqhysky.kdns.fr/icons/watcha.png",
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
      title: "WatchaFlix",
      template: "poster-grid",
      headerIntent: "list",
      ref: { source: "custom", id: "watcha-list", mediaType: "movie" },
      params: [
        { name: "cat", title: "分类", type: "select", default: "filmes", options: WATCHA_CAT_OPTIONS }
      ],
      cache: { ttlSeconds: 300 },
      placeholderData: {
        items: [
          {
            ref: { source: "custom", id: "movie:13", mediaType: "movie" },
            title: "Forrest Gump: O Contador de Histórias",
            subtitle: "电影 · 1994",
            genre: "电影",
            images: { poster: "https://conflux-javdb.lutqhysky.kdns.fr/icons/watcha.png" }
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
            "/api/watcha/list?cat=" + encodeURIComponent(cat) + "&page=1"
          );
          if (data && data.items && data.items.length) {
            console.log("watcha widget: cat=" + cat + " items=" + data.items.length);
            return { items: data.items };
          }
        } catch (e) {
          console.log("watcha widget: proxy failed: " + (e && e.message));
        }
        return { items: placeholderItems() };
      }
    },
    {
      type: "list",
      id: "main",
      title: "WatchaFlix列表",
      style: "grid",
      accepts: { sources: ["custom"], mediaTypes: ["movie", "tv"] },
      search: { id: "main" },
      cache: { ttlSeconds: 300 },
      tabs: async function (ctx, input) {
        return {
          tabs: WATCHA_CAT_OPTIONS.map(function (c) {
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
          "/api/watcha/list?cat=" + encodeURIComponent(cat) +
            "&page=" + encodeURIComponent(page)
        );
        var items = (data && data.items) || [];
        console.log("watcha list: cat=" + cat + " page=" + page + " items=" + items.length + " hasNext=" + !!(data && data.hasNext));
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
      title: "WatchaFlix搜索",
      cache: { ttlSeconds: 3600 },
      search: async function (ctx, input) {
        var query = (input.query || "").trim();
        if (!query) return { items: [] };
        var data = await fetchProxyJson(ctx, "/api/watcha/search?q=" + encodeURIComponent(query));
        var items = (data && data.items) || [];
        console.log("watcha search: q=" + query + " items=" + items.length);
        return { items: items };
      }
    },
    {
      type: "detail",
      id: "main",
      title: "WatchaFlix详情",
      accepts: { sources: ["custom"], mediaTypes: ["movie", "tv"] },
      cache: { ttlSeconds: 3600 },
      load: async function (ctx, input) {
        var id = splitRef(input.ref);
        if (!id || id === "watcha-list") {
          return null;
        }
        var data = await fetchProxyJson(ctx, "/api/watcha/detail?id=" + encodeURIComponent(id));
        console.log("watcha detail: proxy ok=" + !!(data && data.title));
        return data && data.title ? data : null;
      }
    },
    {
      type: "playback",
      id: "main",
      title: "WatchaFlix播放",
      accepts: { sources: ["custom"], mediaTypes: ["movie", "tv"] },
      cache: { ttlSeconds: 0 },
      sources: async function (ctx, input) {
        var id = splitRef(input.ref);
        if (!id || id === "watcha-list") {
          return [];
        }
        // 详情页选集后 App 带 season/episode 进来；没选集默认 S1E1。
        var season = input.season && input.season > 0 ? input.season : 1;
        var ep = input.episode && input.episode > 0 ? input.episode : 1;
        var data = await fetchProxyJson(
          ctx,
          "/api/watcha/play?id=" + encodeURIComponent(id) +
            "&season=" + encodeURIComponent(season) +
            "&episode=" + encodeURIComponent(ep)
        );
        console.log("watcha playback: s=" + season + " ep=" + ep + " proxy lines=" + ((data && data.lines && data.lines.length) || 0));
        return (data && data.lines) || [];
      }
    }
  ]
});

function isCat(v) {
  for (var i = 0; i < WATCHA_CAT_OPTIONS.length; i++) {
    if (WATCHA_CAT_OPTIONS[i].value === v) return true;
  }
  return false;
}

function catParam(input) {
  var cat = input && input.params && input.params.cat;
  return isCat(cat) ? cat : "filmes";
}

function placeholderItems() {
  return [{
    ref: { source: "custom", id: "movie:13", mediaType: "movie" },
    title: "Forrest Gump: O Contador de Histórias",
    subtitle: "电影 · 1994",
    genre: "电影",
    images: { poster: "https://conflux-javdb.lutqhysky.kdns.fr/icons/watcha.png" }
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
  console.log("watcha proxy: " + url + " status=" + (res && res.status));
  if (!res || (res.status !== 200 && res.status !== 201)) {
    throw new ExtensionError({ code: "unavailable", message: "中转返回 " + (res ? res.status : "无响应"), retryable: true });
  }
  var data = res.data;
  if (typeof data === "string") {
    return JSON.parse(data);
  }
  return data;
}
