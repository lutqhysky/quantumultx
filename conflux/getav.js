// Conflux 扩展包：GetAV
// 数据来自 GetAV（getav.co）：日本 AV 站，最新、热门、
// 无码、字幕、4K、巨乳、中出、人妻、剧情、黑丝，
// 搜索可搜番号/关键词。站方自家源可用：全长 HLS
// （无码破解 1080p 等多档清晰度），中转深预检后只给
// 中转线（直链是 index.txt 伪装且要 Referer，真机
// 播不了）。Conflux 只跟中转域名说话。
// v1.0.0（2026-12-21）：首版。实测依据：Cloudflare 拦
// 普通请求，列表/搜索/详情/播放全走中转真浏览器，
// 40 条/页，分页 ?page=N。播放实测 SNOS-525：1080p
// h264+aac 双轨、13560 秒全长、AES-128 分片。
// 首页小组件 poster-grid 手机只显示 6 张是 Conflux 规则，
// 看全部走标题箭头全屏 list（headerIntent: "list" + list
// 扩展，grid 样式，十段分类）。未成年指向、肛门相关、
// VR 条目全滤。
// ref 约定：{ source: "custom", id: "<番号>", mediaType: "movie" }

definePackage({
  id: "conflux.getav",
  title: "GetAV",
  description: "GetAV：最新、热门、无码、字幕、4K、巨乳、中出、人妻、剧情、黑丝；搜番号，点播放看全片。",
  version: "1.0.0",
  icon: "https://conflux-javdb.lutqhysky.kdns.fr/icons/getav.png",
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
      title: "GetAV",
      template: "poster-grid",
      // 标题箭头打开全屏列表：App 拿这个 ref 在同源包里找 accepts 匹配
      // 且有 style 的 list 扩展（就是下面 id "main" 那个）。
      headerIntent: "list",
      ref: { source: "custom", id: "getav-list", mediaType: "movie" },
      params: [
        {
          name: "cat", title: "分类", type: "select", default: "latest",
          options: [
            { value: "latest", title: "最新" },
            { value: "hot", title: "热门" },
            { value: "uncensored", title: "无码" },
            { value: "subtitle", title: "字幕" },
            { value: "4k", title: "4K" },
            { value: "bust", title: "巨乳" },
            { value: "creampie", title: "中出" },
            { value: "wife", title: "人妻" },
            { value: "drama", title: "剧情" },
            { value: "stockings", title: "黑丝" }
          ]
        }
      ],
      cache: { ttlSeconds: 300 },
      placeholderData: {
        items: [
          {
            ref: { source: "custom", id: "SNOS-525", mediaType: "movie" },
            title: "GetAV",
            subtitle: "最新",
            genre: "最新",
            images: { poster: "https://conflux-javdb.lutqhysky.kdns.fr/icons/getav.png" }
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
          var data = await fetchProxyJson(ctx, "/api/getav/list?cat=" + encodeURIComponent(cat));
          if (data && data.items && data.items.length) {
            console.log("getav widget: proxy items=" + data.items.length);
            return { items: data.items };
          }
          console.log("getav widget: proxy 0 items");
        } catch (e) {
          console.log("getav widget: proxy failed: " + (e && e.message));
        }
        // 只显示占位这一个 = 取数据被拦或中转没通（跟 JavDB 扩展同一个信号约定）
        return { items: placeholderItems() };
      }
    },
    {
      type: "list",
      id: "main",
      title: "GetAV",
      style: "grid",
      accepts: { sources: ["custom"], mediaTypes: ["movie"] },
      search: { id: "main" },
      cache: { ttlSeconds: 300 },
      tabs: async function (ctx, input) {
        return {
          tabs: GETAV_CAT_OPTIONS.map(function (c) {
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
          "/api/getav/list?cat=" + encodeURIComponent(cat) +
            "&page=" + encodeURIComponent(page)
        );
        var items = (data && data.items) || [];
        console.log("getav list: cat=" + cat + " page=" + page + " items=" + items.length + " hasNext=" + !!(data && data.hasNext));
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
      title: "GetAV 搜索",
      cache: { ttlSeconds: 3600 },
      search: async function (ctx, input) {
        var query = (input.query || "").trim();
        if (!query) {
          return { items: [] };
        }
        var data = await fetchProxyJson(ctx, "/api/getav/search?q=" + encodeURIComponent(query));
        console.log("getav search: proxy items=" + ((data && data.items && data.items.length) || 0));
        return { items: (data && data.items) || [] };
      }
    },
    {
      type: "detail",
      id: "main",
      title: "GetAV 详情",
      accepts: { sources: ["custom"], mediaTypes: ["movie"] },
      cache: { ttlSeconds: 60 },
      load: async function (ctx, input) {
        var id = (input.ref && input.ref.id) || "";
        if (!id || id === "getav-list") {
          return null;
        }
        var data = await fetchProxyJson(ctx, "/api/getav/detail?id=" + encodeURIComponent(id));
        console.log("getav detail: proxy ok=" + !!(data && data.title));
        return data && data.title ? data : null;
      }
    },
    {
      type: "playback",
      id: "main",
      title: "GetAV 播放",
      accepts: { sources: ["custom"], mediaTypes: ["movie"] },
      cache: { ttlSeconds: 0 },
      sources: async function (ctx, input) {
        var id = (input.ref && input.ref.id) || "";
        if (!id || id === "getav-list") {
          return [];
        }
        // 中转解析站方 HLS 深预检，返回线路原样透传。
        var data = await fetchProxyJson(ctx, "/api/getav/play?id=" + encodeURIComponent(id));
        console.log("getav playback: proxy lines=" + ((data && data.lines && data.lines.length) || 0));
        return (data && data.lines) || [];
      }
    }
  ]
});

// ---------- 通用 ----------

function placeholderItems() {
  return [{
    ref: { source: "custom", id: "SNOS-525", mediaType: "movie" },
    title: "GetAV",
    subtitle: "最新",
    genre: "最新",
    images: { poster: "https://conflux-javdb.lutqhysky.kdns.fr/icons/getav.png" }
  }];
}

// 分类取值跟中转对齐；认不出的值一律按最新。
var GETAV_CAT_OPTIONS = [
  { value: "latest", title: "最新" },
  { value: "hot", title: "热门" },
  { value: "uncensored", title: "无码" },
  { value: "subtitle", title: "字幕" },
  { value: "4k", title: "4K" },
  { value: "bust", title: "巨乳" },
  { value: "creampie", title: "中出" },
  { value: "wife", title: "人妻" },
  { value: "drama", title: "剧情" },
  { value: "stockings", title: "黑丝" }
];
function normalizeCat(cat) {
  for (var i = 0; i < GETAV_CAT_OPTIONS.length; i++) {
    if (GETAV_CAT_OPTIONS[i].value === cat) return cat;
  }
  return "latest";
}

// VPS 中转代理：真浏览器抓站方页面/接口解析成 JSON，播放解析站方 HLS。
var PROXY_HOST = "conflux-javdb.lutqhysky.kdns.fr";

async function fetchProxyJson(ctx, path) {
  var url = "https://" + PROXY_HOST + path;
  var res = await ctx.http.get(url, {
    headers: { Accept: "application/json" },
    followRedirects: true,
    timeoutMs: 60000
  });
  console.log("getav proxy: " + url + " status=" + (res && res.status));
  if (!res || (res.status !== 200 && res.status !== 201)) {
    throw new ExtensionError({ code: "unavailable", message: "中转返回 " + (res ? res.status : "无响应"), retryable: true });
  }
  var data = res.data;
  if (typeof data === "string") {
    return JSON.parse(data);
  }
  return data;
}
