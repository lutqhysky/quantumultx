// Conflux 扩展包：电台随身听（找Tab）
// 数据来自找Tab 电台随身听（zhaotab.com/radio）：全国 384 个
// 广播电台（中央台、各省市音乐/新闻/交通/文艺台、香港电台），
// 按分类选台、搜台名/省份/频率。纯音频直播，播放黑屏属正常。
// 电台清单内嵌在站方前端文件里，中转现抓解析、缓存 1 小时；
// 播放双线直链在前、中转在后，中转深预检直播流。Conflux 只
// 跟中转域名说话。
// v1.0.0（2026-12-13）：首版。实测依据：清单 384 个台（新闻
// 129/音乐 66/交通 51/综合 44/生活 33/文艺 27/经济 25/戏曲
// 6/体育 3，省份 33 个），381 个直播 HLS + 3 个 mp3 流，VPS
// 侧抽验流可拉、ffprobe 音频轨。首页小组件 poster-grid 手机
// 只显示 6 张是 Conflux 规则，看全部走标题箭头全屏 list
// （headerIntent: "list" + list 扩展，list 样式，十二段分类）。
// ref 约定：{ source: "custom", id: "<站方电台 id>", mediaType: "movie" }

definePackage({
  id: "conflux.radio",
  title: "电台随身听",
  description: "电台随身听：全国 384 个广播电台，新闻、音乐、交通、文艺；点开直接听。",
  version: "1.0.0",
  icon: "https://conflux-javdb.lutqhysky.kdns.fr/icons/radio.png",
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
      title: "电台随身听",
      template: "poster-grid",
      // 标题箭头打开全屏列表：App 拿这个 ref 在同源包里找 accepts 匹配
      // 且有 style 的 list 扩展（就是下面 id "main" 那个）。
      headerIntent: "list",
      ref: { source: "custom", id: "radio-list", mediaType: "movie" },
      params: [
        {
          name: "cat", title: "分类", type: "select", default: "all",
          options: [
            { value: "all", title: "全部" },
            { value: "quanguo", title: "全国" },
            { value: "shanxi", title: "山西" },
            { value: "xinwen", title: "新闻" },
            { value: "yinyue", title: "音乐" },
            { value: "jiaotong", title: "交通" },
            { value: "zonghe", title: "综合" },
            { value: "wenyi", title: "文艺" },
            { value: "shenghuo", title: "生活" },
            { value: "jingji", title: "经济" },
            { value: "xiqu", title: "戏曲" },
            { value: "tiyu", title: "体育" }
          ]
        }
      ],
      cache: { ttlSeconds: 300 },
      placeholderData: {
        items: [
          {
            ref: { source: "custom", id: "835070cd-bf45-4e48-88a4-e9f9a0d7dd9e", mediaType: "movie" },
            title: "CNR-1 中国之声",
            subtitle: "全国 · 新闻",
            genre: "全部",
            images: { poster: "https://conflux-javdb.lutqhysky.kdns.fr/icons/radio.png" }
          }
        ]
      },
      load: async function (ctx, input) {
        // 第一页已返回 60 个台；带 page 再调是“展开全部”式的重复调用，
        // 回空避免重复条目（看全部走标题箭头的全屏 list）。
        if (input.page) {
          return { items: [] };
        }
        var cat = normalizeCat(input.params && input.params.cat);
        try {
          var data = await fetchProxyJson(ctx, "/api/radio/list?cat=" + encodeURIComponent(cat));
          if (data && data.items && data.items.length) {
            console.log("radio widget: proxy items=" + data.items.length);
            return { items: data.items };
          }
          console.log("radio widget: proxy 0 items");
        } catch (e) {
          console.log("radio widget: proxy failed: " + (e && e.message));
        }
        // 只显示占位这一个 = 取数据被拦或中转没通（跟 JavDB 扩展同一个信号约定）
        return { items: placeholderItems() };
      }
    },
    {
      type: "list",
      id: "main",
      title: "电台随身听",
      style: "list",
      accepts: { sources: ["custom"], mediaTypes: ["movie"] },
      search: { id: "main" },
      cache: { ttlSeconds: 300 },
      tabs: async function (ctx, input) {
        return {
          tabs: RADIO_CAT_OPTIONS.map(function (c) {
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
          "/api/radio/list?cat=" + encodeURIComponent(cat) +
            "&page=" + encodeURIComponent(page)
        );
        var items = (data && data.items) || [];
        console.log("radio list: cat=" + cat + " page=" + page + " items=" + items.length + " hasNext=" + !!(data && data.hasNext));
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
      title: "电台搜索",
      cache: { ttlSeconds: 3600 },
      search: async function (ctx, input) {
        var query = (input.query || "").trim();
        if (!query) {
          return { items: [] };
        }
        var data = await fetchProxyJson(ctx, "/api/radio/search?q=" + encodeURIComponent(query));
        console.log("radio search: proxy items=" + ((data && data.items && data.items.length) || 0));
        return { items: (data && data.items) || [] };
      }
    },
    {
      type: "detail",
      id: "main",
      title: "电台详情",
      accepts: { sources: ["custom"], mediaTypes: ["movie"] },
      cache: { ttlSeconds: 60 },
      load: async function (ctx, input) {
        var id = (input.ref && input.ref.id) || "";
        if (!id || id === "radio-list") {
          return null;
        }
        var data = await fetchProxyJson(ctx, "/api/radio/detail?id=" + encodeURIComponent(id));
        console.log("radio detail: proxy ok=" + !!(data && data.title));
        return data && data.title ? data : null;
      }
    },
    {
      type: "playback",
      id: "main",
      title: "电台播放",
      accepts: { sources: ["custom"], mediaTypes: ["movie"] },
      cache: { ttlSeconds: 0 },
      sources: async function (ctx, input) {
        var id = (input.ref && input.ref.id) || "";
        if (!id || id === "radio-list") {
          return [];
        }
        // 中转深预检直播流，返回直链 + 中转双线，原样透传。
        var data = await fetchProxyJson(ctx, "/api/radio/play?id=" + encodeURIComponent(id));
        console.log("radio playback: proxy lines=" + ((data && data.lines && data.lines.length) || 0));
        return (data && data.lines) || [];
      }
    }
  ]
});

// ---------- 通用 ----------

function placeholderItems() {
  return [{
    ref: { source: "custom", id: "835070cd-bf45-4e48-88a4-e9f9a0d7dd9e", mediaType: "movie" },
    title: "CNR-1 中国之声",
    subtitle: "全国 · 新闻",
    genre: "全部",
    images: { poster: "https://conflux-javdb.lutqhysky.kdns.fr/icons/radio.png" }
  }];
}

// 分类取值跟中转对齐；认不出的值一律按全部。
var RADIO_CAT_OPTIONS = [
  { value: "all", title: "全部" },
  { value: "quanguo", title: "全国" },
  { value: "shanxi", title: "山西" },
  { value: "xinwen", title: "新闻" },
  { value: "yinyue", title: "音乐" },
  { value: "jiaotong", title: "交通" },
  { value: "zonghe", title: "综合" },
  { value: "wenyi", title: "文艺" },
  { value: "shenghuo", title: "生活" },
  { value: "jingji", title: "经济" },
  { value: "xiqu", title: "戏曲" },
  { value: "tiyu", title: "体育" }
];
function normalizeCat(cat) {
  for (var i = 0; i < RADIO_CAT_OPTIONS.length; i++) {
    if (RADIO_CAT_OPTIONS[i].value === cat) return cat;
  }
  return "all";
}

// VPS 中转代理：现抓站方清单解析成 JSON，播放深预检直播流。
var PROXY_HOST = "conflux-javdb.lutqhysky.kdns.fr";

async function fetchProxyJson(ctx, path) {
  var url = "https://" + PROXY_HOST + path;
  var res = await ctx.http.get(url, {
    headers: { Accept: "application/json" },
    followRedirects: true,
    timeoutMs: 60000
  });
  console.log("radio proxy: " + url + " status=" + (res && res.status));
  if (!res || (res.status !== 200 && res.status !== 201)) {
    throw new ExtensionError({ code: "unavailable", message: "中转返回 " + (res ? res.status : "无响应"), retryable: true });
  }
  var data = res.data;
  if (typeof data === "string") {
    return JSON.parse(data);
  }
  return data;
}
