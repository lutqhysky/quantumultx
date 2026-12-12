// Conflux 扩展包：白嫖者（baipiaozhe.ai，搜剧AI）
// 影视站：电影/电视剧/动漫/综艺/短剧，接口签名与播放选源
// 都在 VPS 中转（conflux-javdb.lutqhysky.kdns.fr 的
// /api/baipiao/*），免登录；播放多家采集源直链 m3u8 逐源
// 深预检，取前两家过检的双线（直链在前、中转在后）。
// v1.0.0（2026-12-12）：首版。首页小组件 poster-grid 手机
// 只显示 6 张是 Conflux 规则，看全部走标题箭头全屏 list
// （headerIntent: "list" + list 扩展，tabs 五分类）。
// ref 约定：{ source: "custom", id: "<variant id av_...>",
// mediaType: "movie" | "tv"（多集时 tv，详情页选集） }

var BP_CAT_OPTIONS = [
  { value: "movie", title: "电影" },
  { value: "series", title: "电视剧" },
  { value: "anime", title: "动漫" },
  { value: "variety", title: "综艺" },
  { value: "short_drama", title: "短剧" }
];

definePackage({
  id: "conflux.baipiao",
  title: "白嫖者",
  description: "白嫖者（搜剧AI）：电影、电视剧、动漫、综艺、短剧；搜索选集，多源双线播放。",
  version: "1.0.0",
  icon: "https://conflux-javdb.lutqhysky.kdns.fr/icons/baipiao.png",
  engine: 1,
  permissions: {
    network: [
      "https://conflux-javdb.lutqhysky.kdns.fr"
    ]
  },
  settings: [],
  extensions: [
    {
      type: "widget",
      id: "home",
      title: "白嫖者",
      template: "poster-grid",
      headerIntent: "list",
      ref: { source: "custom", id: "baipiao-list", mediaType: "movie" },
      params: [
        { name: "cat", title: "分类", type: "select", default: "movie", options: BP_CAT_OPTIONS }
      ],
      cache: { ttlSeconds: 300 },
      placeholderData: {
        items: [
          {
            ref: { source: "custom", id: "av_GV3Lwv4owfxJgi9HiB5I1CafIaaaJMfWM_0GFtRKZB6Bo-bGIHukV6k-hLq2wI04Vaq8z04RsCEToGw", mediaType: "movie" },
            title: "达尔瓦",
            subtitle: "电影 · 2022",
            genre: "剧情",
            images: {}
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
            "/api/baipiao/list?cat=" + encodeURIComponent(cat) + "&page=1"
          );
          if (data && data.items && data.items.length) {
            console.log("baipiao widget: cat=" + cat + " items=" + data.items.length);
            return { items: data.items };
          }
        } catch (e) {
          console.log("baipiao widget: proxy failed: " + (e && e.message));
        }
        return { items: placeholderItems() };
      }
    },
    {
      type: "list",
      id: "main",
      title: "白嫖者列表",
      style: "grid",
      accepts: { sources: ["custom"], mediaTypes: ["movie", "tv"] },
      search: { id: "main" },
      cache: { ttlSeconds: 300 },
      tabs: async function (ctx, input) {
        return {
          tabs: BP_CAT_OPTIONS.map(function (c) {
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
          "/api/baipiao/list?cat=" + encodeURIComponent(cat) +
            "&page=" + encodeURIComponent(page)
        );
        var items = (data && data.items) || [];
        console.log("baipiao list: cat=" + cat + " page=" + page + " items=" + items.length + " hasNext=" + !!(data && data.hasNext));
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
      title: "白嫖者搜索",
      cache: { ttlSeconds: 3600 },
      search: async function (ctx, input) {
        var query = (input.query || "").trim();
        if (!query) return { items: [] };
        var data = await fetchProxyJson(ctx, "/api/baipiao/search?q=" + encodeURIComponent(query));
        var items = (data && data.items) || [];
        console.log("baipiao search: q=" + query + " items=" + items.length);
        return { items: items };
      }
    },
    {
      type: "detail",
      id: "main",
      title: "白嫖者详情",
      accepts: { sources: ["custom"], mediaTypes: ["movie", "tv"] },
      cache: { ttlSeconds: 3600 },
      load: async function (ctx, input) {
        var id = splitRef(input.ref);
        if (!id || id === "baipiao-list") {
          return null;
        }
        var data = await fetchProxyJson(ctx, "/api/baipiao/detail?id=" + encodeURIComponent(id));
        console.log("baipiao detail: proxy ok=" + !!(data && data.title));
        return data && data.title ? data : null;
      }
    },
    {
      type: "playback",
      id: "main",
      title: "白嫖者播放",
      accepts: { sources: ["custom"], mediaTypes: ["movie", "tv"] },
      cache: { ttlSeconds: 0 },
      sources: async function (ctx, input) {
        var id = splitRef(input.ref);
        if (!id || id === "baipiao-list") {
          return [];
        }
        var ep = input.episode && input.episode > 0 ? input.episode : 1;
        var data = await fetchProxyJson(
          ctx,
          "/api/baipiao/play?id=" + encodeURIComponent(id) + "&ep=" + encodeURIComponent(ep)
        );
        console.log("baipiao playback: ep=" + ep + " proxy lines=" + ((data && data.lines && data.lines.length) || 0));
        return (data && data.lines) || [];
      }
    }
  ]
});

function isCat(v) {
  return v === "movie" || v === "series" || v === "anime" || v === "variety" || v === "short_drama";
}

function catParam(input) {
  var cat = input && input.params && input.params.cat;
  return isCat(cat) ? cat : "movie";
}

function placeholderItems() {
  return [{
    ref: { source: "custom", id: "av_GV3Lwv4owfxJgi9HiB5I1CafIaaaJMfWM_0GFtRKZB6Bo-bGIHukV6k-hLq2wI04Vaq8z04RsCEToGw", mediaType: "movie" },
    title: "达尔瓦",
    subtitle: "电影 · 2022",
    genre: "剧情",
    images: {}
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
  console.log("baipiao proxy: " + url + " status=" + (res && res.status));
  if (!res || (res.status !== 200 && res.status !== 201)) {
    throw new ExtensionError({ code: "unavailable", message: "中转返回 " + (res ? res.status : "无响应"), retryable: true });
  }
  var data = res.data;
  if (typeof data === "string") {
    return JSON.parse(data);
  }
  return data;
}
