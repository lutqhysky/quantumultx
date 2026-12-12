// Conflux 扩展包：NJAV 查片 + 站内播放
// 数据与播放都来自 NJAV（njavtv.com，日本 AV 番号站，MissAV 姐妹
// 站）：最新、中文字幕、无码流出、FC2、今日热门、女优，搜索、
// 详情、站内 HLS。站方 Cloudflare 普通请求 403，走 VPS 中转
// conflux-javdb-proxy 真浏览器抓取解析；播放源 surrit.com 被 CF
// 硬拦机房 IP，中转线做不了，给手机直链（变体媒体列表排第一、
// 主列表第二，带 Referer），Conflux 只跟中转域名拿数据。
// v1.0.0（2026-12-12）：首版。实测依据：中文 /cn，分类 12 条/页、
// ?page=N 翻页（尾页恒 2000）；搜索 /cn/search/<词>（完整番号带
// 连字符站方 502，中转去连字符再搜）；女优 24 人/页，片单走站内
// 搜索。详情 /cn/<slug> 内嵌 packer 混淆串解 surrit uuid。
// 首页小组件 poster-grid 手机只显示 6 张是 Conflux 规则，看全部
// 走标题箭头全屏 list（headerIntent: "list" + list 扩展，顶部按
// 分类分段，往下滚自动翻页）；女优段是女优列表，条目
// intent: "list"、mediaType: "tv"，点进去看她的片单。
// ref 约定：{ source: "custom", id: "<slug>", mediaType: "movie" }
// 女优条目 ref id 是 "actor:<slug>|<名字>"。

definePackage({
  id: "conflux.njav",
  title: "NJAV",
  description: "NJAV 查片：最新、中文字幕、无码流出、FC2、今日热门、女优；点播走站内流（直链）。",
  version: "1.0.0",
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
      title: "NJAV 最新",
      template: "poster-grid",
      // 标题箭头打开全屏列表：App 拿这个 ref 在同源包里找 accepts 匹配
      // 且有 style 的 list 扩展（就是下面 id "main" 那个）。
      headerIntent: "list",
      ref: { source: "custom", id: "njav-list", mediaType: "movie" },
      params: [
        { name: "cat", title: "列表", type: "select", default: "new", options: [{ value: "new", title: "最新" }, { value: "zhongwen", title: "中文字幕" }, { value: "wuma", title: "无码流出" }, { value: "fc2", title: "FC2" }, { value: "hot", title: "今日热门" }, { value: "actors", title: "女优" }] }
      ],
      cache: { ttlSeconds: 300 },
      placeholderData: {
        items: [
          {
            ref: { source: "custom", id: "skmj-818", mediaType: "movie" },
            title: "SKMJ-818",
            subtitle: "最新",
            genre: "最新",
            images: { poster: "https://d.surrit.com/skmj-818/cover-t.jpg" }
          }
        ]
      },
      load: async function (ctx, input) {
        // 第一页已返回 12 条；带 page 再调是“展开全部”式的重复调用，
        // 回空避免重复条目（看全部走标题箭头的全屏 list）。
        if (input.page) {
          return { items: [] };
        }
        var cat = normalizeCat(input.params && input.params.cat);
        try {
          var data = await fetchProxyJson(ctx, "/api/njav/list?cat=" + encodeURIComponent(cat));
          if (data && data.items && data.items.length) {
            console.log("NJAV widget: proxy items=" + data.items.length);
            return { items: data.items };
          }
          console.log("NJAV widget: proxy 0 items");
        } catch (e) {
          console.log("NJAV widget: proxy failed: " + (e && e.message));
        }
        // 只显示占位这一条 = 取数据被拦或中转没通（跟 JavDB 扩展同一个信号约定）
        return { items: placeholderItems() };
      }
    },
    {
      type: "list",
      id: "main",
      title: "NJAV 列表",
      style: "grid",
      // movie 是分类/片单条目，tv 是女优条目（intent: "list" 点进来
      // 看片单）；App 按 accepts 找第一个匹配的 list，两个都接才不会漏。
      accepts: { sources: ["custom"], mediaTypes: ["movie", "tv"] },
      search: { id: "main" },
      cache: { ttlSeconds: 300 },
      tabs: async function (ctx, input) {
        // 从女优条目点进来：只有“全部作品”一段；从小组件标题进来：
        // 分类六段，默认段跟小组件实例参数走。
        if (isActorRef(input.ref)) {
          return { tabs: [{ id: "films", title: "全部作品" }], default: "films" };
        }
        return {
          tabs: [
            { id: "new", title: "最新" },
            { id: "zhongwen", title: "中文字幕" },
            { id: "wuma", title: "无码流出" },
            { id: "fc2", title: "FC2" },
            { id: "hot", title: "今日热门" },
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
          var actorSlug = splitRef(input.ref).slice("actor:".length);
          path = "/api/njav/actor?id=" + encodeURIComponent(actorSlug) + "&page=" + encodeURIComponent(page);
          label = "actor=" + actorSlug;
        } else {
          var cat = normalizeCat(input.tab || (input.params && input.params.cat));
          path = "/api/njav/list?cat=" + encodeURIComponent(cat) + "&page=" + encodeURIComponent(page);
          label = "cat=" + cat;
        }
        var data = await fetchProxyJson(ctx, path);
        var items = (data && data.items) || [];
        console.log("NJAV list: " + label + " page=" + page + " items=" + items.length + " hasNext=" + !!(data && data.hasNext));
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
      title: "NJAV 搜索",
      cache: { ttlSeconds: 3600 },
      search: async function (ctx, input) {
        var query = (input.query || "").trim();
        if (!query) {
          return { items: [] };
        }
        var data = await fetchProxyJson(ctx, "/api/njav/search?q=" + encodeURIComponent(query));
        console.log("NJAV search: proxy items=" + ((data && data.items && data.items.length) || 0));
        return { items: (data && data.items) || [] };
      }
    },
    {
      type: "detail",
      id: "main",
      title: "NJAV 详情",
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
        var data = await fetchProxyJson(ctx, "/api/njav/detail?id=" + encodeURIComponent(id));
        console.log("NJAV detail: proxy ok=" + !!(data && data.title));
        return data && data.title ? data : null;
      }
    },
    {
      type: "playback",
      id: "main",
      title: "NJAV 播放",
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
        // 中转返回直链双线（变体媒体列表在前、主列表在后），原样透传。
        var data = await fetchProxyJson(ctx, "/api/njav/play?id=" + encodeURIComponent(id));
        console.log("NJAV playback: proxy lines=" + ((data && data.lines && data.lines.length) || 0));
        return (data && data.lines) || [];
      }
    }
  ]
});

// ---------- 通用 ----------

function placeholderItems() {
  return [{
    ref: { source: "custom", id: "skmj-818", mediaType: "movie" },
    title: "SKMJ-818",
    subtitle: "最新",
    genre: "最新",
    images: { poster: "https://d.surrit.com/skmj-818/cover-t.jpg" }
  }];
}

// ref id 是 slug；女优条目 ref id 是 "actor:<slug>|<名字>"，
// 靠 actor: 前缀分流，splitRef 取 | 前那段。
function splitRef(ref) {
  var id = (ref && ref.id) || "";
  var idx = id.indexOf("|");
  return idx === -1 ? id : id.slice(0, idx);
}

function isActorRef(ref) {
  return !!ref && typeof ref.id === "string" && ref.id.indexOf("actor:") === 0;
}

// 分类取值跟中转对齐；认不出的值一律按最新。
var NJAV_CATS = ["new", "zhongwen", "wuma", "fc2", "hot", "actors"];
function normalizeCat(cat) {
  return NJAV_CATS.indexOf(cat) === -1 ? "new" : cat;
}

// VPS 中转代理：真浏览器抓页面解析成 JSON，播放给直链双线。
var PROXY_HOST = "conflux-javdb.lutqhysky.kdns.fr";

async function fetchProxyJson(ctx, path) {
  var url = "https://" + PROXY_HOST + path;
  var res = await ctx.http.get(url, {
    headers: { Accept: "application/json" },
    followRedirects: true,
    timeoutMs: 60000
  });
  console.log("NJAV proxy: " + url + " status=" + (res && res.status));
  if (!res || (res.status !== 200 && res.status !== 201)) {
    throw new ExtensionError({ code: "unavailable", message: "中转返回 " + (res ? res.status : "无响应"), retryable: true });
  }
  var data = res.data;
  if (typeof data === "string") {
    return JSON.parse(data);
  }
  return data;
}
