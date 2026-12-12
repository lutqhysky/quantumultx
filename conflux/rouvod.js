// Conflux 扩展包：肉视频 RouVOD 查片 + 站内播放
// 数据与播放都来自肉视频（rouvod.xyz，国产 AV 存量站）：國產AV、
// 麻豆傳媒、OnlyFans、自拍流出、探花、日本，搜索、详情、站内
// HLS。站方普通请求就能打开，但仍走 VPS 中转 conflux-javdb-proxy
// （普通请求优先、真浏览器兜底，播放直链排第一、另给 HLS 中转线
// 并做深预检），Conflux 只跟中转域名说话。
// v1.0.0（2026-12-12）：首版。实测依据：分类 /t/<标签> 24 条/页，
// 翻页 ?order=&page=N（站方总页数恒 422 是全站数不可信，中转按
// 满页判断还有没有下一页）；搜索 /search?q=<词>（简体词可用）；
// 详情 /v/<cuid> 内嵌 DPlayer m3u8（s1.namefastvod.xyz，分片是
// .jpg 伪装 TS）。首页小组件 poster-grid 手机只显示 6 张是 Conflux
// 规则，看全部走标题箭头全屏 list（headerIntent: "list" + list
// 扩展，顶部按分类分段，往下滚自动翻页）。
// ref 约定：{ source: "custom", id: "<cuid>", mediaType: "movie" }

definePackage({
  id: "conflux.rouvod",
  title: "肉视频",
  description: "肉视频：国产AV、麻豆传媒、OnlyFans、自拍流出、探花、日本。",
  version: "1.0.1",
  icon: "https://conflux-javdb.lutqhysky.kdns.fr/icons/rouvod.png",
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
      title: "肉视频",
      template: "poster-grid",
      // 标题箭头打开全屏列表：App 拿这个 ref 在同源包里找 accepts 匹配
      // 且有 style 的 list 扩展（就是下面 id "main" 那个）。
      headerIntent: "list",
      ref: { source: "custom", id: "rouvod-list", mediaType: "movie" },
      params: [
        { name: "cat", title: "列表", type: "select", default: "guochan", options: [{ value: "guochan", title: "國產AV" }, { value: "madou", title: "麻豆傳媒" }, { value: "onlyfans", title: "OnlyFans" }, { value: "zipai", title: "自拍流出" }, { value: "tanhua", title: "探花" }, { value: "riben", title: "日本" }] }
      ],
      cache: { ttlSeconds: 300 },
      placeholderData: {
        items: [
          {
            ref: { source: "custom", id: "cm3mhlzdc0000vn20ujg0jb6j", mediaType: "movie" },
            title: "探花纹身正妹蛮力狂操把妹子爽翻",
            subtitle: "探花 · 720P · 41分20秒",
            genre: "探花",
            images: { poster: "https://s1.namefastvod.xyz/static//rou/cover/cm3mhlzdc0000vn20ujg0jb6j.jpg" }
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
          var data = await fetchProxyJson(ctx, "/api/rouvod/list?cat=" + encodeURIComponent(cat));
          if (data && data.items && data.items.length) {
            console.log("RouVOD widget: proxy items=" + data.items.length);
            return { items: data.items };
          }
          console.log("RouVOD widget: proxy 0 items");
        } catch (e) {
          console.log("RouVOD widget: proxy failed: " + (e && e.message));
        }
        // 只显示占位这一条 = 取数据被拦或中转没通（跟 JavDB 扩展同一个信号约定）
        return { items: placeholderItems() };
      }
    },
    {
      type: "list",
      id: "main",
      title: "肉视频列表",
      style: "grid",
      accepts: { sources: ["custom"], mediaTypes: ["movie"] },
      search: { id: "main" },
      cache: { ttlSeconds: 300 },
      tabs: async function (ctx, input) {
        return {
          tabs: [
            { id: "guochan", title: "國產AV" },
            { id: "madou", title: "麻豆傳媒" },
            { id: "onlyfans", title: "OnlyFans" },
            { id: "zipai", title: "自拍流出" },
            { id: "tanhua", title: "探花" },
            { id: "riben", title: "日本" }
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
        var data = await fetchProxyJson(ctx, "/api/rouvod/list?cat=" + encodeURIComponent(cat) + "&page=" + encodeURIComponent(page));
        var items = (data && data.items) || [];
        console.log("RouVOD list: cat=" + cat + " page=" + page + " items=" + items.length + " hasNext=" + !!(data && data.hasNext));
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
      title: "肉视频搜索",
      cache: { ttlSeconds: 3600 },
      search: async function (ctx, input) {
        var query = (input.query || "").trim();
        if (!query) {
          return { items: [] };
        }
        var data = await fetchProxyJson(ctx, "/api/rouvod/search?q=" + encodeURIComponent(query));
        console.log("RouVOD search: proxy items=" + ((data && data.items && data.items.length) || 0));
        return { items: (data && data.items) || [] };
      }
    },
    {
      type: "detail",
      id: "main",
      title: "肉视频详情",
      accepts: { sources: ["custom"], mediaTypes: ["movie"] },
      cache: { ttlSeconds: 60 },
      load: async function (ctx, input) {
        var id = splitRef(input.ref);
        if (!id) {
          return null;
        }
        var data = await fetchProxyJson(ctx, "/api/rouvod/detail?id=" + encodeURIComponent(id));
        console.log("RouVOD detail: proxy ok=" + !!(data && data.title));
        return data && data.title ? data : null;
      }
    },
    {
      type: "playback",
      id: "main",
      title: "肉视频播放",
      accepts: { sources: ["custom"], mediaTypes: ["movie"] },
      cache: { ttlSeconds: 0 },
      sources: async function (ctx, input) {
        var id = splitRef(input.ref);
        if (!id) {
          return [];
        }
        // 中转返回直链 + HLS 中转线，原样透传。
        var data = await fetchProxyJson(ctx, "/api/rouvod/play?id=" + encodeURIComponent(id));
        console.log("RouVOD playback: proxy lines=" + ((data && data.lines && data.lines.length) || 0));
        return (data && data.lines) || [];
      }
    }
  ]
});

// ---------- 通用 ----------

function placeholderItems() {
  return [{
    ref: { source: "custom", id: "cm3mhlzdc0000vn20ujg0jb6j", mediaType: "movie" },
    title: "探花纹身正妹蛮力狂操把妹子爽翻",
    subtitle: "探花 · 720P · 41分20秒",
    genre: "探花",
    images: { poster: "https://s1.namefastvod.xyz/static//rou/cover/cm3mhlzdc0000vn20ujg0jb6j.jpg" }
  }];
}

function splitRef(ref) {
  var id = (ref && ref.id) || "";
  var idx = id.indexOf("|");
  return idx === -1 ? id : id.slice(0, idx);
}

// 分类取值跟中转对齐；认不出的值一律按國產AV。
var ROUVOD_CATS = ["guochan", "madou", "onlyfans", "zipai", "tanhua", "riben"];
function normalizeCat(cat) {
  return ROUVOD_CATS.indexOf(cat) === -1 ? "guochan" : cat;
}

// VPS 中转代理：抓页面解析成 JSON，播放给直链 + HLS 中转双线。
var PROXY_HOST = "conflux-javdb.lutqhysky.kdns.fr";

async function fetchProxyJson(ctx, path) {
  var url = "https://" + PROXY_HOST + path;
  var res = await ctx.http.get(url, {
    headers: { Accept: "application/json" },
    followRedirects: true,
    timeoutMs: 60000
  });
  console.log("RouVOD proxy: " + url + " status=" + (res && res.status));
  if (!res || (res.status !== 200 && res.status !== 201)) {
    throw new ExtensionError({ code: "unavailable", message: "中转返回 " + (res ? res.status : "无响应"), retryable: true });
  }
  var data = res.data;
  if (typeof data === "string") {
    return JSON.parse(data);
  }
  return data;
}
