// Conflux 扩展包：xHubJAV
// 数据来自 xHubJAV（xhubjav.com）：日本 AV 约 3.4 万部，
// 最新、热门、高评分、巨乳、中出、人妻、熟女、剧情，
// 搜索可搜番号/女优。站方自家播放器是 doodstream 嵌入，
// 在机房 IP 上被 Cloudflare 拦，服务器侧挖不到流，播放按
// 番号走多源补线（Jable/MissAVt 全长 + 预览兜底，同 MythAV）。
// Conflux 只跟中转域名说话。
// v1.0.0（2026-12-15）：首版。实测依据：普通请求可抓（最新/
// 热门/高评分/类型/搜索/详情 200，VPS 同样 200），分类
// 24 条/页（最新共 1416 页），分页 ?page=N，搜索 /search?q=
// （40 条，精确番号跳详情），详情带番号/片商/厂牌/导演/
// 发行日/女优/标签/时长。首页小组件 poster-grid 手机只显示
// 6 张是 Conflux 规则，看全部走标题箭头全屏 list
// （headerIntent: "list" + list 扩展，grid 样式，八段分类）。
// ref 约定：{ source: "custom", id: "<番号小写 slug>", mediaType: "movie" }

definePackage({
  id: "conflux.xhubjav",
  title: "xHubJAV",
  description: "xHubJAV：最新、热门、高评分、巨乳、人妻、熟女、剧情；搜番号，点播放看全片。",
  version: "1.0.0",
  icon: "https://conflux-javdb.lutqhysky.kdns.fr/icons/xhubjav.png",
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
      id: "main",
      title: "xHubJAV",
      template: "poster-grid",
      // 标题箭头打开全屏列表：App 拿这个 ref 在同源包里找 accepts 匹配
      // 且有 style 的 list 扩展（就是下面 id "main" 那个）。
      headerIntent: "list",
      ref: { source: "custom", id: "xhubjav-list", mediaType: "movie" },
      params: [
        {
          name: "cat", title: "分类", type: "select", default: "latest",
          options: [
            { value: "latest", title: "最新" },
            { value: "popular", title: "热门" },
            { value: "top", title: "高评分" },
            { value: "bust", title: "巨乳" },
            { value: "creampie", title: "中出" },
            { value: "wife", title: "人妻" },
            { value: "mature", title: "熟女" },
            { value: "drama", title: "剧情" }
          ]
        }
      ],
      cache: { ttlSeconds: 300 },
      placeholderData: {
        items: [
          {
            ref: { source: "custom", id: "snos-307", mediaType: "movie" },
            title: "SNOS-307",
            subtitle: "最新",
            genre: "最新",
            images: { poster: "https://conflux-javdb.lutqhysky.kdns.fr/icons/xhubjav.png" }
          }
        ]
      },
      load: async function (ctx, input) {
        // 第一页已返回整页条目；带 page 再调是“展开全部”式的重复调用，
        // 回空避免重复条目（看全部走标题箭头的全屏 list）。
        if (input.page) {
          return { items: [] };
        }
        var cat = normalizeCat(input.params && input.params.cat);
        try {
          var data = await fetchProxyJson(ctx, "/api/xhubjav/list?cat=" + encodeURIComponent(cat));
          if (data && data.items && data.items.length) {
            console.log("xhubjav widget: proxy items=" + data.items.length);
            return { items: data.items };
          }
          console.log("xhubjav widget: proxy 0 items");
        } catch (e) {
          console.log("xhubjav widget: proxy failed: " + (e && e.message));
        }
        // 只显示占位这一个 = 取数据被拦或中转没通（跟 JavDB 扩展同一个信号约定）
        return { items: placeholderItems() };
      }
    },
    {
      type: "list",
      id: "main",
      title: "xHubJAV",
      style: "grid",
      accepts: { sources: ["custom"], mediaTypes: ["movie"] },
      search: { id: "main" },
      cache: { ttlSeconds: 300 },
      tabs: async function (ctx, input) {
        return {
          tabs: XHUBJAV_CAT_OPTIONS.map(function (c) {
            return { id: c.value, title: c.title };
          }),
          default: normalizeCat(input.params && input.params.cat)
        };
      },
      load: async function (ctx, input) {
        var cat = normalizeCat(input.tab || (input.params && input.params.cat));
        var page = 1;
        if (input.page) {
          page = typeof input.page === "number" ? input.page : (input.page.page || 1);
        }
        var data = await fetchProxyJson(
          ctx,
          "/api/xhubjav/list?cat=" + encodeURIComponent(cat) +
            "&page=" + encodeURIComponent(page)
        );
        var items = (data && data.items) || [];
        console.log("xhubjav list: cat=" + cat + " page=" + page + " items=" + items.length + " hasNext=" + !!(data && data.hasNext));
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
      title: "xHubJAV 搜索",
      cache: { ttlSeconds: 3600 },
      search: async function (ctx, input) {
        var query = (input.query || "").trim();
        if (!query) {
          return { items: [] };
        }
        var data = await fetchProxyJson(ctx, "/api/xhubjav/search?q=" + encodeURIComponent(query));
        console.log("xhubjav search: proxy items=" + ((data && data.items && data.items.length) || 0));
        return { items: (data && data.items) || [] };
      }
    },
    {
      type: "detail",
      id: "main",
      title: "xHubJAV 详情",
      accepts: { sources: ["custom"], mediaTypes: ["movie"] },
      cache: { ttlSeconds: 60 },
      load: async function (ctx, input) {
        var id = (input.ref && input.ref.id) || "";
        if (!id || id === "xhubjav-list") {
          return null;
        }
        var data = await fetchProxyJson(ctx, "/api/xhubjav/detail?id=" + encodeURIComponent(id));
        console.log("xhubjav detail: proxy ok=" + !!(data && data.title));
        return data && data.title ? data : null;
      }
    },
    {
      type: "playback",
      id: "main",
      title: "xHubJAV 播放",
      accepts: { sources: ["custom"], mediaTypes: ["movie"] },
      cache: { ttlSeconds: 0 },
      sources: async function (ctx, input) {
        var id = (input.ref && input.ref.id) || "";
        if (!id || id === "xhubjav-list") {
          return [];
        }
        // 中转按番号多源补线深预检，返回线路原样透传。
        var data = await fetchProxyJson(ctx, "/api/xhubjav/play?id=" + encodeURIComponent(id));
        console.log("xhubjav playback: proxy lines=" + ((data && data.lines && data.lines.length) || 0));
        return (data && data.lines) || [];
      }
    }
  ]
});

// ---------- 通用 ----------

function placeholderItems() {
  return [{
    ref: { source: "custom", id: "snos-307", mediaType: "movie" },
    title: "SNOS-307",
    subtitle: "最新",
    genre: "最新",
    images: { poster: "https://conflux-javdb.lutqhysky.kdns.fr/icons/xhubjav.png" }
  }];
}

// 分类取值跟中转对齐；认不出的值一律按最新。
var XHUBJAV_CAT_OPTIONS = [
  { value: "latest", title: "最新" },
  { value: "popular", title: "热门" },
  { value: "top", title: "高评分" },
  { value: "bust", title: "巨乳" },
  { value: "creampie", title: "中出" },
  { value: "wife", title: "人妻" },
  { value: "mature", title: "熟女" },
  { value: "drama", title: "剧情" }
];
function normalizeCat(cat) {
  for (var i = 0; i < XHUBJAV_CAT_OPTIONS.length; i++) {
    if (XHUBJAV_CAT_OPTIONS[i].value === cat) return cat;
  }
  return "latest";
}

// VPS 中转代理：现抓站方页面解析成 JSON，播放按番号多源补线。
var PROXY_HOST = "conflux-javdb.lutqhysky.kdns.fr";

async function fetchProxyJson(ctx, path) {
  var url = "https://" + PROXY_HOST + path;
  var res = await ctx.http.get(url, {
    headers: { Accept: "application/json" },
    followRedirects: true,
    timeoutMs: 60000
  });
  console.log("xhubjav proxy: " + url + " status=" + (res && res.status));
  if (!res || (res.status !== 200 && res.status !== 201)) {
    throw new ExtensionError({ code: "unavailable", message: "中转返回 " + (res ? res.status : "无响应"), retryable: true });
  }
  var data = res.data;
  if (typeof data === "string") {
    return JSON.parse(data);
  }
  return data;
}
