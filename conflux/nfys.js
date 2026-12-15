// Conflux 扩展包：奈菲影视（nfyingshi.com）
// 影视站：电影/电视剧/动漫/综艺，条目带评分年份集数。
// 列表/搜索/详情走 VPS 中转抓（conflux-javdb.lutqhysky.
// kdns.fr 的 /api/nfys/*）。站方未登录只有 480P（720P 要
// 登录、1080P 会员），播放优先按片名跨源高清补线（看剧AI/
// 白嫖者/努努深预检双线），自家 480P 双线兜底保证有源。
// v1.0.0（2026-12-15）：首版。首页小组件 poster-grid 手机
// 只显示 6 张是 Conflux 规则，看全部走标题箭头全屏 list
// （headerIntent: "list" + list 扩展，grid 样式，四段分类）。
// ref 约定：{ source: "custom", id: "<play slug>",
// mediaType: "movie" | "tv"（剧集 tv，详情页选集） }

var NV_CAT_OPTIONS = [
  { value: "movie", title: "电影" },
  { value: "tv", title: "电视剧" },
  { value: "anime", title: "动漫" },
  { value: "variety", title: "综艺" }
];

definePackage({
  id: "conflux.nfys",
  title: "奈菲影视",
  description: "奈菲影视：电影、电视剧、动漫、综艺；搜索选集，点播放看全片。",
  version: "1.0.0",
  icon: "https://conflux-javdb.lutqhysky.kdns.fr/icons/nfys.png",
  icon: "https://conflux-javdb.lutqhysky.kdns.fr/icons/nfys.png",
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
      title: "奈菲影视",
      template: "poster-grid",
      headerIntent: "list",
      ref: { source: "custom", id: "nfys-list", mediaType: "movie" },
      params: [
        { name: "cat", title: "分类", type: "select", default: "movie", options: NV_CAT_OPTIONS }
      ],
      cache: { ttlSeconds: 300 },
      placeholderData: {
        items: [
          {
            ref: { source: "custom", id: "ch1rixt75", mediaType: "tv" },
            title: "罪蓝之路",
            subtitle: "电视剧",
            genre: "电视剧",
            images: { poster: "https://conflux-javdb.lutqhysky.kdns.fr/icons/nfys.png" }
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
            "/api/nfys/list?cat=" + encodeURIComponent(cat) + "&page=1"
          );
          if (data && data.items && data.items.length) {
            console.log("nfys widget: cat=" + cat + " items=" + data.items.length);
            return { items: data.items };
          }
        } catch (e) {
          console.log("nfys widget: proxy failed: " + (e && e.message));
        }
        return { items: placeholderItems() };
      }
    },
    {
      type: "list",
      id: "main",
      title: "奈菲影视列表",
      style: "grid",
      accepts: { sources: ["custom"], mediaTypes: ["movie", "tv"] },
      search: { id: "main" },
      cache: { ttlSeconds: 300 },
      tabs: async function (ctx, input) {
        return {
          tabs: NV_CAT_OPTIONS.map(function (c) {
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
          "/api/nfys/list?cat=" + encodeURIComponent(cat) +
            "&page=" + encodeURIComponent(page)
        );
        var items = (data && data.items) || [];
        console.log("nfys list: cat=" + cat + " page=" + page + " items=" + items.length + " hasNext=" + !!(data && data.hasNext));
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
      title: "奈菲影视搜索",
      cache: { ttlSeconds: 3600 },
      search: async function (ctx, input) {
        var query = (input.query || "").trim();
        if (!query) return { items: [] };
        var data = await fetchProxyJson(ctx, "/api/nfys/search?q=" + encodeURIComponent(query));
        var items = (data && data.items) || [];
        console.log("nfys search: q=" + query + " items=" + items.length);
        return { items: items };
      }
    },
    {
      type: "detail",
      id: "main",
      title: "奈菲影视详情",
      accepts: { sources: ["custom"], mediaTypes: ["movie", "tv"] },
      cache: { ttlSeconds: 3600 },
      load: async function (ctx, input) {
        var id = splitRef(input.ref);
        if (!id || id === "nfys-list") {
          return null;
        }
        var data = await fetchProxyJson(ctx, "/api/nfys/detail?id=" + encodeURIComponent(id));
        console.log("nfys detail: proxy ok=" + !!(data && data.title));
        return data && data.title ? data : null;
      }
    },
    {
      type: "playback",
      id: "main",
      title: "奈菲影视播放",
      accepts: { sources: ["custom"], mediaTypes: ["movie", "tv"] },
      cache: { ttlSeconds: 0 },
      sources: async function (ctx, input) {
        var id = splitRef(input.ref);
        if (!id || id === "nfys-list") {
          return [];
        }
        var ep = input.episode && input.episode > 0 ? input.episode : 1;
        var data = await fetchProxyJson(
          ctx,
          "/api/nfys/play?id=" + encodeURIComponent(id) + "&ep=" + encodeURIComponent(ep)
        );
        console.log("nfys playback: ep=" + ep + " proxy lines=" + ((data && data.lines && data.lines.length) || 0));
        return (data && data.lines) || [];
      }
    }
  ]
});

function isCat(v) {
  for (var i = 0; i < NV_CAT_OPTIONS.length; i++) {
    if (NV_CAT_OPTIONS[i].value === v) return true;
  }
  return false;
}

function catParam(input) {
  var cat = input && input.params && input.params.cat;
  return isCat(cat) ? cat : "movie";
}

function placeholderItems() {
  return [{
    ref: { source: "custom", id: "ch1rixt75", mediaType: "tv" },
    title: "罪蓝之路",
    subtitle: "电视剧",
    genre: "电视剧",
    images: { poster: "https://conflux-javdb.lutqhysky.kdns.fr/icons/nfys.png" }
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
  console.log("nfys proxy: " + url + " status=" + (res && res.status));
  if (!res || (res.status !== 200 && res.status !== 201)) {
    throw new ExtensionError({ code: "unavailable", message: "中转返回 " + (res ? res.status : "无响应"), retryable: true });
  }
  var data = res.data;
  if (typeof data === "string") {
    return JSON.parse(data);
  }
  return data;
}
