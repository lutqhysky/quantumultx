// Conflux 扩展包：JavRanking 挑片榜单 + 磁力 + 在线播放
// 数据来自 JavRanking（javranking.cc/zh-hans，排行榜+磁力站，本身
// 不能看）：全站神作、本周热播、JAVDB TOP250、DMM 月榜、
// JavLibrary 月榜、女优战力，搜索、详情带磁力。点播放按番号走
// Jable 线在线看（复用 JavDB 扩展现成的播放逻辑，中转深预检）。
// 站方普通请求就能打开，仍走 VPS 中转 conflux-javdb-proxy 解析
// （广告卡中转侧滤掉），Conflux 只跟中转域名说话。
// v1.0.0（2026-12-12）：首版。实测依据：榜单 20 条/页、?page=N
// 翻页（全站神作 51 页、本周热播/JAVDB TOP250 各 13 页、月榜
// 6 页，月榜最新一期中转从索引页解析不写死）；详情
// /zh-hans/videos/<数字id>/ 带磁力列表；搜索走站方前端索引
// （67775 条，中转缓存本地搜）；女优战力条目 intent: "list"、
// mediaType: "tv"，点进去看她的片单。首页小组件 poster-grid
// 手机只显示 6 张是 Conflux 规则，看全部走标题箭头全屏 list
// （headerIntent: "list" + list 扩展，顶部按榜单分段）。
// ref 约定：{ source: "custom", id: "<数字id>|<番号>", mediaType: "movie" }
// 女优条目 ref id 是 "actor:<actor-id>|<名字>"。

definePackage({
  id: "conflux.javranking",
  title: "JavRanking",
  description: "JavRanking 挑片榜单：全站神作、TOP250、月榜、女优战力；详情带磁力。",
  version: "1.0.1",
  icon: "https://conflux-javdb.lutqhysky.kdns.fr/icons/javranking.png",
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
      id: "god",
      title: "JavRanking 神作",
      template: "poster-grid",
      // 标题箭头打开全屏列表：App 拿这个 ref 在同源包里找 accepts 匹配
      // 且有 style 的 list 扩展（就是下面 id "main" 那个）。
      headerIntent: "list",
      ref: { source: "custom", id: "javranking-list", mediaType: "movie" },
      params: [
        { name: "cat", title: "榜单", type: "select", default: "god", options: [{ value: "god", title: "全站神作" }, { value: "weekly", title: "本周热播" }, { value: "javdb250", title: "JAVDB TOP250" }, { value: "dmm", title: "DMM 月榜" }, { value: "javlibrary", title: "JavLibrary 月榜" }, { value: "actors", title: "女优战力" }] }
      ],
      cache: { ttlSeconds: 300 },
      placeholderData: {
        items: [
          {
            ref: { source: "custom", id: "3464|SNOS-334", mediaType: "movie" },
            title: "SNOS-334 最强颜值OL出差与最讨厌的中年上司同房…却在激烈性骚扰中堕落沉沦！濑户环奈",
            subtitle: "全站神作 · 2797分 · 濑户环奈",
            genre: "全站神作",
            images: { poster: "https://static.javranking.cc/video/cover/3464.webp" }
          }
        ]
      },
      load: async function (ctx, input) {
        // 第一页已返回 20 条；带 page 再调是“展开全部”式的重复调用，
        // 回空避免重复条目（看全部走标题箭头的全屏 list）。
        if (input.page) {
          return { items: [] };
        }
        var cat = normalizeCat(input.params && input.params.cat);
        try {
          var data = await fetchProxyJson(ctx, "/api/javranking/list?cat=" + encodeURIComponent(cat));
          if (data && data.items && data.items.length) {
            console.log("JavRanking widget: proxy items=" + data.items.length);
            return { items: data.items };
          }
          console.log("JavRanking widget: proxy 0 items");
        } catch (e) {
          console.log("JavRanking widget: proxy failed: " + (e && e.message));
        }
        // 只显示占位这一条 = 取数据被拦或中转没通（跟 JavDB 扩展同一个信号约定）
        return { items: placeholderItems() };
      }
    },
    {
      type: "list",
      id: "main",
      title: "JavRanking 榜单",
      style: "grid",
      // movie 是榜单/片单条目，tv 是女优条目（intent: "list" 点进来
      // 看片单）；App 按 accepts 找第一个匹配的 list，两个都接才不会漏。
      accepts: { sources: ["custom"], mediaTypes: ["movie", "tv"] },
      search: { id: "main" },
      cache: { ttlSeconds: 300 },
      tabs: async function (ctx, input) {
        // 从女优条目点进来：只有“全部作品”一段；从小组件标题进来：
        // 榜单六段，默认段跟小组件实例参数走。
        if (isActorRef(input.ref)) {
          return { tabs: [{ id: "films", title: "全部作品" }], default: "films" };
        }
        return {
          tabs: [
            { id: "god", title: "全站神作" },
            { id: "weekly", title: "本周热播" },
            { id: "javdb250", title: "JAVDB TOP250" },
            { id: "dmm", title: "DMM 月榜" },
            { id: "javlibrary", title: "JavLibrary 月榜" },
            { id: "actors", title: "女优战力" }
          ],
          default: normalizeCat(input.params && input.params.cat)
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
          path = "/api/javranking/actor?id=" + encodeURIComponent(actorId) + "&page=" + encodeURIComponent(page);
          label = "actor=" + actorId;
        } else {
          var cat = normalizeCat(input.tab || (input.params && input.params.cat));
          path = "/api/javranking/list?cat=" + encodeURIComponent(cat) + "&page=" + encodeURIComponent(page);
          label = "cat=" + cat;
        }
        var data = await fetchProxyJson(ctx, path);
        var items = (data && data.items) || [];
        console.log("JavRanking list: " + label + " page=" + page + " items=" + items.length + " hasNext=" + !!(data && data.hasNext));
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
      title: "JavRanking 搜索",
      cache: { ttlSeconds: 3600 },
      search: async function (ctx, input) {
        var query = (input.query || "").trim();
        if (!query) {
          return { items: [] };
        }
        var data = await fetchProxyJson(ctx, "/api/javranking/search?q=" + encodeURIComponent(query));
        console.log("JavRanking search: proxy items=" + ((data && data.items && data.items.length) || 0));
        return { items: (data && data.items) || [] };
      }
    },
    {
      type: "detail",
      id: "main",
      title: "JavRanking 详情",
      accepts: { sources: ["custom"], mediaTypes: ["movie"] },
      cache: { ttlSeconds: 60 },
      load: async function (ctx, input) {
        // 女优条目没有详情页（点开走 list 看片单），别拿 actor: id 去查详情。
        if (isActorRef(input.ref)) {
          return null;
        }
        var id = (input.ref && input.ref.id) || "";
        if (!id) {
          return null;
        }
        var data = await fetchProxyJson(ctx, "/api/javranking/detail?id=" + encodeURIComponent(id));
        console.log("JavRanking detail: proxy ok=" + !!(data && data.title));
        return data && data.title ? data : null;
      }
    },
    {
      type: "playback",
      id: "main",
      title: "JavRanking 播放",
      accepts: { sources: ["custom"], mediaTypes: ["movie"] },
      cache: { ttlSeconds: 0 },
      sources: async function (ctx, input) {
        if (isActorRef(input.ref)) {
          return [];
        }
        var id = (input.ref && input.ref.id) || "";
        if (!id) {
          return [];
        }
        // 中转按番号走 Jable 线深预检，返回中转线，原样透传。
        var data = await fetchProxyJson(ctx, "/api/javranking/play?id=" + encodeURIComponent(id));
        console.log("JavRanking playback: proxy lines=" + ((data && data.lines && data.lines.length) || 0));
        return (data && data.lines) || [];
      }
    }
  ]
});

// ---------- 通用 ----------

function placeholderItems() {
  return [{
    ref: { source: "custom", id: "3464|SNOS-334", mediaType: "movie" },
    title: "SNOS-334 最强颜值OL出差与最讨厌的中年上司同房…却在激烈性骚扰中堕落沉沦！濑户环奈",
    subtitle: "全站神作 · 2797分 · 濑户环奈",
    genre: "全站神作",
    images: { poster: "https://static.javranking.cc/video/cover/3464.webp" }
  }];
}

// ref id 是 "<数字id>|<番号>"；女优条目 ref id 是
// "actor:<actor-id>|<名字>"，靠 actor: 前缀分流，splitRef 取 | 前那段。
function splitRef(ref) {
  var id = (ref && ref.id) || "";
  var idx = id.indexOf("|");
  return idx === -1 ? id : id.slice(0, idx);
}

function isActorRef(ref) {
  return !!ref && typeof ref.id === "string" && ref.id.indexOf("actor:") === 0;
}

// 榜单取值跟中转对齐；认不出的值一律按全站神作。
var JAVRANKING_CATS = ["god", "weekly", "javdb250", "dmm", "javlibrary", "actors"];
function normalizeCat(cat) {
  return JAVRANKING_CATS.indexOf(cat) === -1 ? "god" : cat;
}

// VPS 中转代理：抓页面解析成 JSON，播放按番号走 Jable 中转线。
var PROXY_HOST = "conflux-javdb.lutqhysky.kdns.fr";

async function fetchProxyJson(ctx, path) {
  var url = "https://" + PROXY_HOST + path;
  var res = await ctx.http.get(url, {
    headers: { Accept: "application/json" },
    followRedirects: true,
    timeoutMs: 60000
  });
  console.log("JavRanking proxy: " + url + " status=" + (res && res.status));
  if (!res || (res.status !== 200 && res.status !== 201)) {
    throw new ExtensionError({ code: "unavailable", message: "中转返回 " + (res ? res.status : "无响应"), retryable: true });
  }
  var data = res.data;
  if (typeof data === "string") {
    return JSON.parse(data);
  }
  return data;
}
