// Conflux 扩展包：Cospie
// 数据来自 Cospie（cospie.xyz）：成人 cosplay 视频站，
// 最新、最热、动漫、人气装扮、女仆、制服、角色扮演、
// 巨乳、护士、乳胶、游戏女孩、新娘，搜索可搜关键词。
// 站方自家源可用：详情直给 /s/<id>.mp4?q=high 高画质
// 全长，中转深预检后双线：直链排第一（pathname 以 .mp4
// 结尾）、中转 MP4 Range 透传第二兜底。Conflux 只跟
// 中转域名说话。
// v1.0.0（2026-12-21）：首版。实测依据：年龄门 cookie
// age_ok=1 普通请求可抓（列表/分类/搜索/详情 200，VPS
// 同样可达），约 40 条/页，分页 ?page=N。播放实测
// 245075：1080p h264+aac 双轨、983.7 秒全长、Range 206。
// 首页小组件 poster-grid 手机只显示 6 张是 Conflux 规则，
// 看全部走标题箭头全屏 list（headerIntent: "list" + list
// 扩展，grid 样式，十二段分类）。未成年指向、肛门相关、
// VR 条目全滤。
// ref 约定：{ source: "custom", id: "<数字id>", mediaType: "movie" }

definePackage({
  id: "conflux.cospie",
  title: "Cospie",
  description: "Cospie：最新、最热、动漫、人气装扮、女仆、制服、角色扮演、巨乳；搜索，点播放看全片。",
  version: "1.0.0",
  icon: "https://conflux-javdb.lutqhysky.kdns.fr/icons/cospie.png",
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
      title: "Cospie",
      template: "poster-grid",
      // 标题箭头打开全屏列表：App 拿这个 ref 在同源包里找 accepts 匹配
      // 且有 style 的 list 扩展（就是下面 id "main" 那个）。
      headerIntent: "list",
      ref: { source: "custom", id: "cospie-list", mediaType: "movie" },
      params: [
        {
          name: "cat", title: "分类", type: "select", default: "latest",
          options: [
            { value: "latest", title: "最新" },
            { value: "hot", title: "最热" },
            { value: "anime", title: "动漫" },
            { value: "costumes", title: "人气装扮" },
            { value: "maid", title: "女仆" },
            { value: "uniform", title: "制服" },
            { value: "roleplay", title: "角色扮演" },
            { value: "bust", title: "巨乳" },
            { value: "nurse", title: "护士" },
            { value: "latex", title: "乳胶" },
            { value: "gamer", title: "游戏女孩" },
            { value: "bride", title: "新娘" }
          ]
        }
      ],
      cache: { ttlSeconds: 300 },
      placeholderData: {
        items: [
          {
            ref: { source: "custom", id: "245075", mediaType: "movie" },
            title: "Cospie",
            subtitle: "最新",
            genre: "最新",
            images: { poster: "https://conflux-javdb.lutqhysky.kdns.fr/icons/cospie.png" }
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
          var data = await fetchProxyJson(ctx, "/api/cospie/list?cat=" + encodeURIComponent(cat));
          if (data && data.items && data.items.length) {
            console.log("cospie widget: proxy items=" + data.items.length);
            return { items: data.items };
          }
          console.log("cospie widget: proxy 0 items");
        } catch (e) {
          console.log("cospie widget: proxy failed: " + (e && e.message));
        }
        // 只显示占位这一个 = 取数据被拦或中转没通（跟 JavDB 扩展同一个信号约定）
        return { items: placeholderItems() };
      }
    },
    {
      type: "list",
      id: "main",
      title: "Cospie",
      style: "grid",
      accepts: { sources: ["custom"], mediaTypes: ["movie"] },
      search: { id: "main" },
      cache: { ttlSeconds: 300 },
      tabs: async function (ctx, input) {
        return {
          tabs: COSPIE_CAT_OPTIONS.map(function (c) {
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
          "/api/cospie/list?cat=" + encodeURIComponent(cat) +
            "&page=" + encodeURIComponent(page)
        );
        var items = (data && data.items) || [];
        console.log("cospie list: cat=" + cat + " page=" + page + " items=" + items.length + " hasNext=" + !!(data && data.hasNext));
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
      title: "Cospie 搜索",
      cache: { ttlSeconds: 3600 },
      search: async function (ctx, input) {
        var query = (input.query || "").trim();
        if (!query) {
          return { items: [] };
        }
        var data = await fetchProxyJson(ctx, "/api/cospie/search?q=" + encodeURIComponent(query));
        console.log("cospie search: proxy items=" + ((data && data.items && data.items.length) || 0));
        return { items: (data && data.items) || [] };
      }
    },
    {
      type: "detail",
      id: "main",
      title: "Cospie 详情",
      accepts: { sources: ["custom"], mediaTypes: ["movie"] },
      cache: { ttlSeconds: 60 },
      load: async function (ctx, input) {
        var id = (input.ref && input.ref.id) || "";
        if (!id || id === "cospie-list") {
          return null;
        }
        var data = await fetchProxyJson(ctx, "/api/cospie/detail?id=" + encodeURIComponent(id));
        console.log("cospie detail: proxy ok=" + !!(data && data.title));
        return data && data.title ? data : null;
      }
    },
    {
      type: "playback",
      id: "main",
      title: "Cospie 播放",
      accepts: { sources: ["custom"], mediaTypes: ["movie"] },
      cache: { ttlSeconds: 0 },
      sources: async function (ctx, input) {
        var id = (input.ref && input.ref.id) || "";
        if (!id || id === "cospie-list") {
          return [];
        }
        // 中转解析站方 MP4 深预检，返回线路原样透传。
        var data = await fetchProxyJson(ctx, "/api/cospie/play?id=" + encodeURIComponent(id));
        console.log("cospie playback: proxy lines=" + ((data && data.lines && data.lines.length) || 0));
        return (data && data.lines) || [];
      }
    }
  ]
});

// ---------- 通用 ----------

function placeholderItems() {
  return [{
    ref: { source: "custom", id: "245075", mediaType: "movie" },
    title: "Cospie",
    subtitle: "最新",
    genre: "最新",
    images: { poster: "https://conflux-javdb.lutqhysky.kdns.fr/icons/cospie.png" }
  }];
}

// 分类取值跟中转对齐；认不出的值一律按最新。
var COSPIE_CAT_OPTIONS = [
  { value: "latest", title: "最新" },
  { value: "hot", title: "最热" },
  { value: "anime", title: "动漫" },
  { value: "costumes", title: "人气装扮" },
  { value: "maid", title: "女仆" },
  { value: "uniform", title: "制服" },
  { value: "roleplay", title: "角色扮演" },
  { value: "bust", title: "巨乳" },
  { value: "nurse", title: "护士" },
  { value: "latex", title: "乳胶" },
  { value: "gamer", title: "游戏女孩" },
  { value: "bride", title: "新娘" }
];
function normalizeCat(cat) {
  for (var i = 0; i < COSPIE_CAT_OPTIONS.length; i++) {
    if (COSPIE_CAT_OPTIONS[i].value === cat) return cat;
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
  console.log("cospie proxy: " + url + " status=" + (res && res.status));
  if (!res || (res.status !== 200 && res.status !== 201)) {
    throw new ExtensionError({ code: "unavailable", message: "中转返回 " + (res ? res.status : "无响应"), retryable: true });
  }
  var data = res.data;
  if (typeof data === "string") {
    return JSON.parse(data);
  }
  return data;
}
