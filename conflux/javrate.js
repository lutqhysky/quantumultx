// Conflux 扩展包：Javrate 查片 + 站内播放
// 数据与播放都来自 Javrate（javrate.com）：最新更新列表、搜索、详情、
// 站内签名 HLS（720p/1080p 两档）。普通请求会被 Javrate 拦（列表 000、
// 详情 403），所以跟 JavDB 扩展一样走 VPS 中转 conflux-javdb-proxy：
// 中转用真浏览器抓页面解析成 JSON，播放线路也改写成 HLS 中转地址，
// Conflux 只跟中转域名说话，不直连 Javrate。
// v1.1.0（2026-12-11）：首页小组件加全屏列表入口，分段按站方顶部分类。
//   Dashboard 只展示模板能容纳的前几条（poster-grid 手机两行 6 张），
//   数据本身有 60 条；看全部走 widget 标题箭头打开全屏 list——
//   widget 声明 headerIntent: "list" + ref，包里加 type: "list" 扩展
//   （style: "grid" 海报墙，search 指向同包搜索）。list 顶部按站方分类
//   分段：最新更新/無碼A片/日本A片/國產成人/中文字幕/無碼破解/AV女優，
//   默认段跟小组件实例的 sort 参数走（旧的本日優選/最多人看已去掉，
//   实例里存着旧值时按最新更新处理）。小组件参数也是同一套分类。
//   分页实测：各分类都有第二页（最新更新共 2 页，分类几十到上千页），
//   中转 /api/javrate/list?cat=&page= 返回 hasNext，list 往下滚自动翻页。
//   AV女優段是女優列表，条目 intent: "list"、mediaType: "tv"（不显示
//   播放按钮），点进去还是这个 list 扩展（按 ref 的 actor: 前缀分流）
//   显示她的片单，同样能翻页；list 的 accepts 因此同时接 movie 和 tv。
// v1.0.0（2026-12-11）：首版。实测依据（PPPE-461）：
//   列表 https://www.javrate.com/movie/new 60 条；搜索 /search/<关键词>；
//   详情 /movie/detail/<uuid>.html；播放经详情 JSON-LD 的 embedUrl 到
//   /player 页取 signedUrl，变体/分片必须带 token 查询串，中转已处理。
// ref 约定：{ source: "custom", id: "<详情 uuid>|<番号>", mediaType: "movie" }

definePackage({
  id: "conflux.javrate",
  title: "Javrate",
  description: "Javrate 鉴黄师：最新、中文字幕、无码破解、女优片单；点播看高清流。",
  version: "1.1.1",
  icon: "https://conflux-javdb.lutqhysky.kdns.fr/icons/javrate.png",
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
      id: "new",
      title: "Javrate 最新",
      template: "poster-grid",
      // 标题箭头打开全屏列表：App 拿这个 ref 在同源包里找 accepts 匹配
      // 且有 style 的 list 扩展（就是下面 id "main" 那个）。
      headerIntent: "list",
      ref: { source: "custom", id: "javrate-list", mediaType: "movie" },
      params: [
        { name: "sort", title: "列表", type: "select", default: "new", options: [{ value: "new", title: "最新更新" }, { value: "uncensored", title: "無碼A片" }, { value: "censored", title: "日本A片" }, { value: "chinese", title: "國產成人" }, { value: "subtitle", title: "中文字幕" }, { value: "demosaic", title: "無碼破解" }, { value: "actor", title: "AV女優" }] }
      ],
      cache: { ttlSeconds: 300 },
      placeholderData: {
        items: [
          {
            ref: { source: "custom", id: "b7de6eb8-7831-439a-ad7d-443a85c28a8e|PPPE-461", mediaType: "movie" },
            title: "PPPE-461 巨乳女社團經理被輪姦幹到精子逆流 體育名校合宿的暗黑面 絕倫部員狂亂16連射 ~ 楪可憐",
            subtitle: "無碼·中字 · 楪可憐",
            rating: 4.3,
            genre: "無碼·中字",
            images: { poster: "https://picture.avking.xyz/compressed/20261211/20261211022544416416_14623_thumbnail.webp" }
          }
        ]
      },
      load: async function (ctx, input) {
        // 第一页已返回全部 60 条；带 page 再调是“展开全部”式的重复调用，
        // 回空避免重复条目（看全部走标题箭头的全屏 list）。
        if (input.page) {
          return { items: [] };
        }
        var sort = normalizeCat(input.params && input.params.sort);
        try {
          var data = await fetchProxyJson(ctx, "/api/javrate/list?cat=" + encodeURIComponent(sort));
          if (data && data.items && data.items.length) {
            console.log("Javrate widget: proxy items=" + data.items.length);
            return { items: data.items };
          }
          console.log("Javrate widget: proxy 0 items");
        } catch (e) {
          console.log("Javrate widget: proxy failed: " + (e && e.message));
        }
        // 只显示占位这一条 = 取数据被拦或中转没通（跟 JavDB 扩展同一个信号约定）
        return { items: placeholderItems() };
      }
    },
    {
      type: "list",
      id: "main",
      title: "Javrate 列表",
      style: "grid",
      // movie 是分类/片单条目，tv 是 AV女優条目（intent: "list" 点进来
      // 看片单）；App 按 accepts 找第一个匹配的 list，两个都接才不会漏。
      accepts: { sources: ["custom"], mediaTypes: ["movie", "tv"] },
      search: { id: "main" },
      cache: { ttlSeconds: 300 },
      tabs: async function (ctx, input) {
        // 从女優条目点进来：只有“全部作品”一段；从小组件标题进来：
        // 站方分类七段，默认段跟小组件实例参数走。
        if (isActorRef(input.ref)) {
          return { tabs: [{ id: "films", title: "全部作品" }], default: "films" };
        }
        return {
          tabs: [
            { id: "new", title: "最新更新" },
            { id: "uncensored", title: "無碼A片" },
            { id: "censored", title: "日本A片" },
            { id: "chinese", title: "國產成人" },
            { id: "subtitle", title: "中文字幕" },
            { id: "demosaic", title: "無碼破解" },
            { id: "actor", title: "AV女優" }
          ],
          default: normalizeCat(input.params && input.params.sort)
        };
      },
      load: async function (ctx, input) {
        var page = 1;
        if (input.page) {
          page = typeof input.page === "number" ? input.page : (input.page.page || 1);
        }
        var path;
        var label;
        if (isActorRef(input.ref)) {
          var actorId = splitRef(input.ref).slice("actor:".length);
          path = "/api/javrate/actor?id=" + encodeURIComponent(actorId) + "&page=" + encodeURIComponent(page);
          label = "actor=" + actorId;
        } else {
          var cat = normalizeCat(input.tab || (input.params && input.params.sort));
          path = "/api/javrate/list?cat=" + encodeURIComponent(cat) + "&page=" + encodeURIComponent(page);
          label = "cat=" + cat;
        }
        var data = await fetchProxyJson(ctx, path);
        var items = (data && data.items) || [];
        console.log("Javrate list: " + label + " page=" + page + " items=" + items.length + " hasNext=" + !!(data && data.hasNext));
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
      title: "Javrate 搜索",
      cache: { ttlSeconds: 3600 },
      search: async function (ctx, input) {
        var query = (input.query || "").trim();
        if (!query) {
          return { items: [] };
        }
        var data = await fetchProxyJson(ctx, "/api/javrate/search?q=" + encodeURIComponent(query));
        console.log("Javrate search: proxy items=" + ((data && data.items && data.items.length) || 0));
        return { items: (data && data.items) || [] };
      }
    },
    {
      type: "detail",
      id: "main",
      title: "Javrate 详情",
      accepts: { sources: ["custom"], mediaTypes: ["movie"] },
      cache: { ttlSeconds: 60 },
      load: async function (ctx, input) {
        // 女優条目没有详情页（点开走 list 看片单），别拿 actor: id 去查详情。
        if (isActorRef(input.ref)) {
          return null;
        }
        var uuid = splitRef(input.ref);
        if (!uuid) {
          return null;
        }
        var data = await fetchProxyJson(ctx, "/api/javrate/detail?id=" + encodeURIComponent(uuid));
        console.log("Javrate detail: proxy ok=" + !!(data && data.title));
        return data && data.title ? data : null;
      }
    },
    {
      type: "playback",
      id: "main",
      title: "Javrate 播放",
      accepts: { sources: ["custom"], mediaTypes: ["movie"] },
      cache: { ttlSeconds: 0 },
      sources: async function (ctx, input) {
        if (isActorRef(input.ref)) {
          return [];
        }
        var uuid = splitRef(input.ref);
        if (!uuid) {
          return [];
        }
        // 中转返回的线路已经是 HLS 中转地址，原样透传，不再改写。
        var data = await fetchProxyJson(ctx, "/api/javrate/play?id=" + encodeURIComponent(uuid));
        console.log("Javrate playback: proxy lines=" + ((data && data.lines && data.lines.length) || 0));
        return (data && data.lines) || [];
      }
    }
  ]
});

// ---------- 通用 ----------

function placeholderItems() {
  return [{
    ref: { source: "custom", id: "b7de6eb8-7831-439a-ad7d-443a85c28a8e|PPPE-461", mediaType: "movie" },
    title: "PPPE-461 巨乳女社團經理被輪姦幹到精子逆流 體育名校合宿的暗黑面 絕倫部員狂亂16連射 ~ 楪可憐",
    subtitle: "無碼·中字 · 楪可憐",
    rating: 4.3,
    genre: "無碼·中字",
    images: { poster: "https://picture.avking.xyz/compressed/20261211/20261211022544416416_14623_thumbnail.webp" }
  }];
}

// ref id 是 "<详情 uuid>|<番号>"，详情/播放只用 uuid 那段。
// 女優条目 ref id 是 "actor:<data-actress-id>|<名字>"，靠 actor: 前缀分流。
function splitRef(ref) {
  var id = (ref && ref.id) || "";
  var idx = id.indexOf("|");
  return idx === -1 ? id : id.slice(0, idx);
}

function isActorRef(ref) {
  return !!ref && typeof ref.id === "string" && ref.id.indexOf("actor:") === 0;
}

// 分类取值跟站方顶部分类对齐；旧实例存的 pick/hot 已去掉，一律按最新更新。
var JAVRATE_CATS = ["new", "uncensored", "censored", "chinese", "subtitle", "demosaic", "actor"];
function normalizeCat(cat) {
  return JAVRATE_CATS.indexOf(cat) === -1 ? "new" : cat;
}

// VPS 中转代理：用真浏览器抓页面再返回干净 JSON，Conflux 直接抓会被拦。
var PROXY_HOST = "conflux-javdb.lutqhysky.kdns.fr";

async function fetchProxyJson(ctx, path) {
  var url = "https://" + PROXY_HOST + path;
  var res = await ctx.http.get(url, {
    headers: { Accept: "application/json" },
    followRedirects: true,
    timeoutMs: 60000
  });
  console.log("Javrate proxy: " + url + " status=" + (res && res.status));
  if (!res || (res.status !== 200 && res.status !== 201)) {
    throw new ExtensionError({ code: "unavailable", message: "中转返回 " + (res ? res.status : "无响应"), retryable: true });
  }
  var data = res.data;
  if (typeof data === "string") {
    return JSON.parse(data);
  }
  return data;
}
