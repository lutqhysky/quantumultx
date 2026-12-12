// Conflux 扩展包：MissAVt 查片 + 站内播放
// 数据与播放都来自 MissAVt（missavt.com，挂 MissAV 牌子的仿站）：
// 最新更新、本周热门、中文字幕、无码破解、FC2、国产传媒，搜索、
// 详情、站内 HLS。站方普通请求就能打开，但仍走 VPS 中转
// conflux-javdb-proxy（普通请求优先、真浏览器兜底，播放解密
// 站方 api 拿真 m3u8，深预检后给中转线+直链双线），Conflux 只
// 跟中转域名说话。
// v1.0.0（2026-12-12）：首版。实测依据：列表 /sort/renew/、
// /sort/hot/ 各 20 页封顶，分类 /category/<码>/ 24 条/页、
// <路径>/<页>/ 翻页，总页数 data-last-page；搜索 /search/<词>/
// 模糊匹配；详情 /watch/<slug>/ JSON-LD；播放 packer 配置
// api/key/iv 解密得 jw-hls.jaduom.com m3u8（AES-128 分片）。
// 首页小组件 poster-grid 手机只显示 6 张是 Conflux 规则，看全部
// 走标题箭头全屏 list（headerIntent: "list" + list 扩展，顶部
// 按分类分段，往下滚自动翻页）。
// ref 约定：{ source: "custom", id: "<slug>", mediaType: "movie" }

definePackage({
  id: "conflux.missavt",
  title: "MissAVt",
  description: "MissAVt：最新更新、本周热门、中文字幕、无码破解、FC2、国产传媒。",
  version: "1.0.1",
  icon: "https://conflux-javdb.lutqhysky.kdns.fr/icons/missavt.png",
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
      id: "latest",
      title: "MissAVt 最新",
      template: "poster-grid",
      // 标题箭头打开全屏列表：App 拿这个 ref 在同源包里找 accepts 匹配
      // 且有 style 的 list 扩展（就是下面 id "main" 那个）。
      headerIntent: "list",
      ref: { source: "custom", id: "missavt-list", mediaType: "movie" },
      params: [
        { name: "cat", title: "列表", type: "select", default: "renew", options: [{ value: "renew", title: "最新更新" }, { value: "hot", title: "本周热门" }, { value: "zhongwen", title: "中文字幕" }, { value: "wuma", title: "无码破解" }, { value: "fc2", title: "FC2" }, { value: "guochan", title: "国产传媒" }] }
      ],
      cache: { ttlSeconds: 300 },
      placeholderData: {
        items: [
          {
            ref: { source: "custom", id: "jrze-087", mediaType: "movie" },
            title: "初拍人妻档案 伊吹由奈 JRZE-087",
            subtitle: "最新更新 · 1:59:46",
            genre: "最新更新",
            images: { poster: "https://missavt.com/video/webp/jrze-087.webp" }
          }
        ]
      },
      load: async function (ctx, input) {
        // 第一页已返回 24 条；带 page 再调是“展开全部”式的重复调用，
        // 回空避免重复条目（看全部走标题箭头的全屏 list）。
        if (input.page) {
          return { items: [] };
        }
        var cat = normalizeCat(input.params && input.params.cat);
        try {
          var data = await fetchProxyJson(ctx, "/api/missavt/list?cat=" + encodeURIComponent(cat));
          if (data && data.items && data.items.length) {
            console.log("MissAVt widget: proxy items=" + data.items.length);
            return { items: data.items };
          }
          console.log("MissAVt widget: proxy 0 items");
        } catch (e) {
          console.log("MissAVt widget: proxy failed: " + (e && e.message));
        }
        // 只显示占位这一条 = 取数据被拦或中转没通（跟 JavDB 扩展同一个信号约定）
        return { items: placeholderItems() };
      }
    },
    {
      type: "list",
      id: "main",
      title: "MissAVt 列表",
      style: "grid",
      accepts: { sources: ["custom"], mediaTypes: ["movie"] },
      search: { id: "main" },
      cache: { ttlSeconds: 300 },
      tabs: async function (ctx, input) {
        return {
          tabs: [
            { id: "renew", title: "最新更新" },
            { id: "hot", title: "本周热门" },
            { id: "zhongwen", title: "中文字幕" },
            { id: "wuma", title: "无码破解" },
            { id: "fc2", title: "FC2" },
            { id: "guochan", title: "国产传媒" }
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
        var data = await fetchProxyJson(ctx, "/api/missavt/list?cat=" + encodeURIComponent(cat) + "&page=" + encodeURIComponent(page));
        var items = (data && data.items) || [];
        console.log("MissAVt list: cat=" + cat + " page=" + page + " items=" + items.length + " hasNext=" + !!(data && data.hasNext));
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
      title: "MissAVt 搜索",
      cache: { ttlSeconds: 3600 },
      search: async function (ctx, input) {
        var query = (input.query || "").trim();
        if (!query) {
          return { items: [] };
        }
        var data = await fetchProxyJson(ctx, "/api/missavt/search?q=" + encodeURIComponent(query));
        console.log("MissAVt search: proxy items=" + ((data && data.items && data.items.length) || 0));
        return { items: (data && data.items) || [] };
      }
    },
    {
      type: "detail",
      id: "main",
      title: "MissAVt 详情",
      accepts: { sources: ["custom"], mediaTypes: ["movie"] },
      cache: { ttlSeconds: 60 },
      load: async function (ctx, input) {
        var id = splitRef(input.ref);
        if (!id) {
          return null;
        }
        var data = await fetchProxyJson(ctx, "/api/missavt/detail?id=" + encodeURIComponent(id));
        console.log("MissAVt detail: proxy ok=" + !!(data && data.title));
        return data && data.title ? data : null;
      }
    },
    {
      type: "playback",
      id: "main",
      title: "MissAVt 播放",
      accepts: { sources: ["custom"], mediaTypes: ["movie"] },
      cache: { ttlSeconds: 0 },
      sources: async function (ctx, input) {
        var id = splitRef(input.ref);
        if (!id) {
          return [];
        }
        // 中转返回中转线（排第一）+ 直链，原样透传。
        var data = await fetchProxyJson(ctx, "/api/missavt/play?id=" + encodeURIComponent(id));
        console.log("MissAVt playback: proxy lines=" + ((data && data.lines && data.lines.length) || 0));
        return (data && data.lines) || [];
      }
    }
  ]
});

// ---------- 通用 ----------

function placeholderItems() {
  return [{
    ref: { source: "custom", id: "jrze-087", mediaType: "movie" },
    title: "初拍人妻档案 伊吹由奈 JRZE-087",
    subtitle: "最新更新 · 1:59:46",
    genre: "最新更新",
    images: { poster: "https://missavt.com/video/webp/jrze-087.webp" }
  }];
}

// ref id 是 slug（番号或中文标题），原样用。
function splitRef(ref) {
  return (ref && ref.id) || "";
}

// 分类取值跟中转对齐；认不出的值一律按最新更新。
var MISSAVT_CATS = ["renew", "hot", "zhongwen", "wuma", "fc2", "guochan"];
function normalizeCat(cat) {
  return MISSAVT_CATS.indexOf(cat) === -1 ? "renew" : cat;
}

// VPS 中转代理：抓页面解析成 JSON，播放给中转线 + 直链双线。
var PROXY_HOST = "conflux-javdb.lutqhysky.kdns.fr";

async function fetchProxyJson(ctx, path) {
  var url = "https://" + PROXY_HOST + path;
  var res = await ctx.http.get(url, {
    headers: { Accept: "application/json" },
    followRedirects: true,
    timeoutMs: 60000
  });
  console.log("MissAVt proxy: " + url + " status=" + (res && res.status));
  if (!res || (res.status !== 200 && res.status !== 201)) {
    throw new ExtensionError({ code: "unavailable", message: "中转返回 " + (res ? res.status : "无响应"), retryable: true });
  }
  var data = res.data;
  if (typeof data === "string") {
    return JSON.parse(data);
  }
  return data;
}
