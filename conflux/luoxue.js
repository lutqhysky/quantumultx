// Conflux 扩展包：洛雪TV 影视搜索播放
// 数据来自洛雪TV（tv.lxyy.club，影视聚合站）：热榜、电影、电视剧、
// 动漫、国产电影，搜索、详情选集。只做影视，不做直播/短剧。
// 站方普通请求就能打开，但仍走 VPS 中转 conflux-javdb-proxy 解析
// （列表走站方 TMDB 接口/热榜，搜索/详情走站方采集源聚合接口，
// 播放多源逐条深预检），扩展只跟中转域名说话；线路是直链（排
// 第一）+ 中转线（排第二），由中转深预检后返回。
// v1.0.0（2026-12-12）：首版。实测依据：热榜 /api/ranking.php
// （682 条，TMDB id+海报）；分类走 /api/tmdb.php?path=discover/*
// （站方 catalog-categories.js 同款参数）；搜索
// /api/proxy.php?action=search&wd=&page=1（8 个采集源聚合，裸调
// 能通，可能 need_captcha）；详情 action=detail&source=&id=
// （episodes 按线路分组，mj/360zy/jl/dytt/ik/md 是直给 m3u8，
// qilin/fy 是官方平台链接需解析、只作兜底不优先）。列表条目
// ref 是 tmdb:<movie|tv>:<id>，详情时中转按标题匹配采集源选集；
// 搜索条目 ref 是 src:<源>:<id>。首页小组件 poster-grid 手机只
// 显示 6 张是 Conflux 规则，看全部走标题箭头全屏 list
// （headerIntent: "list" + list 扩展，顶部按分类分段，往下滚
// 自动翻页）。

definePackage({
  id: "conflux.luoxue",
  title: "洛雪TV",
  description: "洛雪TV：影视热榜、电影、电视剧、动漫；搜索选集播放。",
  version: "1.0.1",
  icon: "https://conflux-javdb.lutqhysky.kdns.fr/icons/luoxue.png",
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
      title: "洛雪TV",
      template: "poster-grid",
      headerIntent: "list",
      ref: { source: "custom", id: "luoxue-list", mediaType: "movie" },
      params: [
        { name: "cat", title: "列表", type: "select", default: "hot", options: [{ value: "hot", title: "热榜" }, { value: "movie", title: "电影" }, { value: "tv", title: "电视剧" }, { value: "anime", title: "动漫" }, { value: "cnmovie", title: "国产电影" }] }
      ],
      cache: { ttlSeconds: 300 },
      placeholderData: {
        items: [
          {
            ref: { source: "custom", id: "tmdb:movie:535167", mediaType: "movie" },
            title: "流浪地球",
            subtitle: "2019 · 科幻",
            genre: "电影",
            images: { poster: "https://empimage.slcache.com/metadata/artwork/tmdb/movie/535167/poster/f1ad06f0357d15d3689c2f3e7a809130831e6aa68a7cd13aecebf2f273182e14.webp" }
          }
        ]
      },
      load: async function (ctx, input) {
        if (input.page) {
          return { items: [] };
        }
        var cat = normalizeCat(input.params && input.params.cat);
        try {
          var data = await fetchProxyJson(ctx, "/api/luoxue/list?cat=" + encodeURIComponent(cat));
          if (data && data.items && data.items.length) {
            console.log("luoxue widget: proxy items=" + data.items.length);
            return { items: data.items };
          }
          console.log("luoxue widget: proxy 0 items");
        } catch (e) {
          console.log("luoxue widget: proxy failed: " + (e && e.message));
        }
        return { items: placeholderItems() };
      }
    },
    {
      type: "list",
      id: "main",
      title: "洛雪TV列表",
      style: "grid",
      accepts: { sources: ["custom"], mediaTypes: ["movie", "tv"] },
      search: { id: "main" },
      cache: { ttlSeconds: 300 },
      tabs: async function (ctx, input) {
        return {
          tabs: [
            { id: "hot", title: "热榜" },
            { id: "movie", title: "电影" },
            { id: "tv", title: "电视剧" },
            { id: "anime", title: "动漫" },
            { id: "cnmovie", title: "国产电影" }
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
          "/api/luoxue/list?cat=" + encodeURIComponent(cat) + "&page=" + encodeURIComponent(page)
        );
        var items = (data && data.items) || [];
        console.log("luoxue list: cat=" + cat + " page=" + page + " items=" + items.length + " hasNext=" + !!(data && data.hasNext));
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
      title: "洛雪TV搜索",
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
          "/api/luoxue/search?q=" + encodeURIComponent(query) + "&page=" + encodeURIComponent(page)
        );
        var items = (data && data.items) || [];
        console.log("luoxue search: proxy items=" + items.length + " page=" + page);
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
      title: "洛雪TV详情",
      accepts: { sources: ["custom"], mediaTypes: ["movie", "tv"] },
      cache: { ttlSeconds: 3600 },
      load: async function (ctx, input) {
        var id = splitRef(input.ref);
        if (!id || id === "luoxue-list") {
          return null;
        }
        var data = await fetchProxyJson(ctx, "/api/luoxue/detail?id=" + encodeURIComponent(id));
        console.log("luoxue detail: proxy ok=" + !!(data && data.title) + " episodes=" + ((data && data.episodes && data.episodes.length) || 0));
        return data && data.title ? data : null;
      }
    },
    {
      type: "playback",
      id: "main",
      title: "洛雪TV播放",
      accepts: { sources: ["custom"], mediaTypes: ["movie", "tv"] },
      cache: { ttlSeconds: 0 },
      sources: async function (ctx, input) {
        var id = splitRef(input.ref);
        if (!id || id === "luoxue-list") {
          return [];
        }
        var ep = input.episode && input.episode > 0 ? input.episode : 1;
        var data = await fetchProxyJson(
          ctx,
          "/api/luoxue/play?id=" + encodeURIComponent(id) + "&ep=" + encodeURIComponent(ep)
        );
        console.log("luoxue playback: ep=" + ep + " proxy lines=" + ((data && data.lines && data.lines.length) || 0));
        return (data && data.lines) || [];
      }
    }
  ]
});

// ---------- 通用 ----------

function placeholderItems() {
  return [{
    ref: { source: "custom", id: "tmdb:movie:535167", mediaType: "movie" },
    title: "流浪地球",
    subtitle: "2019 · 科幻",
    genre: "电影",
    images: { poster: "https://empimage.slcache.com/metadata/artwork/tmdb/movie/535167/poster/f1ad06f0357d15d3689c2f3e7a809130831e6aa68a7cd13aecebf2f273182e14.webp" }
  }];
}

function splitRef(ref) {
  return (ref && ref.id) || "";
}

var LUOXUE_CATS = ["hot", "movie", "tv", "anime", "cnmovie"];
function normalizeCat(cat) {
  return LUOXUE_CATS.indexOf(cat) === -1 ? "hot" : cat;
}

var PROXY_HOST = "conflux-javdb.lutqhysky.kdns.fr";

async function fetchProxyJson(ctx, path) {
  var url = "https://" + PROXY_HOST + path;
  var res = await ctx.http.get(url, {
    headers: { Accept: "application/json" },
    followRedirects: true,
    timeoutMs: 60000
  });
  console.log("luoxue proxy: " + url + " status=" + (res && res.status));
  if (!res || (res.status !== 200 && res.status !== 201)) {
    throw new ExtensionError({ code: "unavailable", message: "中转返回 " + (res ? res.status : "无响应"), retryable: true });
  }
  var data = res.data;
  if (typeof data === "string") {
    return JSON.parse(data);
  }
  return data;
}
