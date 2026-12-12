// Conflux 扩展包：动漫MIKU查剧 + 选集播放
// 数据来自动漫MIKU（www.dmmiku.com，MacCMS 动漫站）：新番、完结、
// 热门新番、热门完结，搜索、详情选集。站方普通请求就能打开，仍
// 走 VPS 中转 conflux-javdb-proxy 抓站解析（普通请求优先、真浏览器
// 兜底），扩展只跟中转域名说话。站方自家播放源实测基本全坏
// （2026-12-12：播放页 url 是 Tuzimi 代号不是地址、解析域名全死），
// 中转 play 先试站方真地址深预检，不通按标题去动漫巴士匹配同名片
// 补线，线路是 MIKU直链（排第一）+ MIKU中转（排第二），匹配不到
// 返回空线路不编地址。
// v1.0.0（2026-12-12）：首版。实测依据：站方只有新番 type22 /
// 完结 type20 两个分类，type 页 36 条/页（新番 12 页、完结 77
// 页），热门 show/by/hits 页 60 条/页（新番 8 页、完结 46 页）；
// 搜索 /index.php/vod/search.html?wd=关键词，翻页
// /index.php/vod/search/page/<页>/wd/<词>.html，36 条/页；详情
// /index.php/vod/detail/id/<id>.html 带选集（主播放线路一条，
// /index.php/vod/play/id/<id>/sid/1/nid/<集>.html）。封面
// www.dmmiku.com/upload 走中转 /api/img 缩略图。条目 mediaType
// 用 tv，详情页选集后按集取线路。首页小组件 poster-grid 手机只
// 显示 6 张是 Conflux 规则，看全部走标题箭头全屏 list
// （headerIntent: "list" + list 扩展，顶部按分类分段，往下滚
// 自动翻页）。
// ref 约定：{ source: "custom", id: "<数字 id>", mediaType: "tv" }

definePackage({
  id: "conflux.dmmiku",
  title: "动漫MIKU",
  description: "动漫MIKU：新番、完结、热门新番、热门完结；点开选集播放。",
  version: "1.0.1",
  icon: "https://conflux-javdb.lutqhysky.kdns.fr/icons/dmmiku.png",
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
      title: "动漫MIKU",
      template: "poster-grid",
      // 标题箭头打开全屏列表：App 拿这个 ref 在同源包里找 accepts 匹配
      // 且有 style 的 list 扩展（就是下面 id "main" 那个）。
      headerIntent: "list",
      ref: { source: "custom", id: "dmmiku-list", mediaType: "tv" },
      params: [
        { name: "cat", title: "列表", type: "select", default: "xinban", options: [{ value: "xinban", title: "新番" }, { value: "wanjie", title: "完结" }, { value: "hotxinban", title: "热门新番" }, { value: "hotwanjie", title: "热门完结" }] }
      ],
      cache: { ttlSeconds: 300 },
      placeholderData: {
        items: [
          {
            ref: { source: "custom", id: "3671", mediaType: "tv" },
            title: "不擅交际的未亡人雪女与诅咒戒指",
            subtitle: "新番 · 已完结",
            genre: "新番",
            images: { poster: "https://www.dmmiku.com/upload/vod/202610/07.jpg" }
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
          var data = await fetchProxyJson(ctx, "/api/dmmiku/list?cat=" + encodeURIComponent(cat));
          if (data && data.items && data.items.length) {
            console.log("dmmiku widget: proxy items=" + data.items.length);
            return { items: data.items };
          }
          console.log("dmmiku widget: proxy 0 items");
        } catch (e) {
          console.log("dmmiku widget: proxy failed: " + (e && e.message));
        }
        // 只显示占位这一条 = 取数据被拦或中转没通（跟 JavDB 扩展同一个信号约定）
        return { items: placeholderItems() };
      }
    },
    {
      type: "list",
      id: "main",
      title: "动漫MIKU列表",
      style: "grid",
      accepts: { sources: ["custom"], mediaTypes: ["tv"] },
      search: { id: "main" },
      cache: { ttlSeconds: 300 },
      tabs: async function (ctx, input) {
        return {
          tabs: [
            { id: "xinban", title: "新番" },
            { id: "wanjie", title: "完结" },
            { id: "hotxinban", title: "热门新番" },
            { id: "hotwanjie", title: "热门完结" }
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
          "/api/dmmiku/list?cat=" + encodeURIComponent(cat) + "&page=" + encodeURIComponent(page)
        );
        var items = (data && data.items) || [];
        console.log("dmmiku list: cat=" + cat + " page=" + page + " items=" + items.length + " hasNext=" + !!(data && data.hasNext));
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
      title: "动漫MIKU搜索",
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
          "/api/dmmiku/search?q=" + encodeURIComponent(query) + "&page=" + encodeURIComponent(page)
        );
        var items = (data && data.items) || [];
        console.log("dmmiku search: proxy items=" + items.length + " page=" + page);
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
      title: "动漫MIKU详情",
      accepts: { sources: ["custom"], mediaTypes: ["tv"] },
      cache: { ttlSeconds: 3600 },
      load: async function (ctx, input) {
        var id = splitRef(input.ref);
        if (!id || id === "dmmiku-list") {
          return null;
        }
        var data = await fetchProxyJson(ctx, "/api/dmmiku/detail?id=" + encodeURIComponent(id));
        console.log("dmmiku detail: proxy ok=" + !!(data && data.title) + " episodes=" + ((data && data.episodes && data.episodes.length) || 0));
        return data && data.title ? data : null;
      }
    },
    {
      type: "playback",
      id: "main",
      title: "动漫MIKU播放",
      accepts: { sources: ["custom"], mediaTypes: ["tv"] },
      cache: { ttlSeconds: 0 },
      sources: async function (ctx, input) {
        var id = splitRef(input.ref);
        if (!id || id === "dmmiku-list") {
          return [];
        }
        // 详情页选集后 App 带 season/episode 进来；没选集默认第 1 集。
        var ep = input.episode && input.episode > 0 ? input.episode : 1;
        var data = await fetchProxyJson(
          ctx,
          "/api/dmmiku/play?id=" + encodeURIComponent(id) + "&ep=" + encodeURIComponent(ep)
        );
        console.log("dmmiku playback: ep=" + ep + " proxy lines=" + ((data && data.lines && data.lines.length) || 0));
        return (data && data.lines) || [];
      }
    }
  ]
});

// ---------- 通用 ----------

function placeholderItems() {
  return [{
    ref: { source: "custom", id: "3671", mediaType: "tv" },
    title: "不擅交际的未亡人雪女与诅咒戒指",
    subtitle: "新番 · 已完结",
    genre: "新番",
    images: { poster: "https://www.dmmiku.com/upload/vod/202610/07.jpg" }
  }];
}

// ref id 是数字 id。
function splitRef(ref) {
  var id = (ref && ref.id) || "";
  var idx = id.indexOf("|");
  return idx === -1 ? id : id.slice(0, idx);
}

// 分类取值跟中转 DMMIKU_CATS 对齐；认不出的值一律按新番。
var DMMIKU_CATS = ["xinban", "wanjie", "hotxinban", "hotwanjie"];
function normalizeCat(cat) {
  return DMMIKU_CATS.indexOf(cat) === -1 ? "xinban" : cat;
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
  console.log("dmmiku proxy: " + url + " status=" + (res && res.status));
  if (!res || (res.status !== 200 && res.status !== 201)) {
    throw new ExtensionError({ code: "unavailable", message: "中转返回 " + (res ? res.status : "无响应"), retryable: true });
  }
  var data = res.data;
  if (typeof data === "string") {
    return JSON.parse(data);
  }
  return data;
}
