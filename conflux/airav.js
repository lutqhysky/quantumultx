// Conflux 扩展包：AirAV 瘋AV 查片 + 站内播放
// 数据与播放都来自 AirAV（airav.io/cn，繁体番号站简体版）：
// 最新、今日热门、中文、巨乳、人妻、女优，搜索、详情、站内
// HLS。站方 Cloudflare 普通请求 403，列表/搜索/详情走 VPS
// 中转 conflux-javdb-proxy 的真浏览器抓取；播放内嵌 iiooxx
// m3u8，直链用 vipair8 国内镜像、另给 HLS 中转线并做深预检，
// Conflux 只跟中转域名说话。未成年相关标题中转全滤。
// v1.0.0（2026-12-12）：首版。实测依据：列表 /cn/list?sort=2
// 最新发行 6568 页、sort=3 今日热门，标签 /cn/tag?id=58 中文
// 869 页、id=1 巨乳、id=9 人妻，均 60 条/页，翻页 idx=N；
// 搜索 /cn/search_result?kw=<词>；女优 /cn/actors 24 人/页共
// 1480 页，片单 /cn/actor?id=<数字> 12 条/页。详情
// /cn/video?hid=<hid> og 元数据，播放器内嵌 m3u8（媒体列表、
// .ts 分片、h264+aac）。首页小组件 poster-grid 手机只显示
// 6 张是 Conflux 规则，看全部走标题箭头全屏 list
// （headerIntent: "list" + list 扩展，顶部按分类分段，往下滚
// 自动翻页）；女优段是女优列表，条目 intent: "list"、
// mediaType: "tv"，点进去看她的片单。
// ref 约定：{ source: "custom", id: "<hid>", mediaType: "movie" }
// 女优条目 ref id 是 "actor:<数字id>|<名字>"。

definePackage({
  id: "conflux.airav",
  title: "AirAV 瘋AV",
  description: "AirAV 瘋AV：最新、今日热门、中文、巨乳、人妻、女优；默认全长线。",
  version: "1.0.1",
  icon: "https://conflux-javdb.lutqhysky.kdns.fr/icons/airav.png",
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
      title: "AirAV 最新",
      template: "poster-grid",
      // 标题箭头打开全屏列表：App 拿这个 ref 在同源包里找 accepts 匹配
      // 且有 style 的 list 扩展（就是下面 id "main" 那个）。
      headerIntent: "list",
      ref: { source: "custom", id: "airav-list", mediaType: "movie" },
      params: [
        { name: "cat", title: "列表", type: "select", default: "latest", options: [{ value: "latest", title: "最新" }, { value: "hot", title: "今日热门" }, { value: "zhongwen", title: "中文" }, { value: "juru", title: "巨乳" }, { value: "renqi", title: "人妻" }, { value: "actors", title: "女优" }] }
      ],
      cache: { ttlSeconds: 300 },
      placeholderData: {
        items: [
          {
            ref: { source: "custom", id: "QC-BT-4757787", mediaType: "movie" },
            title: "JIMMY-015 好寂寞喔…就算上了天国也要幸福喔 你留下来的可爱男友,就由我接收了。 樱木渚",
            subtitle: "最新",
            genre: "最新",
            images: { poster: "https://airav.io/storage/cover/big/QC-BT-4757787.jpg" }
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
          var data = await fetchProxyJson(ctx, "/api/airav/list?cat=" + encodeURIComponent(cat));
          if (data && data.items && data.items.length) {
            console.log("AirAV widget: proxy items=" + data.items.length);
            return { items: data.items };
          }
          console.log("AirAV widget: proxy 0 items");
        } catch (e) {
          console.log("AirAV widget: proxy failed: " + (e && e.message));
        }
        // 只显示占位这一条 = 取数据被拦或中转没通（跟 JavDB 扩展同一个信号约定）
        return { items: placeholderItems() };
      }
    },
    {
      type: "list",
      id: "main",
      title: "AirAV 列表",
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
            { id: "latest", title: "最新" },
            { id: "hot", title: "今日热门" },
            { id: "zhongwen", title: "中文" },
            { id: "juru", title: "巨乳" },
            { id: "renqi", title: "人妻" },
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
          var actorId = splitRef(input.ref).slice("actor:".length);
          path = "/api/airav/actor?id=" + encodeURIComponent(actorId) + "&page=" + encodeURIComponent(page);
          label = "actor=" + actorId;
        } else {
          var cat = normalizeCat(input.tab || (input.params && input.params.cat));
          path = "/api/airav/list?cat=" + encodeURIComponent(cat) + "&page=" + encodeURIComponent(page);
          label = "cat=" + cat;
        }
        var data = await fetchProxyJson(ctx, path);
        var items = (data && data.items) || [];
        console.log("AirAV list: " + label + " page=" + page + " items=" + items.length + " hasNext=" + !!(data && data.hasNext));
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
      title: "AirAV 搜索",
      cache: { ttlSeconds: 3600 },
      search: async function (ctx, input) {
        var query = (input.query || "").trim();
        if (!query) {
          return { items: [] };
        }
        var data = await fetchProxyJson(ctx, "/api/airav/search?q=" + encodeURIComponent(query));
        console.log("AirAV search: proxy items=" + ((data && data.items && data.items.length) || 0));
        return { items: (data && data.items) || [] };
      }
    },
    {
      type: "detail",
      id: "main",
      title: "AirAV 详情",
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
        var data = await fetchProxyJson(ctx, "/api/airav/detail?id=" + encodeURIComponent(id));
        console.log("AirAV detail: proxy ok=" + !!(data && data.title));
        return data && data.title ? data : null;
      }
    },
    {
      type: "playback",
      id: "main",
      title: "AirAV 播放",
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
        // 中转返回直链（vipair8 国内镜像）+ HLS 中转线，原样透传。
        var data = await fetchProxyJson(ctx, "/api/airav/play?id=" + encodeURIComponent(id));
        console.log("AirAV playback: proxy lines=" + ((data && data.lines && data.lines.length) || 0));
        return (data && data.lines) || [];
      }
    }
  ]
});

// ---------- 通用 ----------

function placeholderItems() {
  return [{
    ref: { source: "custom", id: "QC-BT-4757787", mediaType: "movie" },
    title: "JIMMY-015 好寂寞喔…就算上了天国也要幸福喔 你留下来的可爱男友,就由我接收了。 樱木渚",
    subtitle: "最新",
    genre: "最新",
    images: { poster: "https://airav.io/storage/cover/big/QC-BT-4757787.jpg" }
  }];
}

// ref id 是 hid；女优条目 ref id 是 "actor:<数字id>|<名字>"，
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
var AIRAV_CATS = ["latest", "hot", "zhongwen", "juru", "renqi", "actors"];
function normalizeCat(cat) {
  return AIRAV_CATS.indexOf(cat) === -1 ? "latest" : cat;
}

// VPS 中转代理：真浏览器抓页面解析成 JSON，播放给直链 + HLS 中转双线。
var PROXY_HOST = "conflux-javdb.lutqhysky.kdns.fr";

async function fetchProxyJson(ctx, path) {
  var url = "https://" + PROXY_HOST + path;
  var res = await ctx.http.get(url, {
    headers: { Accept: "application/json" },
    followRedirects: true,
    timeoutMs: 60000
  });
  console.log("AirAV proxy: " + url + " status=" + (res && res.status));
  if (!res || (res.status !== 200 && res.status !== 201)) {
    throw new ExtensionError({ code: "unavailable", message: "中转返回 " + (res ? res.status : "无响应"), retryable: true });
  }
  var data = res.data;
  if (typeof data === "string") {
    return JSON.parse(data);
  }
  return data;
}
