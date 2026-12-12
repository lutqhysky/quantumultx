// Conflux 扩展包：采集站合集（MacCMS 采集接口 17 站）
// 站源来自用户 TVBox 配置 clun.top/fun.json 的 type0/type1
// 共 39 站，2026-12-12 逐个实测收录 17 站（站清单在 VPS
// 中转侧，增删站不用重装）：精品/souav/大奶子/沙鱼/
// 奥斯卡/番号/辣椒/奶香/155/鸡坤/乐播/滴滴/玉兔/森林/
// 火速/嘿嘿（JSON）+ 大地（XML）。
// 小组件参数里选站（可加多个小组件各选一个站）；点标题进
// 全屏列表，顶部 tabs 是该站分类；搜索框是 17 站全站搜索。
// 播放双线：直链（.m3u8 结尾）在前、中转在后，中转线经
// 服务端深预检（主列表→变体→首分片），不过不出线。
// v1.0.0（2026-12-12）：首版。首页小组件 poster-grid 手机
// 只显示 6 张是 Conflux 规则，看全部走标题箭头全屏 list
// （headerIntent: "list" + list 扩展）。
// ref 约定：{ source: "custom", id: "<站id>:<vodId>",
// mediaType: "movie" | "tv"（多集时 tv，详情页选集） }

var CAIJI_SITE_OPTIONS = [
  { value: "jingpin", title: "精品" },
  { value: "souav", title: "souav" },
  { value: "danaizi", title: "大奶子" },
  { value: "shayu", title: "沙鱼" },
  { value: "aosika", title: "奥斯卡" },
  { value: "fanhao", title: "番号" },
  { value: "lajiao", title: "辣椒" },
  { value: "naixiang", title: "奶香" },
  { value: "s155", title: "155" },
  { value: "jikun", title: "鸡坤" },
  { value: "lebo", title: "乐播" },
  { value: "didi", title: "滴滴" },
  { value: "yutu", title: "玉兔" },
  { value: "senlin", title: "森林" },
  { value: "huosu", title: "火速" },
  { value: "heihei", title: "嘿嘿" },
  { value: "dadi", title: "大地" },
];

definePackage({
  id: "conflux.caiji",
  title: "采集站合集",
  description: "采集站合集：17 个 MacCMS 采集站（精品/番号/大地等），小组件选站、分类浏览、全站搜索、双线播放。",
  version: "1.0.0",
  icon: "https://conflux-javdb.lutqhysky.kdns.fr/icons/caiji.png",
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
      title: "采集站",
      template: "poster-grid",
      headerIntent: "list",
      ref: { source: "custom", id: "caiji-list", mediaType: "movie" },
      params: [
        { name: "site", title: "站点", type: "select", default: "jingpin", options: CAIJI_SITE_OPTIONS }
      ],
      cache: { ttlSeconds: 300 },
      placeholderData: {
        items: [
          {
            ref: { source: "custom", id: "jingpin:125946", mediaType: "tv" },
            title: "《都荒岛了还想道德绑架》",
            subtitle: "精品 · AI短剧",
            genre: "AI短剧",
            images: { poster: "https://98jpg1.vip/upload/vod/20261110-1/c04c6c3d0e3d902c0404970148253611.jpg" }
          }
        ]
      },
      load: async function (ctx, input) {
        if (input.page) {
          return { items: [] };
        }
        var site = siteParam(input);
        try {
          var data = await fetchProxyJson(
            ctx,
            "/api/caiji/list?site=" + encodeURIComponent(site) + "&page=1"
          );
          if (data && data.items && data.items.length) {
            console.log("caiji widget: site=" + site + " items=" + data.items.length);
            return { items: data.items };
          }
        } catch (e) {
          console.log("caiji widget: proxy failed: " + (e && e.message));
        }
        return { items: placeholderItems() };
      }
    },
    {
      type: "list",
      id: "main",
      title: "采集站列表",
      style: "grid",
      accepts: { sources: ["custom"], mediaTypes: ["movie", "tv"] },
      search: { id: "main" },
      cache: { ttlSeconds: 300 },
      tabs: async function (ctx, input) {
        var site = siteParam(input);
        try {
          var data = await fetchProxyJson(ctx, "/api/caiji/cats?site=" + encodeURIComponent(site));
          var cats = (data && data.cats) || [];
          if (cats.length) {
            return {
              tabs: cats.map(function (c) {
                return { id: c.id === "" ? "latest" : String(c.id), title: c.name };
              }),
              default: "latest"
            };
          }
        } catch (e) {
          console.log("caiji tabs: proxy failed: " + (e && e.message));
        }
        return { tabs: [{ id: "latest", title: "最新" }], default: "latest" };
      },
      load: async function (ctx, input) {
        var site = siteParam(input);
        var cat = input.tab && input.tab !== "latest" ? input.tab : "";
        var page = 1;
        if (input.page) {
          page = typeof input.page === "number" ? input.page : (input.page.page || 1);
        }
        var data = await fetchProxyJson(
          ctx,
          "/api/caiji/list?site=" + encodeURIComponent(site) +
            "&cat=" + encodeURIComponent(cat) +
            "&page=" + encodeURIComponent(page)
        );
        var items = (data && data.items) || [];
        console.log("caiji list: site=" + site + " cat=" + cat + " page=" + page + " items=" + items.length + " hasNext=" + !!(data && data.hasNext));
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
      title: "采集站全站搜索",
      cache: { ttlSeconds: 3600 },
      search: async function (ctx, input) {
        var query = (input.query || "").trim();
        if (!query) return { items: [] };
        var data = await fetchProxyJson(ctx, "/api/caiji/search?q=" + encodeURIComponent(query));
        var items = (data && data.items) || [];
        console.log("caiji search: q=" + query + " items=" + items.length);
        return { items: items };
      }
    },
    {
      type: "detail",
      id: "main",
      title: "采集站详情",
      accepts: { sources: ["custom"], mediaTypes: ["movie", "tv"] },
      cache: { ttlSeconds: 3600 },
      load: async function (ctx, input) {
        var id = splitRef(input.ref);
        if (!id || id === "caiji-list") {
          return null;
        }
        var data = await fetchProxyJson(ctx, "/api/caiji/detail?id=" + encodeURIComponent(id));
        console.log("caiji detail: proxy ok=" + !!(data && data.title));
        return data && data.title ? data : null;
      }
    },
    {
      type: "playback",
      id: "main",
      title: "采集站播放",
      accepts: { sources: ["custom"], mediaTypes: ["movie", "tv"] },
      cache: { ttlSeconds: 0 },
      sources: async function (ctx, input) {
        var id = splitRef(input.ref);
        if (!id || id === "caiji-list") {
          return [];
        }
        var ep = input.episode && input.episode > 0 ? input.episode : 1;
        var data = await fetchProxyJson(
          ctx,
          "/api/caiji/play?id=" + encodeURIComponent(id) + "&ep=" + encodeURIComponent(ep)
        );
        console.log("caiji playback: ep=" + ep + " proxy lines=" + ((data && data.lines && data.lines.length) || 0));
        return (data && data.lines) || [];
      }
    }
  ]
});

function siteParam(input) {
  var site = input && input.params && input.params.site;
  return typeof site === "string" && site ? site : "jingpin";
}

function placeholderItems() {
  return [{
    ref: { source: "custom", id: "jingpin:125946", mediaType: "tv" },
    title: "《都荒岛了还想道德绑架》",
    subtitle: "精品 · AI短剧",
    genre: "AI短剧",
    images: { poster: "https://98jpg1.vip/upload/vod/20261110-1/c04c6c3d0e3d902c0404970148253611.jpg" }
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
  console.log("caiji proxy: " + url + " status=" + (res && res.status));
  if (!res || (res.status !== 200 && res.status !== 201)) {
    throw new ExtensionError({ code: "unavailable", message: "中转返回 " + (res ? res.status : "无响应"), retryable: true });
  }
  var data = res.data;
  if (typeof data === "string") {
    return JSON.parse(data);
  }
  return data;
}
