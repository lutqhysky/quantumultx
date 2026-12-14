// Conflux 扩展包：MythAV
// 数据来自 MythAV（mythav.org）：日本 AV / 中文 / 亚洲 AV，
// 最新上传、新发行、高评分、正在观看、中文字幕、无码破解、
// FC2、麻豆传媒，搜索可搜番号。站方自家播放器（playrandom /
// Upload18）在机房 IP 上跳登录墙，服务器侧挖不到流，播放按
// 番号走多源补线（Jable/MissAVt 全长 + 预览兜底，同 LTX）。
// Conflux 只跟中转域名说话。
// v1.0.0（2026-12-14）：首版。实测依据：普通请求可抓（首页/
// 分类/搜索/详情 200），分类 20 条/页（正在观看 40 条/页、
// 中文字幕存量 6 条），分页 /page/N/（最新上传共 99 页），
// 搜索 /search/?s=<词>，详情带番号/片商/导演/发行日/女优/
// 标签。首页小组件 poster-grid 手机只显示 6 张是 Conflux
// 规则，看全部走标题箭头全屏 list（headerIntent: "list" +
// list 扩展，grid 样式，八段分类）。
// ref 约定：{ source: "custom", id: "<站方数字id>|<番号>", mediaType: "movie" }

definePackage({
  id: "conflux.mythav",
  title: "MythAV",
  description: "MythAV：最新上传、新发行、高评分、中文字幕、无码破解、FC2；搜番号，点播放看全片。",
  version: "1.0.0",
  icon: "https://conflux-javdb.lutqhysky.kdns.fr/icons/mythav.png",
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
      title: "MythAV",
      template: "poster-grid",
      // 标题箭头打开全屏列表：App 拿这个 ref 在同源包里找 accepts 匹配
      // 且有 style 的 list 扩展（就是下面 id "main" 那个）。
      headerIntent: "list",
      ref: { source: "custom", id: "mythav-list", mediaType: "movie" },
      params: [
        {
          name: "cat", title: "分类", type: "select", default: "update",
          options: [
            { value: "update", title: "最新上传" },
            { value: "release", title: "新发行" },
            { value: "rate", title: "高评分" },
            { value: "watching", title: "正在观看" },
            { value: "zhsub", title: "中文字幕" },
            { value: "leak", title: "无码破解" },
            { value: "fc2", title: "FC2" },
            { value: "madou", title: "麻豆传媒" }
          ]
        }
      ],
      cache: { ttlSeconds: 300 },
      placeholderData: {
        items: [
          {
            ref: { source: "custom", id: "507221|FNS-283", mediaType: "movie" },
            title: "FNS-283",
            subtitle: "最新上传",
            genre: "最新上传",
            images: { poster: "https://conflux-javdb.lutqhysky.kdns.fr/icons/mythav.png" }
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
          var data = await fetchProxyJson(ctx, "/api/mythav/list?cat=" + encodeURIComponent(cat));
          if (data && data.items && data.items.length) {
            console.log("mythav widget: proxy items=" + data.items.length);
            return { items: data.items };
          }
          console.log("mythav widget: proxy 0 items");
        } catch (e) {
          console.log("mythav widget: proxy failed: " + (e && e.message));
        }
        // 只显示占位这一个 = 取数据被拦或中转没通（跟 JavDB 扩展同一个信号约定）
        return { items: placeholderItems() };
      }
    },
    {
      type: "list",
      id: "main",
      title: "MythAV",
      style: "grid",
      accepts: { sources: ["custom"], mediaTypes: ["movie"] },
      search: { id: "main" },
      cache: { ttlSeconds: 300 },
      tabs: async function (ctx, input) {
        return {
          tabs: MYTHAV_CAT_OPTIONS.map(function (c) {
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
          "/api/mythav/list?cat=" + encodeURIComponent(cat) +
            "&page=" + encodeURIComponent(page)
        );
        var items = (data && data.items) || [];
        console.log("mythav list: cat=" + cat + " page=" + page + " items=" + items.length + " hasNext=" + !!(data && data.hasNext));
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
      title: "MythAV 搜索",
      cache: { ttlSeconds: 3600 },
      search: async function (ctx, input) {
        var query = (input.query || "").trim();
        if (!query) {
          return { items: [] };
        }
        var data = await fetchProxyJson(ctx, "/api/mythav/search?q=" + encodeURIComponent(query));
        console.log("mythav search: proxy items=" + ((data && data.items && data.items.length) || 0));
        return { items: (data && data.items) || [] };
      }
    },
    {
      type: "detail",
      id: "main",
      title: "MythAV 详情",
      accepts: { sources: ["custom"], mediaTypes: ["movie"] },
      cache: { ttlSeconds: 60 },
      load: async function (ctx, input) {
        var id = (input.ref && input.ref.id) || "";
        if (!id || id === "mythav-list") {
          return null;
        }
        var data = await fetchProxyJson(ctx, "/api/mythav/detail?id=" + encodeURIComponent(id));
        console.log("mythav detail: proxy ok=" + !!(data && data.title));
        return data && data.title ? data : null;
      }
    },
    {
      type: "playback",
      id: "main",
      title: "MythAV 播放",
      accepts: { sources: ["custom"], mediaTypes: ["movie"] },
      cache: { ttlSeconds: 0 },
      sources: async function (ctx, input) {
        var id = (input.ref && input.ref.id) || "";
        if (!id || id === "mythav-list") {
          return [];
        }
        // 中转按番号多源补线深预检，返回线路原样透传。
        var data = await fetchProxyJson(ctx, "/api/mythav/play?id=" + encodeURIComponent(id));
        console.log("mythav playback: proxy lines=" + ((data && data.lines && data.lines.length) || 0));
        return (data && data.lines) || [];
      }
    }
  ]
});

// ---------- 通用 ----------

function placeholderItems() {
  return [{
    ref: { source: "custom", id: "507221|FNS-283", mediaType: "movie" },
    title: "FNS-283",
    subtitle: "最新上传",
    genre: "最新上传",
    images: { poster: "https://conflux-javdb.lutqhysky.kdns.fr/icons/mythav.png" }
  }];
}

// 分类取值跟中转对齐；认不出的值一律按最新上传。
var MYTHAV_CAT_OPTIONS = [
  { value: "update", title: "最新上传" },
  { value: "release", title: "新发行" },
  { value: "rate", title: "高评分" },
  { value: "watching", title: "正在观看" },
  { value: "zhsub", title: "中文字幕" },
  { value: "leak", title: "无码破解" },
  { value: "fc2", title: "FC2" },
  { value: "madou", title: "麻豆传媒" }
];
function normalizeCat(cat) {
  for (var i = 0; i < MYTHAV_CAT_OPTIONS.length; i++) {
    if (MYTHAV_CAT_OPTIONS[i].value === cat) return cat;
  }
  return "update";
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
  console.log("mythav proxy: " + url + " status=" + (res && res.status));
  if (!res || (res.status !== 200 && res.status !== 201)) {
    throw new ExtensionError({ code: "unavailable", message: "中转返回 " + (res ? res.status : "无响应"), retryable: true });
  }
  var data = res.data;
  if (typeof data === "string") {
    return JSON.parse(data);
  }
  return data;
}
