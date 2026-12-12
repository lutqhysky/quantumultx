// Conflux 扩展包：LTX 资源库挑片 + 在线播放
// 数据来自 LTX 资源库（ltxlib.dpdns.org，8367 部番号片带评分，
// 本身是资源库不能在线看）：高分榜、女优片单，详情看评分/
// 片商/分类/中文字幕。点播放按番号走 Jable 线在线看（复用
// JavDB 扩展现成的播放逻辑，中转深预检）。站方数据接口有人机
// 验证，中转走真浏览器抓 SSR 页解析，Conflux 只跟中转域名说话。
// v1.0.0（2026-12-13）：首版。实测依据：首页 SSR 内嵌 JSON
// 高分榜前 60 条 + 48 位女优（带作品数/头像），女优页片单前
// 60 条，详情 /movie/<番号> 全字段；搜索按番号直达、按女优名
// 走片单（全站关键词搜索要过人机验证，服务器侧走不了）。
// 未成年标题与 VR 条目中转侧全滤。首页小组件 poster-grid
// 手机只显示 6 张是 Conflux 规则，看全部走标题箭头全屏 list
// （headerIntent: "list" + list 扩展，顶部高分榜/女优两段）。
// ref 约定：{ source: "custom", id: "<番号>", mediaType: "movie" }
// 女优条目 ref id 是 "actor:<名字>|<名字>"。

definePackage({
  id: "conflux.ltx",
  title: "LTX资源库",
  description: "LTX 资源库：高分榜、女优片单、评分分类；点播放走 Jable 线看全片。",
  version: "1.0.0",
  icon: "https://conflux-javdb.lutqhysky.kdns.fr/icons/ltx.png",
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
      id: "top",
      title: "LTX 高分榜",
      template: "poster-grid",
      // 标题箭头打开全屏列表：App 拿这个 ref 在同源包里找 accepts 匹配
      // 且有 style 的 list 扩展（就是下面 id "main" 那个）。
      headerIntent: "list",
      ref: { source: "custom", id: "ltx-list", mediaType: "movie" },
      params: [
        { name: "cat", title: "榜单", type: "select", default: "top", options: [{ value: "top", title: "高分榜" }, { value: "actors", title: "女优" }] }
      ],
      cache: { ttlSeconds: 300 },
      placeholderData: {
        items: [
          {
            ref: { source: "custom", id: "IPX-201", mediaType: "movie" },
            title: "IPX-201 姊姊刚到风俗店上班找我练洗泡泡浴 樱空桃",
            subtitle: "高分榜 · ★4.87 · 桜空もも",
            genre: "高分榜",
            images: { poster: "https://c0.jdbstatic.com/covers/nr/NRZn3.jpg" }
          }
        ]
      },
      load: async function (ctx, input) {
        // 第一页已返回 60 条；带 page 再调是“展开全部”式的重复调用，
        // 回空避免重复条目（看全部走标题箭头的全屏 list）。
        if (input.page) {
          return { items: [] };
        }
        var cat = normalizeCat(input.params && input.params.cat);
        try {
          var data = await fetchProxyJson(ctx, "/api/ltx/list?cat=" + encodeURIComponent(cat));
          if (data && data.items && data.items.length) {
            console.log("LTX widget: proxy items=" + data.items.length);
            return { items: data.items };
          }
          console.log("LTX widget: proxy 0 items");
        } catch (e) {
          console.log("LTX widget: proxy failed: " + (e && e.message));
        }
        // 只显示占位这一条 = 取数据被拦或中转没通（跟 JavDB 扩展同一个信号约定）
        return { items: placeholderItems() };
      }
    },
    {
      type: "list",
      id: "main",
      title: "LTX 资源库",
      style: "grid",
      // movie 是榜单/片单条目，tv 是女优条目（intent: "list" 点进来
      // 看片单）；App 按 accepts 找第一个匹配的 list，两个都接才不会漏。
      accepts: { sources: ["custom"], mediaTypes: ["movie", "tv"] },
      search: { id: "main" },
      cache: { ttlSeconds: 300 },
      tabs: async function (ctx, input) {
        // 从女优条目点进来：只有“全部作品”一段；从小组件标题进来：
        // 高分榜/女优两段，默认段跟小组件实例参数走。
        if (isActorRef(input.ref)) {
          return { tabs: [{ id: "films", title: "全部作品" }], default: "films" };
        }
        return {
          tabs: [
            { id: "top", title: "高分榜" },
            { id: "actors", title: "女优" }
          ],
          default: normalizeCat(input.params && input.params.cat)
        };
      },
      load: async function (ctx, input) {
        var path;
        var label;
        if (isActorRef(input.ref)) {
          var actorId = splitRef(input.ref);
          path = "/api/ltx/actor?id=" + encodeURIComponent(actorId);
          label = "actor=" + actorId;
        } else {
          var cat = normalizeCat(input.tab || (input.params && input.params.cat));
          path = "/api/ltx/list?cat=" + encodeURIComponent(cat);
          label = "cat=" + cat;
        }
        var data = await fetchProxyJson(ctx, path);
        var items = (data && data.items) || [];
        console.log("LTX list: " + label + " items=" + items.length);
        return { items: items };
      }
    },
    {
      type: "search",
      id: "main",
      title: "LTX 搜索",
      cache: { ttlSeconds: 3600 },
      search: async function (ctx, input) {
        var query = (input.query || "").trim();
        if (!query) {
          return { items: [] };
        }
        var data = await fetchProxyJson(ctx, "/api/ltx/search?q=" + encodeURIComponent(query));
        console.log("LTX search: proxy items=" + ((data && data.items && data.items.length) || 0));
        return { items: (data && data.items) || [] };
      }
    },
    {
      type: "detail",
      id: "main",
      title: "LTX 详情",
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
        var data = await fetchProxyJson(ctx, "/api/ltx/detail?id=" + encodeURIComponent(id));
        console.log("LTX detail: proxy ok=" + !!(data && data.title));
        return data && data.title ? data : null;
      }
    },
    {
      type: "playback",
      id: "main",
      title: "LTX 播放",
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
        var data = await fetchProxyJson(ctx, "/api/ltx/play?id=" + encodeURIComponent(id));
        console.log("LTX playback: proxy lines=" + ((data && data.lines && data.lines.length) || 0));
        return (data && data.lines) || [];
      }
    }
  ]
});

// ---------- 通用 ----------

function placeholderItems() {
  return [{
    ref: { source: "custom", id: "IPX-201", mediaType: "movie" },
    title: "IPX-201 姊姊刚到风俗店上班找我练洗泡泡浴 樱空桃",
    subtitle: "高分榜 · ★4.87 · 桜空もも",
    genre: "高分榜",
    images: { poster: "https://c0.jdbstatic.com/covers/nr/NRZn3.jpg" }
  }];
}

// ref id 是 "<番号>"；女优条目 ref id 是 "actor:<名字>|<名字>"，
// 靠 actor: 前缀分流，splitRef 取 | 前那段。
function splitRef(ref) {
  var id = (ref && ref.id) || "";
  var idx = id.indexOf("|");
  return idx === -1 ? id : id.slice(0, idx);
}

function isActorRef(ref) {
  return !!ref && typeof ref.id === "string" && ref.id.indexOf("actor:") === 0;
}

// 榜单取值跟中转对齐；认不出的值一律按高分榜。
var LTX_CATS = ["top", "actors"];
function normalizeCat(cat) {
  return LTX_CATS.indexOf(cat) === -1 ? "top" : cat;
}

// VPS 中转代理：真浏览器抓 SSR 页解析成 JSON，播放按番号走 Jable 中转线。
var PROXY_HOST = "conflux-javdb.lutqhysky.kdns.fr";

async function fetchProxyJson(ctx, path) {
  var url = "https://" + PROXY_HOST + path;
  var res = await ctx.http.get(url, {
    headers: { Accept: "application/json" },
    followRedirects: true,
    timeoutMs: 60000
  });
  console.log("LTX proxy: " + url + " status=" + (res && res.status));
  if (!res || (res.status !== 200 && res.status !== 201)) {
    throw new ExtensionError({ code: "unavailable", message: "中转返回 " + (res ? res.status : "无响应"), retryable: true });
  }
  var data = res.data;
  if (typeof data === "string") {
    return JSON.parse(data);
  }
  return data;
}
