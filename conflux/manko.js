// Conflux 扩展包：Manko
// 数据来自 Manko（manko.fun）：日本 AV 站，最新、热门、
// 高评分、字幕、有码、无码、FC2、流出、无码破解、巨乳、
// 中出、人妻，搜索可搜番号/女优名。站方自家源可用：
// 详情嵌入播放器给全长 m3u8（480p/720p，分片伪装扩展
// 名），中转深预检后只给中转线；番号片并行多源补线，
// 全长线在前、自家线随后、10 分钟预览兜底最后。Conflux
// 只跟中转域名说话。
// v1.0.0（2026-12-19）：首版。实测依据：站方 API
// （klan6.shop/swx/movie/search|detail，data 为 base91
// 编码 JSON）普通请求可抓，24 条/页带 total，搜索
// keyword 番号/actor 女优名两路。播放实测 SSIS-703：
// 自家源 480p、7630 秒全长、h264+aac 双轨；FC2 首条
// 自家源 720p。
// 首页小组件 poster-grid 手机只显示 6 张是 Conflux 规则，
// 看全部走标题箭头全屏 list（headerIntent: "list" + list
// 扩展，grid 样式，十二段分类）。未成年指向、肛门相关、
// VR 条目全滤。
// ref 约定：{ source: "custom", id: "<24位hex>", mediaType: "movie" }

definePackage({
  id: "conflux.manko",
  title: "Manko",
  description: "Manko：最新、热门、高评分、字幕、有码、无码、FC2、巨乳；搜番号，点播放看全片。",
  version: "1.0.0",
  icon: "https://conflux-javdb.lutqhysky.kdns.fr/icons/manko.png",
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
      title: "Manko",
      template: "poster-grid",
      // 标题箭头打开全屏列表：App 拿这个 ref 在同源包里找 accepts 匹配
      // 且有 style 的 list 扩展（就是下面 id "main" 那个）。
      headerIntent: "list",
      ref: { source: "custom", id: "manko-list", mediaType: "movie" },
      params: [
        {
          name: "cat", title: "分类", type: "select", default: "latest",
          options: [
            { value: "latest", title: "最新" },
            { value: "popular", title: "热门" },
            { value: "top", title: "高评分" },
            { value: "subtitle", title: "字幕" },
            { value: "censored", title: "有码" },
            { value: "uncensored", title: "无码" },
            { value: "fc2", title: "FC2" },
            { value: "leaked", title: "流出" },
            { value: "nomosaic", title: "无码破解" },
            { value: "bust", title: "巨乳" },
            { value: "creampie", title: "中出" },
            { value: "married", title: "人妻" }
          ]
        }
      ],
      cache: { ttlSeconds: 300 },
      placeholderData: {
        items: [
          {
            ref: { source: "custom", id: "644bb0e7e610f5f8ab3ecbd3", mediaType: "movie" },
            title: "Manko",
            subtitle: "最新",
            genre: "最新",
            images: { poster: "https://conflux-javdb.lutqhysky.kdns.fr/icons/manko.png" }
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
          var data = await fetchProxyJson(ctx, "/api/manko/list?cat=" + encodeURIComponent(cat));
          if (data && data.items && data.items.length) {
            console.log("manko widget: proxy items=" + data.items.length);
            return { items: data.items };
          }
          console.log("manko widget: proxy 0 items");
        } catch (e) {
          console.log("manko widget: proxy failed: " + (e && e.message));
        }
        // 只显示占位这一个 = 取数据被拦或中转没通（跟 JavDB 扩展同一个信号约定）
        return { items: placeholderItems() };
      }
    },
    {
      type: "list",
      id: "main",
      title: "Manko",
      style: "grid",
      accepts: { sources: ["custom"], mediaTypes: ["movie"] },
      search: { id: "main" },
      cache: { ttlSeconds: 300 },
      tabs: async function (ctx, input) {
        return {
          tabs: MANKO_CAT_OPTIONS.map(function (c) {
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
          "/api/manko/list?cat=" + encodeURIComponent(cat) +
            "&page=" + encodeURIComponent(page)
        );
        var items = (data && data.items) || [];
        console.log("manko list: cat=" + cat + " page=" + page + " items=" + items.length + " hasNext=" + !!(data && data.hasNext));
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
      title: "Manko 搜索",
      cache: { ttlSeconds: 3600 },
      search: async function (ctx, input) {
        var query = (input.query || "").trim();
        if (!query) {
          return { items: [] };
        }
        var data = await fetchProxyJson(ctx, "/api/manko/search?q=" + encodeURIComponent(query));
        console.log("manko search: proxy items=" + ((data && data.items && data.items.length) || 0));
        return { items: (data && data.items) || [] };
      }
    },
    {
      type: "detail",
      id: "main",
      title: "Manko 详情",
      accepts: { sources: ["custom"], mediaTypes: ["movie"] },
      cache: { ttlSeconds: 60 },
      load: async function (ctx, input) {
        var id = (input.ref && input.ref.id) || "";
        if (!id || id === "manko-list") {
          return null;
        }
        var data = await fetchProxyJson(ctx, "/api/manko/detail?id=" + encodeURIComponent(id));
        console.log("manko detail: proxy ok=" + !!(data && data.title));
        return data && data.title ? data : null;
      }
    },
    {
      type: "playback",
      id: "main",
      title: "Manko 播放",
      accepts: { sources: ["custom"], mediaTypes: ["movie"] },
      cache: { ttlSeconds: 0 },
      sources: async function (ctx, input) {
        var id = (input.ref && input.ref.id) || "";
        if (!id || id === "manko-list") {
          return [];
        }
        // 中转解析自家源+番号补线深预检，返回线路原样透传。
        var data = await fetchProxyJson(ctx, "/api/manko/play?id=" + encodeURIComponent(id));
        console.log("manko playback: proxy lines=" + ((data && data.lines && data.lines.length) || 0));
        return (data && data.lines) || [];
      }
    }
  ]
});

// ---------- 通用 ----------

function placeholderItems() {
  return [{
    ref: { source: "custom", id: "644bb0e7e610f5f8ab3ecbd3", mediaType: "movie" },
    title: "Manko",
    subtitle: "最新",
    genre: "最新",
    images: { poster: "https://conflux-javdb.lutqhysky.kdns.fr/icons/manko.png" }
  }];
}

// 分类取值跟中转对齐；认不出的值一律按最新。
var MANKO_CAT_OPTIONS = [
  { value: "latest", title: "最新" },
  { value: "popular", title: "热门" },
  { value: "top", title: "高评分" },
  { value: "subtitle", title: "字幕" },
  { value: "censored", title: "有码" },
  { value: "uncensored", title: "无码" },
  { value: "fc2", title: "FC2" },
  { value: "leaked", title: "流出" },
  { value: "nomosaic", title: "无码破解" },
  { value: "bust", title: "巨乳" },
  { value: "creampie", title: "中出" },
  { value: "married", title: "人妻" }
];
function normalizeCat(cat) {
  for (var i = 0; i < MANKO_CAT_OPTIONS.length; i++) {
    if (MANKO_CAT_OPTIONS[i].value === cat) return cat;
  }
  return "latest";
}

// VPS 中转代理：现抓站方 API 解析成 JSON，播放解析自家源+补线。
var PROXY_HOST = "conflux-javdb.lutqhysky.kdns.fr";

async function fetchProxyJson(ctx, path) {
  var url = "https://" + PROXY_HOST + path;
  var res = await ctx.http.get(url, {
    headers: { Accept: "application/json" },
    followRedirects: true,
    timeoutMs: 60000
  });
  console.log("manko proxy: " + url + " status=" + (res && res.status));
  if (!res || (res.status !== 200 && res.status !== 201)) {
    throw new ExtensionError({ code: "unavailable", message: "中转返回 " + (res ? res.status : "无响应"), retryable: true });
  }
  var data = res.data;
  if (typeof data === "string") {
    return JSON.parse(data);
  }
  return data;
}
