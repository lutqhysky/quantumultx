// Conflux 扩展包：二矿动漫查剧 + 选集播放
// 数据来自二矿动漫（www.2rk.cc，动漫剧集站）：推荐、全部、热血、
// 战斗、搞笑、治愈、悬疑、科幻，搜索、详情选集。站方普通请求就能
// 打开，但仍走 VPS 中转 conflux-javdb-proxy 抓站解析（普通请求优先、
// 真浏览器兜底），扩展只跟中转域名说话；播放线路是站方 m3u8 直链
// （排第一）+ 中转 HLS 线（排第二），由中转深预检后返回。
// v1.0.0（2026-12-11）：首版。实测依据：首页正在热映+推荐动漫，
// 全部 /all?p=N（10 条/页、共 177 部 18 页），标签分类走
// /search?w=<标签>&p=N，搜索同形态；详情 /detail/<slug>?id=<集>
// 带选集，播放 m3u8 直接在详情页 HTML 里（媒体列表、AES-128 key
// 在 /saber，分片同目录，无 Referer 也能取）。条目 mediaType 用 tv，
// 详情页选集后按集取线路。首页小组件 poster-grid 手机只显示 6 张是
// Conflux 规则，看全部走标题箭头全屏 list（headerIntent: "list" +
// list 扩展，顶部按分类分段，往下滚自动翻页）。
// ref 约定：{ source: "custom", id: "<slug>", mediaType: "tv" }

definePackage({
  id: "conflux.2rk",
  title: "二矿动漫",
  description: "二矿动漫：推荐、全部、热血、战斗、搞笑、治愈、悬疑、科幻。",
  version: "1.0.1",
  icon: "https://conflux-javdb.lutqhysky.kdns.fr/icons/2rk.png",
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
      title: "二矿动漫",
      template: "poster-grid",
      // 标题箭头打开全屏列表：App 拿这个 ref 在同源包里找 accepts 匹配
      // 且有 style 的 list 扩展（就是下面 id "main" 那个）。
      headerIntent: "list",
      ref: { source: "custom", id: "2rk-list", mediaType: "tv" },
      params: [
        { name: "cat", title: "列表", type: "select", default: "home", options: [{ value: "home", title: "推荐" }, { value: "all", title: "全部" }, { value: "hotblood", title: "热血" }, { value: "fight", title: "战斗" }, { value: "funny", title: "搞笑" }, { value: "heal", title: "治愈" }, { value: "suspense", title: "悬疑" }, { value: "scifi", title: "科幻" }] }
      ],
      cache: { ttlSeconds: 300 },
      placeholderData: {
        items: [
          {
            ref: { source: "custom", id: "000huifushushidecqrs", mediaType: "tv" },
            title: "回复术士的重启人生",
            subtitle: "推荐 · 12集 · 已完结",
            genre: "推荐",
            images: { poster: "https://www.2rk.cc/video/000huifushushidecqrs/index.webp" }
          }
        ]
      },
      load: async function (ctx, input) {
        // 第一页已返回整页；带 page 再调是“展开全部”式的重复调用，
        // 回空避免重复条目（看全部走标题箭头的全屏 list）。
        if (input.page) {
          return { items: [] };
        }
        var cat = normalizeCat(input.params && input.params.cat);
        try {
          var data = await fetchProxyJson(ctx, "/api/2rk/list?cat=" + encodeURIComponent(cat));
          if (data && data.items && data.items.length) {
            console.log("2rk widget: proxy items=" + data.items.length);
            return { items: data.items };
          }
          console.log("2rk widget: proxy 0 items");
        } catch (e) {
          console.log("2rk widget: proxy failed: " + (e && e.message));
        }
        // 只显示占位这一条 = 取数据被拦或中转没通（跟 JavDB 扩展同一个信号约定）
        return { items: placeholderItems() };
      }
    },
    {
      type: "list",
      id: "main",
      title: "二矿动漫列表",
      style: "grid",
      accepts: { sources: ["custom"], mediaTypes: ["tv"] },
      search: { id: "main" },
      cache: { ttlSeconds: 300 },
      tabs: async function (ctx, input) {
        return {
          tabs: [
            { id: "home", title: "推荐" },
            { id: "all", title: "全部" },
            { id: "hotblood", title: "热血" },
            { id: "fight", title: "战斗" },
            { id: "funny", title: "搞笑" },
            { id: "heal", title: "治愈" },
            { id: "suspense", title: "悬疑" },
            { id: "scifi", title: "科幻" }
          ],
          default: normalizeCat(input.params && input.params.cat)
        };
      },
      load: async function (ctx, input) {
        var page = 1;
        if (input.page) {
          page = typeof input.page === "number" ? input.page : (input.page.page || 1);
        }
        var cat = normalizeCat(input.tab || (input.params && input.params.cat));
        var data = await fetchProxyJson(
          ctx,
          "/api/2rk/list?cat=" + encodeURIComponent(cat) + "&page=" + encodeURIComponent(page)
        );
        var items = (data && data.items) || [];
        console.log("2rk list: cat=" + cat + " page=" + page + " items=" + items.length + " hasNext=" + !!(data && data.hasNext));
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
      title: "二矿动漫搜索",
      cache: { ttlSeconds: 3600 },
      search: async function (ctx, input) {
        var query = (input.query || "").trim();
        if (!query) {
          return { items: [] };
        }
        var page = 1;
        if (input.page) {
          page = typeof input.page === "number" ? input.page : (input.page.page || 1);
        }
        var data = await fetchProxyJson(
          ctx,
          "/api/2rk/search?q=" + encodeURIComponent(query) + "&page=" + encodeURIComponent(page)
        );
        var items = (data && data.items) || [];
        console.log("2rk search: proxy items=" + items.length + " page=" + page);
        var out = { items: items };
        if (data && data.hasNext) {
          out.next = { type: "page", page: page + 1 };
        }
        return out;
      }
    },
    {
      type: "detail",
      id: "main",
      title: "二矿动漫详情",
      accepts: { sources: ["custom"], mediaTypes: ["tv"] },
      cache: { ttlSeconds: 3600 },
      load: async function (ctx, input) {
        var id = splitRef(input.ref);
        if (!id || id === "2rk-list") {
          return null;
        }
        var data = await fetchProxyJson(ctx, "/api/2rk/detail?id=" + encodeURIComponent(id));
        console.log("2rk detail: proxy ok=" + !!(data && data.title) + " episodes=" + ((data && data.episodes && data.episodes.length) || 0));
        return data && data.title ? data : null;
      }
    },
    {
      type: "playback",
      id: "main",
      title: "二矿动漫播放",
      accepts: { sources: ["custom"], mediaTypes: ["tv"] },
      cache: { ttlSeconds: 0 },
      sources: async function (ctx, input) {
        var id = splitRef(input.ref);
        if (!id || id === "2rk-list") {
          return [];
        }
        // 详情页选集后 App 带 season/episode 进来；没选集默认第 1 集。
        var ep = input.episode && input.episode > 0 ? input.episode : 1;
        var data = await fetchProxyJson(
          ctx,
          "/api/2rk/play?id=" + encodeURIComponent(id) + "&ep=" + encodeURIComponent(ep)
        );
        console.log("2rk playback: ep=" + ep + " proxy lines=" + ((data && data.lines && data.lines.length) || 0));
        return (data && data.lines) || [];
      }
    }
  ]
});

// ---------- 通用 ----------

function placeholderItems() {
  return [{
    ref: { source: "custom", id: "000huifushushidecqrs", mediaType: "tv" },
    title: "回复术士的重启人生",
    subtitle: "推荐 · 12集 · 已完结",
    genre: "推荐",
    images: { poster: "https://www.2rk.cc/video/000huifushushidecqrs/index.webp" }
  }];
}

// ref id 是 slug。
function splitRef(ref) {
  var id = (ref && ref.id) || "";
  var idx = id.indexOf("|");
  return idx === -1 ? id : id.slice(0, idx);
}

// 分类取值跟中转 RK_CATS 对齐；认不出的值一律按推荐。
var RK_CATS = ["home", "all", "hotblood", "fight", "funny", "heal", "suspense", "scifi"];
function normalizeCat(cat) {
  return RK_CATS.indexOf(cat) === -1 ? "home" : cat;
}

// VPS 中转代理：抓页面解析成 JSON，播放双线（直链+中转 HLS）深预检后返回。
var PROXY_HOST = "conflux-javdb.lutqhysky.kdns.fr";

async function fetchProxyJson(ctx, path) {
  var url = "https://" + PROXY_HOST + path;
  var res = await ctx.http.get(url, {
    headers: { Accept: "application/json" },
    followRedirects: true,
    timeoutMs: 60000
  });
  console.log("2rk proxy: " + url + " status=" + (res && res.status));
  if (!res || (res.status !== 200 && res.status !== 201)) {
    throw new ExtensionError({ code: "unavailable", message: "中转返回 " + (res ? res.status : "无响应"), retryable: true });
  }
  var data = res.data;
  if (typeof data === "string") {
    return JSON.parse(data);
  }
  return data;
}
