// Conflux 扩展包：努努影院（nnyy.in）
// 影视站：电影/电视剧/综艺/动漫，24 条/页，搜索 /so?q=，
// 详情选集，播放多源 m3u8 中转逐源深预检换源，双线
// 直链在前、中转在后。数据与播放都走 VPS 中转
// （conflux-javdb.lutqhysky.kdns.fr 的 /api/nnyy/*）。
// v1.0.0（2026-12-12）：首版。首页小组件 poster-grid 手机
// 只显示 6 张是 Conflux 规则，看全部走标题箭头全屏 list
// （headerIntent: "list" + list 扩展，tabs 四分类）。
// ref 约定：{ source: "custom", id: "<分类>:<数字id>",
// mediaType: "movie" | "tv"（多集时 tv，详情页选集） }

var NNY_CAT_OPTIONS = [
  { value: "dianying", title: "电影" },
  { value: "dianshiju", title: "电视剧" },
  { value: "zongyi", title: "综艺" },
  { value: "dongman", title: "动漫" }
];

definePackage({
  id: "conflux.nnyy",
  title: "努努影院",
  description: "努努影院：电影、电视剧、综艺、动漫；搜索选集，双线播放。",
  version: "1.0.0",
  icon: "https://conflux-javdb.lutqhysky.kdns.fr/icons/nnyy.png",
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
      title: "努努影院",
      template: "poster-grid",
      headerIntent: "list",
      ref: { source: "custom", id: "nnyy-list", mediaType: "movie" },
      params: [
        { name: "cat", title: "分类", type: "select", default: "dianying", options: NNY_CAT_OPTIONS }
      ],
      cache: { ttlSeconds: 300 },
      placeholderData: {
        items: [
          {
            ref: { source: "custom", id: "dianying:20199981", mediaType: "movie" },
            title: "流浪地球",
            subtitle: "电影 · 2019",
            genre: "电影",
            images: { poster: "https://nnyy.in/nnimg2/20199981.jpg" }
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
            "/api/nnyy/list?cat=" + encodeURIComponent(cat) + "&page=1"
          );
          if (data && data.items && data.items.length) {
            console.log("nnyy widget: cat=" + cat + " items=" + data.items.length);
            return { items: data.items };
          }
        } catch (e) {
          console.log("nnyy widget: proxy failed: " + (e && e.message));
        }
        return { items: placeholderItems() };
      }
    },
    {
      type: "list",
      id: "main",
      title: "努努影院列表",
      style: "grid",
      accepts: { sources: ["custom"], mediaTypes: ["movie", "tv"] },
      search: { id: "main" },
      cache: { ttlSeconds: 300 },
      tabs: async function (ctx, input) {
        return {
          tabs: NNY_CAT_OPTIONS.map(function (c) {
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
          "/api/nnyy/list?cat=" + encodeURIComponent(cat) +
            "&page=" + encodeURIComponent(page)
        );
        var items = (data && data.items) || [];
        console.log("nnyy list: cat=" + cat + " page=" + page + " items=" + items.length + " hasNext=" + !!(data && data.hasNext));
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
      title: "努努影院搜索",
      cache: { ttlSeconds: 3600 },
      search: async function (ctx, input) {
        var query = (input.query || "").trim();
        if (!query) return { items: [] };
        var data = await fetchProxyJson(ctx, "/api/nnyy/search?q=" + encodeURIComponent(query));
        var items = (data && data.items) || [];
        console.log("nnyy search: q=" + query + " items=" + items.length);
        return { items: items };
      }
    },
    {
      type: "detail",
      id: "main",
      title: "努努影院详情",
      accepts: { sources: ["custom"], mediaTypes: ["movie", "tv"] },
      cache: { ttlSeconds: 3600 },
      load: async function (ctx, input) {
        var id = splitRef(input.ref);
        if (!id || id === "nnyy-list") {
          return null;
        }
        var data = await fetchProxyJson(ctx, "/api/nnyy/detail?id=" + encodeURIComponent(id));
        console.log("nnyy detail: proxy ok=" + !!(data && data.title));
        return data && data.title ? data : null;
      }
    },
    {
      type: "playback",
      id: "main",
      title: "努努影院播放",
      accepts: { sources: ["custom"], mediaTypes: ["movie", "tv"] },
      cache: { ttlSeconds: 0 },
      sources: async function (ctx, input) {
        var id = splitRef(input.ref);
        if (!id || id === "nnyy-list") {
          return [];
        }
        var ep = input.episode && input.episode > 0 ? input.episode : 1;
        var data = await fetchProxyJson(
          ctx,
          "/api/nnyy/play?id=" + encodeURIComponent(id) + "&ep=" + encodeURIComponent(ep)
        );
        console.log("nnyy playback: ep=" + ep + " proxy lines=" + ((data && data.lines && data.lines.length) || 0));
        return (data && data.lines) || [];
      }
    }
  ]
});

function isCat(v) {
  return v === "dianying" || v === "dianshiju" || v === "zongyi" || v === "dongman";
}

function catParam(input) {
  var cat = input && input.params && input.params.cat;
  return isCat(cat) ? cat : "dianying";
}

function placeholderItems() {
  return [{
    ref: { source: "custom", id: "dianying:20199981", mediaType: "movie" },
    title: "流浪地球",
    subtitle: "电影 · 2019",
    genre: "电影",
    images: { poster: "https://nnyy.in/nnimg2/20199981.jpg" }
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
  console.log("nnyy proxy: " + url + " status=" + (res && res.status));
  if (!res || (res.status !== 200 && res.status !== 201)) {
    throw new ExtensionError({ code: "unavailable", message: "中转返回 " + (res ? res.status : "无响应"), retryable: true });
  }
  var data = res.data;
  if (typeof data === "string") {
    return JSON.parse(data);
  }
  return data;
}
