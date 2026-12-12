// Conflux 扩展包：4K影视（4kvm.tv）
// 影视站：电影/电视剧/动漫，筛选页 30 条/页，搜索 /search?q=，
// 详情选集，播放接口签名由中转现抓站方 WASM 生成，未登录
// 1080p 线免费（4K 线 VIP 锁定不给），双线直链在前、中转
// 在后（分片 PNG 头伪装 TS 时中转剥头线排第一）。数据与
// 播放都走 VPS 中转（conflux-javdb.lutqhysky.kdns.fr 的
// /api/4kvm/*）。
// v1.0.0（2026-12-12）：首版。首页小组件 poster-grid 手机
// 只显示 6 张是 Conflux 规则，看全部走标题箭头全屏 list
// （headerIntent: "list" + list 扩展，tabs 三分类）。
// ref 约定：{ source: "custom", id: "<play slug>",
// mediaType: "movie" | "tv"（多集时 tv，详情页选集） }

var KVM_CAT_OPTIONS = [
  { value: "movie", title: "电影" },
  { value: "tv", title: "电视剧" },
  { value: "anime", title: "动漫" }
];

definePackage({
  id: "conflux.4kvm",
  title: "4K影视",
  description: "4K影视：电影、电视剧、动漫；搜索选集，1080p 双线播放。",
  version: "1.0.0",
  icon: "https://conflux-javdb.lutqhysky.kdns.fr/icons/4kvm.png",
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
      title: "4K影视",
      template: "poster-grid",
      headerIntent: "list",
      ref: { source: "custom", id: "4kvm-list", mediaType: "movie" },
      params: [
        { name: "cat", title: "分类", type: "select", default: "movie", options: KVM_CAT_OPTIONS }
      ],
      cache: { ttlSeconds: 300 },
      placeholderData: {
        items: [
          {
            ref: { source: "custom", id: "ch2mo68f3", mediaType: "movie" },
            title: "流浪地球",
            subtitle: "电影 · 2019",
            genre: "电影",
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
            "/api/4kvm/list?cat=" + encodeURIComponent(cat) + "&page=1"
          );
          if (data && data.items && data.items.length) {
            console.log("4kvm widget: cat=" + cat + " items=" + data.items.length);
            return { items: data.items };
          }
        } catch (e) {
          console.log("4kvm widget: proxy failed: " + (e && e.message));
        }
        return { items: placeholderItems() };
      }
    },
    {
      type: "list",
      id: "main",
      title: "4K影视列表",
      style: "grid",
      accepts: { sources: ["custom"], mediaTypes: ["movie", "tv"] },
      search: { id: "main" },
      cache: { ttlSeconds: 300 },
      tabs: async function (ctx, input) {
        return {
          tabs: KVM_CAT_OPTIONS.map(function (c) {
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
          "/api/4kvm/list?cat=" + encodeURIComponent(cat) +
            "&page=" + encodeURIComponent(page)
        );
        var items = (data && data.items) || [];
        console.log("4kvm list: cat=" + cat + " page=" + page + " items=" + items.length + " hasNext=" + !!(data && data.hasNext));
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
      title: "4K影视搜索",
      cache: { ttlSeconds: 3600 },
      search: async function (ctx, input) {
        var query = (input.query || "").trim();
        if (!query) return { items: [] };
        var data = await fetchProxyJson(ctx, "/api/4kvm/search?q=" + encodeURIComponent(query));
        var items = (data && data.items) || [];
        console.log("4kvm search: q=" + query + " items=" + items.length);
        return { items: items };
      }
    },
    {
      type: "detail",
      id: "main",
      title: "4K影视详情",
      accepts: { sources: ["custom"], mediaTypes: ["movie", "tv"] },
      cache: { ttlSeconds: 3600 },
      load: async function (ctx, input) {
        var id = splitRef(input.ref);
        if (!id || id === "4kvm-list") {
          return null;
        }
        var data = await fetchProxyJson(ctx, "/api/4kvm/detail?id=" + encodeURIComponent(id));
        console.log("4kvm detail: proxy ok=" + !!(data && data.title));
        return data && data.title ? data : null;
      }
    },
    {
      type: "playback",
      id: "main",
      title: "4K影视播放",
      accepts: { sources: ["custom"], mediaTypes: ["movie", "tv"] },
      cache: { ttlSeconds: 0 },
      sources: async function (ctx, input) {
        var id = splitRef(input.ref);
        if (!id || id === "4kvm-list") {
          return [];
        }
        var ep = input.episode && input.episode > 0 ? input.episode : 1;
        var data = await fetchProxyJson(
          ctx,
          "/api/4kvm/play?id=" + encodeURIComponent(id) + "&ep=" + encodeURIComponent(ep)
        );
        console.log("4kvm playback: ep=" + ep + " proxy lines=" + ((data && data.lines && data.lines.length) || 0));
        return (data && data.lines) || [];
      }
    }
  ]
});

function isCat(v) {
  return v === "movie" || v === "tv" || v === "anime";
}

function catParam(input) {
  var cat = input && input.params && input.params.cat;
  return isCat(cat) ? cat : "movie";
}

function placeholderItems() {
  return [{
    ref: { source: "custom", id: "ch2mo68f3", mediaType: "movie" },
    title: "流浪地球",
    subtitle: "电影 · 2019",
    genre: "电影",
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
  console.log("4kvm proxy: " + url + " status=" + (res && res.status));
  if (!res || (res.status !== 200 && res.status !== 201)) {
    throw new ExtensionError({ code: "unavailable", message: "中转返回 " + (res ? res.status : "无响应"), retryable: true });
  }
  var data = res.data;
  if (typeof data === "string") {
    return JSON.parse(data);
  }
  return data;
}
