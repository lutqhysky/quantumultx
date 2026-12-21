// Conflux 扩展包：黄豆短剧查剧 + 选集播放
// 数据来自黄豆短剧（cocoaview.cc，成人短剧，一部剧多集）：最新、
// 排行、限免、大神精选、国风古装、都市现代、穿越重生、异术超能、
// AI漫剧、擦边短剧，搜索、详情选集。站方接口加密（AES+gzip），
// 走 VPS 中转 conflux-javdb-proxy 解密解析，扩展只跟中转域名
// 说话；免费集直连站方全长 HLS，VIP 集完整流经第三方解析站
// （解析站挂了 VIP 集播不了），中转深预检后中转线在前、直链第二。
// v1.0.0（2026-12-22）：首版。实测依据：解锁模块脚本给出加密
// 逻辑，设备登录免签；列表 12 条/页（page 须字符串）；详情选集
// seq/type；《小姨你好香》第 5 集解析线 401 秒全长、720x1278
// h264+aac 双轨。站方搜索忽略关键词，中转扫列表标题匹配。
// 条目 mediaType 用 tv，详情页选集后按集取线路。首页小组件
// poster-grid 手机只显示 6 张是 Conflux 规则，看全部走标题
// 箭头全屏 list（headerIntent: "list" + list 扩展，十段分类）。
// 未成年指向条目全滤。
// ref 约定：{ source: "custom", id: "<drama hex id>", mediaType: "tv" }

definePackage({
  id: "conflux.cocoaview",
  title: "黄豆短剧",
  description: "黄豆短剧：最新、排行、限免、大神精选、国风古装、都市现代；点开选集播放。",
  version: "1.0.0",
  icon: "https://conflux-javdb.lutqhysky.kdns.fr/icons/cocoaview.png",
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
      title: "黄豆短剧",
      template: "poster-grid",
      // 标题箭头打开全屏列表：App 拿这个 ref 在同源包里找 accepts 匹配
      // 且有 style 的 list 扩展（就是下面 id "main" 那个）。
      headerIntent: "list",
      ref: { source: "custom", id: "cocoaview-list", mediaType: "tv" },
      params: [
        { name: "cat", title: "列表", type: "select", default: "latest", options: [{ value: "latest", title: "最新" }, { value: "rank", title: "排行" }, { value: "limited", title: "限免" }, { value: "topic1", title: "大神精选" }, { value: "topic2", title: "国风古装" }, { value: "topic3", title: "都市现代" }, { value: "topic4", title: "穿越重生" }, { value: "topic5", title: "异术超能" }, { value: "topic6", title: "AI漫剧" }, { value: "topic7", title: "擦边短剧" }] }
      ],
      cache: { ttlSeconds: 300 },
      placeholderData: {
        items: [
          {
            ref: { source: "custom", id: "248ed89ad01799f8", mediaType: "tv" },
            title: "小姨你好香",
            subtitle: "最新 · 更新至12集",
            genre: "最新",
            images: { poster: "https://conflux-javdb.lutqhysky.kdns.fr/icons/cocoaview.png" }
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
          var data = await fetchProxyJson(ctx, "/api/cocoaview/list?cat=" + encodeURIComponent(cat));
          if (data && data.items && data.items.length) {
            console.log("Cocoa widget: proxy items=" + data.items.length);
            return { items: data.items };
          }
          console.log("Cocoa widget: proxy 0 items");
        } catch (e) {
          console.log("Cocoa widget: proxy failed: " + (e && e.message));
        }
        // 只显示占位这一条 = 取数据被拦或中转没通（跟 JavDB 扩展同一个信号约定）
        return { items: placeholderItems() };
      }
    },
    {
      type: "list",
      id: "main",
      title: "黄豆短剧列表",
      style: "grid",
      accepts: { sources: ["custom"], mediaTypes: ["tv"] },
      search: { id: "main" },
      cache: { ttlSeconds: 300 },
      tabs: async function (ctx, input) {
        return {
          tabs: [
            { id: "latest", title: "最新" },
            { id: "rank", title: "排行" },
            { id: "limited", title: "限免" },
            { id: "topic1", title: "大神精选" },
            { id: "topic2", title: "国风古装" },
            { id: "topic3", title: "都市现代" },
            { id: "topic4", title: "穿越重生" },
            { id: "topic5", title: "异术超能" },
            { id: "topic6", title: "AI漫剧" },
            { id: "topic7", title: "擦边短剧" }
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
          "/api/cocoaview/list?cat=" + encodeURIComponent(cat) + "&page=" + encodeURIComponent(page)
        );
        var items = (data && data.items) || [];
        console.log("Cocoa list: cat=" + cat + " page=" + page + " items=" + items.length + " hasNext=" + !!(data && data.hasNext));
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
      title: "黄豆短剧搜索",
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
          "/api/cocoaview/search?q=" + encodeURIComponent(query) + "&page=" + encodeURIComponent(page)
        );
        var items = (data && data.items) || [];
        console.log("Cocoa search: proxy items=" + items.length + " page=" + page);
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
      title: "黄豆短剧详情",
      accepts: { sources: ["custom"], mediaTypes: ["tv"] },
      cache: { ttlSeconds: 3600 },
      load: async function (ctx, input) {
        var id = splitRef(input.ref);
        if (!id || id === "cocoaview-list") {
          return null;
        }
        var data = await fetchProxyJson(ctx, "/api/cocoaview/detail?id=" + encodeURIComponent(id));
        console.log("Cocoa detail: proxy ok=" + !!(data && data.title) + " episodes=" + ((data && data.episodes && data.episodes.length) || 0));
        return data && data.title ? data : null;
      }
    },
    {
      type: "playback",
      id: "main",
      title: "黄豆短剧播放",
      accepts: { sources: ["custom"], mediaTypes: ["tv"] },
      cache: { ttlSeconds: 0 },
      sources: async function (ctx, input) {
        var id = splitRef(input.ref);
        if (!id || id === "cocoaview-list") {
          return [];
        }
        // 详情页选集后 App 带 season/episode 进来；没选集默认第 1 集。
        var ep = input.episode && input.episode > 0 ? input.episode : 1;
        var data = await fetchProxyJson(
          ctx,
          "/api/cocoaview/play?id=" + encodeURIComponent(id) + "&ep=" + encodeURIComponent(ep)
        );
        console.log("Cocoa playback: ep=" + ep + " proxy lines=" + ((data && data.lines && data.lines.length) || 0));
        return (data && data.lines) || [];
      }
    }
  ]
});

// ---------- 通用 ----------

function placeholderItems() {
  return [{
    ref: { source: "custom", id: "248ed89ad01799f8", mediaType: "tv" },
    title: "小姨你好香",
    subtitle: "最新 · 更新至12集",
    genre: "最新",
    images: { poster: "https://conflux-javdb.lutqhysky.kdns.fr/icons/cocoaview.png" }
  }];
}

// ref id 是 drama hex id。
function splitRef(ref) {
  var id = (ref && ref.id) || "";
  var idx = id.indexOf("|");
  return idx === -1 ? id : id.slice(0, idx);
}

// 分类取值跟中转对齐；认不出的值一律按最新。
var COCOA_CATS = ["latest", "rank", "limited", "topic1", "topic2", "topic3", "topic4", "topic5", "topic6", "topic7"];
function normalizeCat(cat) {
  return COCOA_CATS.indexOf(cat) === -1 ? "latest" : cat;
}

// VPS 中转代理：解密站方接口解析成 JSON，播放中转线在前、直链第二，深预检后返回。
var PROXY_HOST = "conflux-javdb.lutqhysky.kdns.fr";

async function fetchProxyJson(ctx, path) {
  var url = "https://" + PROXY_HOST + path;
  var res = await ctx.http.get(url, {
    headers: { Accept: "application/json" },
    followRedirects: true,
    timeoutMs: 60000
  });
  console.log("Cocoa proxy: " + url + " status=" + (res && res.status));
  if (!res || (res.status !== 200 && res.status !== 201)) {
    throw new ExtensionError({ code: "unavailable", message: "中转返回 " + (res ? res.status : "无响应"), retryable: true });
  }
  var data = res.data;
  if (typeof data === "string") {
    return JSON.parse(data);
  }
  return data;
}
