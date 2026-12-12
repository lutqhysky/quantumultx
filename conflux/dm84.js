// Conflux 扩展包：动漫巴士查剧 + 选集播放
// 数据来自动漫巴士（dm84.tv，动漫剧集站）：国产动漫、日本动漫、
// 欧美动漫、动漫电影，搜索、详情选集。站方普通请求就能打开，但仍
// 走 VPS 中转 conflux-javdb-proxy 抓站解析（普通请求优先、真浏览器
// 兜底），扩展只跟中转域名说话；播放地址要经站方播放器解析接口
// （hhjx.hhplayer.com）现解析，线路是直链（排第一）+ 中转线（排
// 第二），由中转深预检后返回。
// v1.0.0（2026-12-11）：首版。实测依据：分类 /list-<类>-<页>.html
// （1 国产/2 日本/3 欧美/4 电影，36 条/页，尾页链接给总页数，
// 国产/日本/电影 10 页、欧美 6 页）；搜索表单 /s----------.html?wd=
// 关键词，翻页 /s-<关键词>---------<页>.html；详情 /v/<id>.html
// 带选集（可能多条线路，/p/<id>-<线路>-<集>.html，中转按线路顺序
// 逐条解析、深预检不过自动换下一条）；播放页内嵌 hhjx iframe，
// 中转抓 bootstrap 后 POST /api/parse 得直链（腾讯 CDN MP4 带 vkey
// 或 m3u8）。条目 mediaType 用 tv，详情页选集后按集取线路。首页
// 小组件 poster-grid 手机只显示 6 张是 Conflux 规则，看全部走标题
// 箭头全屏 list（headerIntent: "list" + list 扩展，顶部按分类
// 分段，往下滚自动翻页）。
// ref 约定：{ source: "custom", id: "<数字 id>", mediaType: "tv" }

definePackage({
  id: "conflux.dm84",
  title: "动漫巴士",
  description: "动漫巴士：国产、日本、欧美动漫和动漫电影；点开选集播放。",
  version: "1.0.1",
  icon: "https://conflux-javdb.lutqhysky.kdns.fr/icons/dm84.png",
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
      title: "动漫巴士",
      template: "poster-grid",
      // 标题箭头打开全屏列表：App 拿这个 ref 在同源包里找 accepts 匹配
      // 且有 style 的 list 扩展（就是下面 id "main" 那个）。
      headerIntent: "list",
      ref: { source: "custom", id: "dm84-list", mediaType: "tv" },
      params: [
        { name: "cat", title: "列表", type: "select", default: "japan", options: [{ value: "china", title: "国产动漫" }, { value: "japan", title: "日本动漫" }, { value: "west", title: "欧美动漫" }, { value: "movie", title: "动漫电影" }] }
      ],
      cache: { ttlSeconds: 300 },
      placeholderData: {
        items: [
          {
            ref: { source: "custom", id: "6290", mediaType: "tv" },
            title: "学生会也有洞！",
            subtitle: "日本动漫 · 第9话",
            genre: "日本动漫",
            images: { poster: "https://p.qpic.cn/music_cover/PiajxSqBRaEKia1eoHwIziaXtGDURWzFgNRwvticAbvV5LmhPAnd4Kmcmg/600" }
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
          var data = await fetchProxyJson(ctx, "/api/dm84/list?cat=" + encodeURIComponent(cat));
          if (data && data.items && data.items.length) {
            console.log("dm84 widget: proxy items=" + data.items.length);
            return { items: data.items };
          }
          console.log("dm84 widget: proxy 0 items");
        } catch (e) {
          console.log("dm84 widget: proxy failed: " + (e && e.message));
        }
        // 只显示占位这一条 = 取数据被拦或中转没通（跟 JavDB 扩展同一个信号约定）
        return { items: placeholderItems() };
      }
    },
    {
      type: "list",
      id: "main",
      title: "动漫巴士列表",
      style: "grid",
      accepts: { sources: ["custom"], mediaTypes: ["tv"] },
      search: { id: "main" },
      cache: { ttlSeconds: 300 },
      tabs: async function (ctx, input) {
        return {
          tabs: [
            { id: "china", title: "国产动漫" },
            { id: "japan", title: "日本动漫" },
            { id: "west", title: "欧美动漫" },
            { id: "movie", title: "动漫电影" }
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
          "/api/dm84/list?cat=" + encodeURIComponent(cat) + "&page=" + encodeURIComponent(page)
        );
        var items = (data && data.items) || [];
        console.log("dm84 list: cat=" + cat + " page=" + page + " items=" + items.length + " hasNext=" + !!(data && data.hasNext));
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
      title: "动漫巴士搜索",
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
          "/api/dm84/search?q=" + encodeURIComponent(query) + "&page=" + encodeURIComponent(page)
        );
        var items = (data && data.items) || [];
        console.log("dm84 search: proxy items=" + items.length + " page=" + page);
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
      title: "动漫巴士详情",
      accepts: { sources: ["custom"], mediaTypes: ["tv"] },
      cache: { ttlSeconds: 3600 },
      load: async function (ctx, input) {
        var id = splitRef(input.ref);
        if (!id || id === "dm84-list") {
          return null;
        }
        var data = await fetchProxyJson(ctx, "/api/dm84/detail?id=" + encodeURIComponent(id));
        console.log("dm84 detail: proxy ok=" + !!(data && data.title) + " episodes=" + ((data && data.episodes && data.episodes.length) || 0));
        return data && data.title ? data : null;
      }
    },
    {
      type: "playback",
      id: "main",
      title: "动漫巴士播放",
      accepts: { sources: ["custom"], mediaTypes: ["tv"] },
      cache: { ttlSeconds: 0 },
      sources: async function (ctx, input) {
        var id = splitRef(input.ref);
        if (!id || id === "dm84-list") {
          return [];
        }
        // 详情页选集后 App 带 season/episode 进来；没选集默认第 1 集。
        var ep = input.episode && input.episode > 0 ? input.episode : 1;
        var data = await fetchProxyJson(
          ctx,
          "/api/dm84/play?id=" + encodeURIComponent(id) + "&ep=" + encodeURIComponent(ep)
        );
        console.log("dm84 playback: ep=" + ep + " proxy lines=" + ((data && data.lines && data.lines.length) || 0));
        return (data && data.lines) || [];
      }
    }
  ]
});

// ---------- 通用 ----------

function placeholderItems() {
  return [{
    ref: { source: "custom", id: "6290", mediaType: "tv" },
    title: "学生会也有洞！",
    subtitle: "日本动漫 · 第9话",
    genre: "日本动漫",
    images: { poster: "https://p.qpic.cn/music_cover/PiajxSqBRaEKia1eoHwIziaXtGDURWzFgNRwvticAbvV5LmhPAnd4Kmcmg/600" }
  }];
}

// ref id 是数字 id。
function splitRef(ref) {
  var id = (ref && ref.id) || "";
  var idx = id.indexOf("|");
  return idx === -1 ? id : id.slice(0, idx);
}

// 分类取值跟中转 DM84_CATS 对齐；认不出的值一律按日本动漫。
var DM84_CATS = ["china", "japan", "west", "movie"];
function normalizeCat(cat) {
  return DM84_CATS.indexOf(cat) === -1 ? "japan" : cat;
}

// VPS 中转代理：抓页面解析成 JSON，播放双线（直链+中转）深预检后返回。
var PROXY_HOST = "conflux-javdb.lutqhysky.kdns.fr";

async function fetchProxyJson(ctx, path) {
  var url = "https://" + PROXY_HOST + path;
  var res = await ctx.http.get(url, {
    headers: { Accept: "application/json" },
    followRedirects: true,
    timeoutMs: 60000
  });
  console.log("dm84 proxy: " + url + " status=" + (res && res.status));
  if (!res || (res.status !== 200 && res.status !== 201)) {
    throw new ExtensionError({ code: "unavailable", message: "中转返回 " + (res ? res.status : "无响应"), retryable: true });
  }
  var data = res.data;
  if (typeof data === "string") {
    return JSON.parse(data);
  }
  return data;
}
