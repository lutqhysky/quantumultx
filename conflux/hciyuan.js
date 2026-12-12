// Conflux 扩展包：H次元查片 + 站内播放
// 数据与播放都来自 H次元（h-ciyuan.com）：里番、同人动画、里番
// 合集，搜索、详情/选集、站内播放。站方有 Cloudflare，普通请求
// 403，全部走 VPS 中转 conflux-javdb-proxy（真浏览器抓站，播放
// voe 嵌入解码后给中转线排第一、mp4 直链第二并做深预检），
// Conflux 只跟中转域名说话。
// v1.0.0（2026-12-12）：首版。实测依据：分类 /category/<slug>/
// 18 条/页（里番 140 页、同人动画 18 页、里番系列合集 3 页）；
// 搜索 ?s=<词>；详情 ?p=<文章id>，合集多页文章选集
// ?p=&page=<话>；播放 voe.sx 嵌入 master.m3u8 + mp4。首页小组件
// poster-grid 手机只显示 6 张是 Conflux 规则，看全部走标题箭头
// 全屏 list（headerIntent: "list" + list 扩展，顶部按分类分段，
// 往下滚自动翻页）。
// ref 约定：{ source: "custom", id: "<文章数字id>" 或
// "p:<url编码路径>", mediaType: "movie" | "tv" }（合集 tv 选集）

definePackage({
  id: "conflux.hciyuan",
  title: "H次元",
  description: "H次元：里番、同人动画、里番合集；点开选集播放。",
  version: "1.0.1",
  icon: "https://conflux-javdb.lutqhysky.kdns.fr/icons/hciyuan.png",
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
      title: "H次元",
      template: "poster-grid",
      // 标题箭头打开全屏列表：App 拿这个 ref 在同源包里找 accepts 匹配
      // 且有 style 的 list 扩展（就是下面 id "main" 那个）。
      headerIntent: "list",
      ref: { source: "custom", id: "hciyuan-list", mediaType: "movie" },
      params: [
        { name: "cat", title: "列表", type: "select", default: "lifan", options: [{ value: "lifan", title: "里番" }, { value: "tongren", title: "同人动画" }, { value: "heji", title: "里番合集" }] }
      ],
      cache: { ttlSeconds: 300 },
      placeholderData: {
        items: [
          {
            ref: { source: "custom", id: "143389", mediaType: "movie" },
            title: "『里番｜日文｜在线观看｜附下载』NTR骑士 第2话：强势的女骑士，训练生的专属啦啦队",
            subtitle: "里番",
            genre: "里番"
          }
        ]
      },
      load: async function (ctx, input) {
        // 第一页已返回 18 条；带 page 再调是“展开全部”式的重复调用，
        // 回空避免重复条目（看全部走标题箭头的全屏 list）。
        if (input.page) {
          return { items: [] };
        }
        var cat = normalizeCat(input.params && input.params.cat);
        try {
          var data = await fetchProxyJson(ctx, "/api/hciyuan/list?cat=" + encodeURIComponent(cat));
          if (data && data.items && data.items.length) {
            console.log("Hciyuan widget: proxy items=" + data.items.length);
            return { items: data.items };
          }
          console.log("Hciyuan widget: proxy 0 items");
        } catch (e) {
          console.log("Hciyuan widget: proxy failed: " + (e && e.message));
        }
        // 只显示占位这一条 = 取数据被拦或中转没通（跟 JavDB 扩展同一个信号约定）
        return { items: placeholderItems() };
      }
    },
    {
      type: "list",
      id: "main",
      title: "H次元列表",
      style: "grid",
      accepts: { sources: ["custom"], mediaTypes: ["movie", "tv"] },
      search: { id: "main" },
      cache: { ttlSeconds: 300 },
      tabs: async function (ctx, input) {
        return {
          tabs: [
            { id: "lifan", title: "里番" },
            { id: "tongren", title: "同人动画" },
            { id: "heji", title: "里番合集" }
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
        var data = await fetchProxyJson(ctx, "/api/hciyuan/list?cat=" + encodeURIComponent(cat) + "&page=" + encodeURIComponent(page));
        var items = (data && data.items) || [];
        console.log("Hciyuan list: cat=" + cat + " page=" + page + " items=" + items.length + " hasNext=" + !!(data && data.hasNext));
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
      title: "H次元搜索",
      cache: { ttlSeconds: 3600 },
      search: async function (ctx, input) {
        var query = (input.query || "").trim();
        if (!query) {
          return { items: [] };
        }
        var data = await fetchProxyJson(ctx, "/api/hciyuan/search?q=" + encodeURIComponent(query));
        console.log("Hciyuan search: proxy items=" + ((data && data.items && data.items.length) || 0));
        return { items: (data && data.items) || [] };
      }
    },
    {
      type: "detail",
      id: "main",
      title: "H次元详情",
      accepts: { sources: ["custom"], mediaTypes: ["movie", "tv"] },
      cache: { ttlSeconds: 60 },
      load: async function (ctx, input) {
        var id = splitRef(input.ref);
        if (!id || !validId(id)) {
          return null;
        }
        var data = await fetchProxyJson(ctx, "/api/hciyuan/detail?id=" + encodeURIComponent(id));
        console.log("Hciyuan detail: proxy ok=" + !!(data && data.title));
        return data && data.title ? data : null;
      }
    },
    {
      type: "playback",
      id: "main",
      title: "H次元播放",
      accepts: { sources: ["custom"], mediaTypes: ["movie", "tv"] },
      cache: { ttlSeconds: 0 },
      sources: async function (ctx, input) {
        var id = splitRef(input.ref);
        if (!id || !validId(id)) {
          return [];
        }
        // 详情页选集后 App 带 season/episode 进来；没选集默认第 1 话。
        var ep = input.episode && input.episode > 0 ? input.episode : 1;
        // 中转返回中转线 + mp4 直链，原样透传。
        var data = await fetchProxyJson(ctx, "/api/hciyuan/play?id=" + encodeURIComponent(id) + "&ep=" + encodeURIComponent(ep));
        console.log("Hciyuan playback: ep=" + ep + " proxy lines=" + ((data && data.lines && data.lines.length) || 0));
        return (data && data.lines) || [];
      }
    }
  ]
});

// ---------- 通用 ----------

function placeholderItems() {
  return [{
    ref: { source: "custom", id: "143389", mediaType: "movie" },
    title: "『里番｜日文｜在线观看｜附下载』NTR骑士 第2话：强势的女骑士，训练生的专属啦啦队",
    subtitle: "里番",
    genre: "里番"
  }];
}

function splitRef(ref) {
  var id = (ref && ref.id) || "";
  var idx = id.indexOf("|");
  return idx === -1 ? id : id.slice(0, idx);
}

function validId(id) {
  return /^\d+$/.test(id) || /^p:[A-Za-z0-9%._~!$&'()*+,;=:@\/-]+$/.test(id);
}

// 分类取值跟中转对齐；认不出的值一律按里番。
var HCIYUAN_CATS = ["lifan", "tongren", "heji"];
function normalizeCat(cat) {
  return HCIYUAN_CATS.indexOf(cat) === -1 ? "lifan" : cat;
}

// VPS 中转代理：真浏览器抓页面解析成 JSON，播放给中转 + 直链双线。
var PROXY_HOST = "conflux-javdb.lutqhysky.kdns.fr";

async function fetchProxyJson(ctx, path) {
  var url = "https://" + PROXY_HOST + path;
  var res = await ctx.http.get(url, {
    headers: { Accept: "application/json" },
    followRedirects: true,
    timeoutMs: 120000
  });
  console.log("Hciyuan proxy: " + url + " status=" + (res && res.status));
  if (!res || (res.status !== 200 && res.status !== 201)) {
    throw new ExtensionError({ code: "unavailable", message: "中转返回 " + (res ? res.status : "无响应"), retryable: true });
  }
  var data = res.data;
  if (typeof data === "string") {
    return JSON.parse(data);
  }
  return data;
}
