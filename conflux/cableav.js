// Conflux 扩展包：CableAV 查片 + 站内播放
// 数据与播放都来自 CableAV（cableav.video，国产片站）：最近更新、
// AV大全、探花、国内片商、自拍流出、网红直播、OnlyFans、女优，
// 搜索、详情、站内 HLS。站方普通请求就能打开，但仍走 VPS 中转
// conflux-javdb-proxy（普通请求优先、真浏览器兜底，播放线路改写成
// HLS 中转地址并做深预检），Conflux 只跟中转域名说话。
// v1.0.0（2026-12-11）：首版。实测依据：分类 /t/<分类> 36 条/页、
// ?page=N 翻页（最近更新共 3 页）；搜索 /search?q=；详情 /v/<数字 id>，
// 播放经详情页 player?video=/play/...m3u8，key/分片带 auth_key
// （约 1 天有效），中转已处理。首页小组件 poster-grid 手机只显示
// 6 张是 Conflux 规则，看全部走标题箭头全屏 list（headerIntent: "list"
// + list 扩展，顶部按站方分类分段，往下滚自动翻页）；女优段是女优
// 列表，条目 intent: "list"、mediaType: "tv"，点进去看她的片单。
// ref 约定：{ source: "custom", id: "<详情数字 id>", mediaType: "movie" }
// 女优条目 ref id 是 "actor:<名字>|<名字>"。

definePackage({
  id: "conflux.cableav",
  title: "CableAV",
  description: "CableAV：探花、国产片商、自拍流出、网红直播、OnlyFans、女优。",
  version: "1.0.1",
  icon: "https://conflux-javdb.lutqhysky.kdns.fr/icons/cableav.png",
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
      id: "latest",
      title: "CableAV 最新",
      template: "poster-grid",
      // 标题箭头打开全屏列表：App 拿这个 ref 在同源包里找 accepts 匹配
      // 且有 style 的 list 扩展（就是下面 id "main" 那个）。
      headerIntent: "list",
      ref: { source: "custom", id: "cableav-list", mediaType: "movie" },
      params: [
        { name: "cat", title: "列表", type: "select", default: "latest", options: [{ value: "latest", title: "最近更新" }, { value: "av", title: "AV大全" }, { value: "tanhua", title: "探花" }, { value: "studio", title: "国内片商" }, { value: "selfie", title: "自拍流出" }, { value: "live", title: "网红直播" }, { value: "onlyfans", title: "OnlyFans" }, { value: "actors", title: "女优" }] }
      ],
      cache: { ttlSeconds: 300 },
      placeholderData: {
        items: [
          {
            ref: { source: "custom", id: "206407", mediaType: "movie" },
            title: "PPPE-465 随叫随到帮你的巨乳肉便器情人 体液横飞的不伦交尾",
            subtitle: "日本有码 · 2:37:20",
            genre: "日本有码",
            images: { poster: "https://cableav.video/uploads/27/32a1bdea37a45726db6ec7e0f611e8d1.webp" }
          }
        ]
      },
      load: async function (ctx, input) {
        // 第一页已返回 36 条；带 page 再调是“展开全部”式的重复调用，
        // 回空避免重复条目（看全部走标题箭头的全屏 list）。
        if (input.page) {
          return { items: [] };
        }
        var cat = normalizeCat(input.params && input.params.cat);
        try {
          var data = await fetchProxyJson(ctx, "/api/cableav/list?cat=" + encodeURIComponent(cat));
          if (data && data.items && data.items.length) {
            console.log("CableAV widget: proxy items=" + data.items.length);
            return { items: data.items };
          }
          console.log("CableAV widget: proxy 0 items");
        } catch (e) {
          console.log("CableAV widget: proxy failed: " + (e && e.message));
        }
        // 只显示占位这一条 = 取数据被拦或中转没通（跟 JavDB 扩展同一个信号约定）
        return { items: placeholderItems() };
      }
    },
    {
      type: "list",
      id: "main",
      title: "CableAV 列表",
      style: "grid",
      // movie 是分类/片单条目，tv 是女优条目（intent: "list" 点进来
      // 看片单）；App 按 accepts 找第一个匹配的 list，两个都接才不会漏。
      accepts: { sources: ["custom"], mediaTypes: ["movie", "tv"] },
      search: { id: "main" },
      cache: { ttlSeconds: 300 },
      tabs: async function (ctx, input) {
        // 从女优条目点进来：只有“全部作品”一段；从小组件标题进来：
        // 站方分类八段，默认段跟小组件实例参数走。
        if (isActorRef(input.ref)) {
          return { tabs: [{ id: "films", title: "全部作品" }], default: "films" };
        }
        return {
          tabs: [
            { id: "latest", title: "最近更新" },
            { id: "av", title: "AV大全" },
            { id: "tanhua", title: "探花" },
            { id: "studio", title: "国内片商" },
            { id: "selfie", title: "自拍流出" },
            { id: "live", title: "网红直播" },
            { id: "onlyfans", title: "OnlyFans" },
            { id: "actors", title: "女优" }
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
          var actorName = splitRef(input.ref).slice("actor:".length);
          path = "/api/cableav/actor?id=" + encodeURIComponent(actorName) + "&page=" + encodeURIComponent(page);
          label = "actor=" + actorName;
        } else {
          var cat = normalizeCat(input.tab || (input.params && input.params.cat));
          path = "/api/cableav/list?cat=" + encodeURIComponent(cat) + "&page=" + encodeURIComponent(page);
          label = "cat=" + cat;
        }
        var data = await fetchProxyJson(ctx, path);
        var items = (data && data.items) || [];
        console.log("CableAV list: " + label + " page=" + page + " items=" + items.length + " hasNext=" + !!(data && data.hasNext));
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
      title: "CableAV 搜索",
      cache: { ttlSeconds: 3600 },
      search: async function (ctx, input) {
        var query = (input.query || "").trim();
        if (!query) {
          return { items: [] };
        }
        var data = await fetchProxyJson(ctx, "/api/cableav/search?q=" + encodeURIComponent(query));
        console.log("CableAV search: proxy items=" + ((data && data.items && data.items.length) || 0));
        return { items: (data && data.items) || [] };
      }
    },
    {
      type: "detail",
      id: "main",
      title: "CableAV 详情",
      accepts: { sources: ["custom"], mediaTypes: ["movie"] },
      cache: { ttlSeconds: 60 },
      load: async function (ctx, input) {
        // 女优条目没有详情页（点开走 list 看片单），别拿 actor: id 去查详情。
        if (isActorRef(input.ref)) {
          return null;
        }
        var id = splitRef(input.ref);
        if (!id) {
          return null;
        }
        var data = await fetchProxyJson(ctx, "/api/cableav/detail?id=" + encodeURIComponent(id));
        console.log("CableAV detail: proxy ok=" + !!(data && data.title));
        return data && data.title ? data : null;
      }
    },
    {
      type: "playback",
      id: "main",
      title: "CableAV 播放",
      accepts: { sources: ["custom"], mediaTypes: ["movie"] },
      cache: { ttlSeconds: 0 },
      sources: async function (ctx, input) {
        if (isActorRef(input.ref)) {
          return [];
        }
        var id = splitRef(input.ref);
        if (!id) {
          return [];
        }
        // 中转返回的线路已经是 HLS 中转地址，原样透传，不再改写。
        var data = await fetchProxyJson(ctx, "/api/cableav/play?id=" + encodeURIComponent(id));
        console.log("CableAV playback: proxy lines=" + ((data && data.lines && data.lines.length) || 0));
        return (data && data.lines) || [];
      }
    }
  ]
});

// ---------- 通用 ----------

function placeholderItems() {
  return [{
    ref: { source: "custom", id: "206407", mediaType: "movie" },
    title: "PPPE-465 随叫随到帮你的巨乳肉便器情人 体液横飞的不伦交尾",
    subtitle: "日本有码 · 2:37:20",
    genre: "日本有码",
    images: { poster: "https://cableav.video/uploads/27/32a1bdea37a45726db6ec7e0f611e8d1.webp" }
  }];
}

// ref id 是详情数字 id；女优条目 ref id 是 "actor:<名字>|<名字>"，
// 靠 actor: 前缀分流，splitRef 取 | 前那段。
function splitRef(ref) {
  var id = (ref && ref.id) || "";
  var idx = id.indexOf("|");
  return idx === -1 ? id : id.slice(0, idx);
}

function isActorRef(ref) {
  return !!ref && typeof ref.id === "string" && ref.id.indexOf("actor:") === 0;
}

// 分类取值跟站方导航对齐；认不出的值一律按最近更新。
var CABLE_CATS = ["latest", "av", "tanhua", "studio", "selfie", "live", "onlyfans", "actors"];
function normalizeCat(cat) {
  return CABLE_CATS.indexOf(cat) === -1 ? "latest" : cat;
}

// VPS 中转代理：抓页面解析成 JSON，播放线路改写成 HLS 中转地址。
var PROXY_HOST = "conflux-javdb.lutqhysky.kdns.fr";

async function fetchProxyJson(ctx, path) {
  var url = "https://" + PROXY_HOST + path;
  var res = await ctx.http.get(url, {
    headers: { Accept: "application/json" },
    followRedirects: true,
    timeoutMs: 60000
  });
  console.log("CableAV proxy: " + url + " status=" + (res && res.status));
  if (!res || (res.status !== 200 && res.status !== 201)) {
    throw new ExtensionError({ code: "unavailable", message: "中转返回 " + (res ? res.status : "无响应"), retryable: true });
  }
  var data = res.data;
  if (typeof data === "string") {
    return JSON.parse(data);
  }
  return data;
}
