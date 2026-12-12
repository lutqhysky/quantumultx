// Conflux 扩展包：黄果短剧查剧 + 选集播放
// 数据来自黄果短剧（m.habeisi888.com，AI 短剧，一部剧多集）：首页、
// 排行榜、发现、漫剧、短剧、原创，搜索、详情选集。站方普通请求就能
// 打开，但仍走 VPS 中转 conflux-javdb-proxy 抓站解析（普通请求优先、
// 真浏览器兜底），扩展只跟中转域名说话；播放线路是站方 CDN 的 MP4
// 直链（排第一）+ 中转透传（排第二），由中转深预检后返回。
// v1.0.0（2026-12-11）：首版。实测依据：顶部导航六类，分类 24 条/页、
// /<栏目>/page/N.html 翻页（首页 41 条无分页）；搜索 /search?q=&page=N；
// 详情 /drama/<id>.html 带选集，播放页 /watch/<id>[/<集>].html 是
// yumingjiasu4.com 直链 MP4（854P，Range 206）。条目 mediaType 用 tv，
// 详情页选集后按集取线路。首页小组件 poster-grid 手机只显示 6 张是
// Conflux 规则，看全部走标题箭头全屏 list（headerIntent: "list" +
// list 扩展，顶部按站方导航分段，往下滚自动翻页）。
// ref 约定：{ source: "custom", id: "<drama 数字 id>", mediaType: "tv" }

definePackage({
  id: "conflux.huangguo",
  title: "黄果短剧",
  description: "黄果短剧：排行榜、漫剧、短剧、原创；点开选集播放。",
  version: "1.0.1",
  icon: "https://conflux-javdb.lutqhysky.kdns.fr/icons/huangguo.png",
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
      id: "home",
      title: "黄果短剧",
      template: "poster-grid",
      // 标题箭头打开全屏列表：App 拿这个 ref 在同源包里找 accepts 匹配
      // 且有 style 的 list 扩展（就是下面 id "main" 那个）。
      headerIntent: "list",
      ref: { source: "custom", id: "huangguo-list", mediaType: "tv" },
      params: [
        { name: "cat", title: "列表", type: "select", default: "home", options: [{ value: "home", title: "首页" }, { value: "ranking", title: "排行榜" }, { value: "discover", title: "发现" }, { value: "anime", title: "漫剧" }, { value: "short", title: "短剧" }, { value: "originals", title: "原创" }] }
      ],
      cache: { ttlSeconds: 300 },
      placeholderData: {
        items: [
          {
            ref: { source: "custom", id: "1024", mediaType: "tv" },
            title: "小乡村里的爱情故事",
            subtitle: "首页 · 选集 · 5",
            genre: "首页",
            images: { poster: "https://yumingjiasu4.com/czech/17aiduanju/17aiduanju-8066/cover.jpg" }
          }
        ]
      },
      load: async function (ctx, input) {
        // 第一页已返回整页；带 page 再调是“展开全部”式的重复调用，
        // 回空避免重复条目（看全部走标题箭头的全屏 list）。
        if (input.page) {
          return { items: [] };
        }
        var cat = normalizeCat(input.params && input.params.cat);
        try {
          var data = await fetchProxyJson(ctx, "/api/huangguo/list?cat=" + encodeURIComponent(cat));
          if (data && data.items && data.items.length) {
            console.log("Huangguo widget: proxy items=" + data.items.length);
            return { items: data.items };
          }
          console.log("Huangguo widget: proxy 0 items");
        } catch (e) {
          console.log("Huangguo widget: proxy failed: " + (e && e.message));
        }
        // 只显示占位这一条 = 取数据被拦或中转没通（跟 JavDB 扩展同一个信号约定）
        return { items: placeholderItems() };
      }
    },
    {
      type: "list",
      id: "main",
      title: "黄果短剧列表",
      style: "grid",
      accepts: { sources: ["custom"], mediaTypes: ["tv"] },
      search: { id: "main" },
      cache: { ttlSeconds: 300 },
      tabs: async function (ctx, input) {
        return {
          tabs: [
            { id: "home", title: "首页" },
            { id: "ranking", title: "排行榜" },
            { id: "discover", title: "发现" },
            { id: "anime", title: "漫剧" },
            { id: "short", title: "短剧" },
            { id: "originals", title: "原创" }
          ],
          default: normalizeCat(input.params && input.params.cat)
        };
      },
      load: async function (ctx, input) {
        var page = 1;
        if (input.page) {
          page = typeof input.page === "number" ? input.page : (input.page.page || 1);
        }
        var cat = normalizeCat(input.tab || (input.params && input.params.cat));
        var data = await fetchProxyJson(
          ctx,
          "/api/huangguo/list?cat=" + encodeURIComponent(cat) + "&page=" + encodeURIComponent(page)
        );
        var items = (data && data.items) || [];
        console.log("Huangguo list: cat=" + cat + " page=" + page + " items=" + items.length + " hasNext=" + !!(data && data.hasNext));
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
      title: "黄果短剧搜索",
      cache: { ttlSeconds: 3600 },
      search: async function (ctx, input) {
        var query = (input.query || "").trim();
        if (!query) {
          return { items: [] };
        }
        var page = 1;
        if (input.page) {
          page = typeof input.page === "number" ? input.page : (input.page.page || 1);
        }
        var data = await fetchProxyJson(
          ctx,
          "/api/huangguo/search?q=" + encodeURIComponent(query) + "&page=" + encodeURIComponent(page)
        );
        var items = (data && data.items) || [];
        console.log("Huangguo search: proxy items=" + items.length + " page=" + page);
        var out = { items: items };
        if (data && data.hasNext) {
          out.next = { type: "page", page: page + 1 };
        }
        return out;
      }
    },
    {
      type: "detail",
      id: "main",
      title: "黄果短剧详情",
      accepts: { sources: ["custom"], mediaTypes: ["tv"] },
      cache: { ttlSeconds: 3600 },
      load: async function (ctx, input) {
        var id = splitRef(input.ref);
        if (!id || id === "huangguo-list") {
          return null;
        }
        var data = await fetchProxyJson(ctx, "/api/huangguo/detail?id=" + encodeURIComponent(id));
        console.log("Huangguo detail: proxy ok=" + !!(data && data.title) + " episodes=" + ((data && data.episodes && data.episodes.length) || 0));
        return data && data.title ? data : null;
      }
    },
    {
      type: "playback",
      id: "main",
      title: "黄果短剧播放",
      accepts: { sources: ["custom"], mediaTypes: ["tv"] },
      cache: { ttlSeconds: 0 },
      sources: async function (ctx, input) {
        var id = splitRef(input.ref);
        if (!id || id === "huangguo-list") {
          return [];
        }
        // 详情页选集后 App 带 season/episode 进来；没选集默认第 1 集。
        var ep = input.episode && input.episode > 0 ? input.episode : 1;
        var data = await fetchProxyJson(
          ctx,
          "/api/huangguo/play?id=" + encodeURIComponent(id) + "&ep=" + encodeURIComponent(ep)
        );
        console.log("Huangguo playback: ep=" + ep + " proxy lines=" + ((data && data.lines && data.lines.length) || 0));
        return (data && data.lines) || [];
      }
    }
  ]
});

// ---------- 通用 ----------

function placeholderItems() {
  return [{
    ref: { source: "custom", id: "1024", mediaType: "tv" },
    title: "小乡村里的爱情故事",
    subtitle: "首页 · 选集 · 5",
    genre: "首页",
    images: { poster: "https://yumingjiasu4.com/czech/17aiduanju/17aiduanju-8066/cover.jpg" }
  }];
}

// ref id 是 drama 数字 id。
function splitRef(ref) {
  var id = (ref && ref.id) || "";
  var idx = id.indexOf("|");
  return idx === -1 ? id : id.slice(0, idx);
}

// 分类取值跟站方顶部导航对齐；认不出的值一律按首页。
var HUANGGUO_CATS = ["home", "ranking", "discover", "anime", "short", "originals"];
function normalizeCat(cat) {
  return HUANGGUO_CATS.indexOf(cat) === -1 ? "home" : cat;
}

// VPS 中转代理：抓页面解析成 JSON，播放双线（直链+中转透传）深预检后返回。
var PROXY_HOST = "conflux-javdb.lutqhysky.kdns.fr";

async function fetchProxyJson(ctx, path) {
  var url = "https://" + PROXY_HOST + path;
  var res = await ctx.http.get(url, {
    headers: { Accept: "application/json" },
    followRedirects: true,
    timeoutMs: 60000
  });
  console.log("Huangguo proxy: " + url + " status=" + (res && res.status));
  if (!res || (res.status !== 200 && res.status !== 201)) {
    throw new ExtensionError({ code: "unavailable", message: "中转返回 " + (res ? res.status : "无响应"), retryable: true });
  }
  var data = res.data;
  if (typeof data === "string") {
    return JSON.parse(data);
  }
  return data;
}
