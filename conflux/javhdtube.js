// Conflux 扩展包：JAVHDTube
// 数据来自 JAVHDTube（javhdtube.com）：日本 AV 约十万部
// （KVS 管站，条目是英文标题短片），最新、热门、高评分、
// 巨乳、中出、熟女、MILF，搜索可搜关键词。站方自家源
// 可用：详情 flashvars 给 get_file MP4（720p alt 源），带
// 会话 cookie 请求 302 跳 CDN（swiftsrv remote_control.php），
// 中转解析出 CDN 直链深预检后双线：中转 MP4 Range 透传
// 排第一（CDN 地址不以 .mp4 结尾，真机大概率拒播）、
// CDN 直链第二。Conflux 只跟中转域名说话。
// v1.0.0（2026-12-15）：首版。实测依据：普通请求可抓
// （最新/热门/高评分/分类/搜索/详情 200，VPS 同样 200），
// 24 条/页（最新共 612 页），分页走 KVS async 接口
// （mode=async&function=get_block&from=N），搜索
// /search/<词>/，详情带时长/分类/简介。播放实测
// id=151914：720p MP4、705 秒、h264+aac 双轨、Range 206。
// 首页小组件 poster-grid 手机只显示 6 张是 Conflux 规则，
// 看全部走标题箭头全屏 list（headerIntent: "list" + list
// 扩展，grid 样式，七段分类）。肛门相关与未成年指向、
// VR 条目全滤。
// ref 约定：{ source: "custom", id: "<数字id>|<slug>", mediaType: "movie" }

definePackage({
  id: "conflux.javhdtube",
  title: "JAVHDTube",
  description: "JAVHDTube：最新、热门、高评分、巨乳、中出、熟女；搜索，点播放看全片。",
  version: "1.0.0",
  icon: "https://conflux-javdb.lutqhysky.kdns.fr/icons/javhdtube.png",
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
      title: "JAVHDTube",
      template: "poster-grid",
      // 标题箭头打开全屏列表：App 拿这个 ref 在同源包里找 accepts 匹配
      // 且有 style 的 list 扩展（就是下面 id "main" 那个）。
      headerIntent: "list",
      ref: { source: "custom", id: "javhdtube-list", mediaType: "movie" },
      params: [
        {
          name: "cat", title: "分类", type: "select", default: "latest",
          options: [
            { value: "latest", title: "最新" },
            { value: "popular", title: "热门" },
            { value: "top", title: "高评分" },
            { value: "bust", title: "巨乳" },
            { value: "creampie", title: "中出" },
            { value: "mature", title: "熟女" },
            { value: "milf", title: "MILF" }
          ]
        }
      ],
      cache: { ttlSeconds: 300 },
      placeholderData: {
        items: [
          {
            ref: { source: "custom", id: "151914|steamy-hot-spring-fun-with-busty-sisters-megumi-miki-leads-to-wild-forbidden-play3", mediaType: "movie" },
            title: "JAVHDTube",
            subtitle: "最新",
            genre: "最新",
            images: { poster: "https://conflux-javdb.lutqhysky.kdns.fr/icons/javhdtube.png" }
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
          var data = await fetchProxyJson(ctx, "/api/javhdtube/list?cat=" + encodeURIComponent(cat));
          if (data && data.items && data.items.length) {
            console.log("javhdtube widget: proxy items=" + data.items.length);
            return { items: data.items };
          }
          console.log("javhdtube widget: proxy 0 items");
        } catch (e) {
          console.log("javhdtube widget: proxy failed: " + (e && e.message));
        }
        // 只显示占位这一个 = 取数据被拦或中转没通（跟 JavDB 扩展同一个信号约定）
        return { items: placeholderItems() };
      }
    },
    {
      type: "list",
      id: "main",
      title: "JAVHDTube",
      style: "grid",
      accepts: { sources: ["custom"], mediaTypes: ["movie"] },
      search: { id: "main" },
      cache: { ttlSeconds: 300 },
      tabs: async function (ctx, input) {
        return {
          tabs: JAVHDTUBE_CAT_OPTIONS.map(function (c) {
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
          "/api/javhdtube/list?cat=" + encodeURIComponent(cat) +
            "&page=" + encodeURIComponent(page)
        );
        var items = (data && data.items) || [];
        console.log("javhdtube list: cat=" + cat + " page=" + page + " items=" + items.length + " hasNext=" + !!(data && data.hasNext));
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
      title: "JAVHDTube 搜索",
      cache: { ttlSeconds: 3600 },
      search: async function (ctx, input) {
        var query = (input.query || "").trim();
        if (!query) {
          return { items: [] };
        }
        var data = await fetchProxyJson(ctx, "/api/javhdtube/search?q=" + encodeURIComponent(query));
        console.log("javhdtube search: proxy items=" + ((data && data.items && data.items.length) || 0));
        return { items: (data && data.items) || [] };
      }
    },
    {
      type: "detail",
      id: "main",
      title: "JAVHDTube 详情",
      accepts: { sources: ["custom"], mediaTypes: ["movie"] },
      cache: { ttlSeconds: 60 },
      load: async function (ctx, input) {
        var id = (input.ref && input.ref.id) || "";
        if (!id || id === "javhdtube-list") {
          return null;
        }
        var data = await fetchProxyJson(ctx, "/api/javhdtube/detail?id=" + encodeURIComponent(id));
        console.log("javhdtube detail: proxy ok=" + !!(data && data.title));
        return data && data.title ? data : null;
      }
    },
    {
      type: "playback",
      id: "main",
      title: "JAVHDTube 播放",
      accepts: { sources: ["custom"], mediaTypes: ["movie"] },
      cache: { ttlSeconds: 0 },
      sources: async function (ctx, input) {
        var id = (input.ref && input.ref.id) || "";
        if (!id || id === "javhdtube-list") {
          return [];
        }
        // 中转解析站方 MP4 深预检，返回线路原样透传。
        var data = await fetchProxyJson(ctx, "/api/javhdtube/play?id=" + encodeURIComponent(id));
        console.log("javhdtube playback: proxy lines=" + ((data && data.lines && data.lines.length) || 0));
        return (data && data.lines) || [];
      }
    }
  ]
});

// ---------- 通用 ----------

function placeholderItems() {
  return [{
    ref: { source: "custom", id: "151914|steamy-hot-spring-fun-with-busty-sisters-megumi-miki-leads-to-wild-forbidden-play3", mediaType: "movie" },
    title: "JAVHDTube",
    subtitle: "最新",
    genre: "最新",
    images: { poster: "https://conflux-javdb.lutqhysky.kdns.fr/icons/javhdtube.png" }
  }];
}

// 分类取值跟中转对齐；认不出的值一律按最新。
var JAVHDTUBE_CAT_OPTIONS = [
  { value: "latest", title: "最新" },
  { value: "popular", title: "热门" },
  { value: "top", title: "高评分" },
  { value: "bust", title: "巨乳" },
  { value: "creampie", title: "中出" },
  { value: "mature", title: "熟女" },
  { value: "milf", title: "MILF" }
];
function normalizeCat(cat) {
  for (var i = 0; i < JAVHDTUBE_CAT_OPTIONS.length; i++) {
    if (JAVHDTUBE_CAT_OPTIONS[i].value === cat) return cat;
  }
  return "latest";
}

// VPS 中转代理：现抓站方页面解析成 JSON，播放解析站方 MP4。
var PROXY_HOST = "conflux-javdb.lutqhysky.kdns.fr";

async function fetchProxyJson(ctx, path) {
  var url = "https://" + PROXY_HOST + path;
  var res = await ctx.http.get(url, {
    headers: { Accept: "application/json" },
    followRedirects: true,
    timeoutMs: 60000
  });
  console.log("javhdtube proxy: " + url + " status=" + (res && res.status));
  if (!res || (res.status !== 200 && res.status !== 201)) {
    throw new ExtensionError({ code: "unavailable", message: "中转返回 " + (res ? res.status : "无响应"), retryable: true });
  }
  var data = res.data;
  if (typeof data === "string") {
    return JSON.parse(data);
  }
  return data;
}
