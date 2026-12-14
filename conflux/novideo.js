// Conflux 扩展包：NO视频（novipnoad.uk）
// 追剧站：电影/欧美剧/日剧/韩剧/泰剧/港剧/台剧/土耳其剧/
// 动画/综艺/音乐/短片/其他，条目带字幕组标注。站方全站
// Cloudflare 拦机房 IP，列表/搜索/详情走 VPS 中转真浏览器
// 抓（conflux-javdb.lutqhysky.kdns.fr 的 /api/novideo/*）；
// 自家播放器 player.novipnoad.uk 同样拦机房且要完整性检查，
// 服务器侧挖不到流，播放按片名跨源补线（看剧AI/白嫖者/
// 努努多源深预检双线，同动漫MIKU/MythAV 先例），个别
// 冷门片（土耳其剧/音乐剧等）可能暂时没有可用源。
// v1.0.0（2026-12-14）：首版。首页小组件 poster-grid 手机
// 只显示 6 张是 Conflux 规则，看全部走标题箭头全屏 list
// （headerIntent: "list" + list 扩展，grid 样式，十三段分类）。
// ref 约定：{ source: "custom", id: "<分类路径>:<数字id>",
// mediaType: "movie" | "tv"（剧集 tv，详情页选集） }

var NV_CAT_OPTIONS = [
  { value: "movie", title: "电影" },
  { value: "western", title: "欧美剧" },
  { value: "japan", title: "日剧" },
  { value: "korea", title: "韩剧" },
  { value: "thailand", title: "泰剧" },
  { value: "hongkong", title: "港剧" },
  { value: "taiwan", title: "台剧" },
  { value: "turkey", title: "土耳其剧" },
  { value: "anime", title: "动画" },
  { value: "shows", title: "综艺" },
  { value: "music", title: "音乐" },
  { value: "short", title: "短片" },
  { value: "other", title: "其他" }
];

definePackage({
  id: "conflux.novideo",
  title: "NO视频",
  description: "NO视频：电影、欧美剧、日剧、韩剧、泰剧、动画；搜索选集，点播放看全片。",
  version: "1.0.0",
  icon: "https://conflux-javdb.lutqhysky.kdns.fr/icons/novideo.png",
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
      title: "NO视频",
      template: "poster-grid",
      headerIntent: "list",
      ref: { source: "custom", id: "novideo-list", mediaType: "movie" },
      params: [
        { name: "cat", title: "分类", type: "select", default: "movie", options: NV_CAT_OPTIONS }
      ],
      cache: { ttlSeconds: 300 },
      placeholderData: {
        items: [
          {
            ref: { source: "custom", id: "tv/japan:155273", mediaType: "tv" },
            title: "深夜食堂 第六季",
            subtitle: "日剧",
            genre: "日剧",
            images: { poster: "https://conflux-javdb.lutqhysky.kdns.fr/icons/novideo.png" }
          }
        ]
      },
      load: async function (ctx, input) {
        if (input.page) {
          return { items: [] };
        }
        var cat = catParam(input);
        try {
          var data = await fetchProxyJson(
            ctx,
            "/api/novideo/list?cat=" + encodeURIComponent(cat) + "&page=1"
          );
          if (data && data.items && data.items.length) {
            console.log("novideo widget: cat=" + cat + " items=" + data.items.length);
            return { items: data.items };
          }
        } catch (e) {
          console.log("novideo widget: proxy failed: " + (e && e.message));
        }
        return { items: placeholderItems() };
      }
    },
    {
      type: "list",
      id: "main",
      title: "NO视频列表",
      style: "grid",
      accepts: { sources: ["custom"], mediaTypes: ["movie", "tv"] },
      search: { id: "main" },
      cache: { ttlSeconds: 300 },
      tabs: async function (ctx, input) {
        return {
          tabs: NV_CAT_OPTIONS.map(function (c) {
            return { id: c.value, title: c.title };
          }),
          default: catParam(input)
        };
      },
      load: async function (ctx, input) {
        var cat = input.tab && isCat(input.tab) ? input.tab : catParam(input);
        var page = 1;
        if (input.page) {
          page = typeof input.page === "number" ? input.page : (input.page.page || 1);
        }
        var data = await fetchProxyJson(
          ctx,
          "/api/novideo/list?cat=" + encodeURIComponent(cat) +
            "&page=" + encodeURIComponent(page)
        );
        var items = (data && data.items) || [];
        console.log("novideo list: cat=" + cat + " page=" + page + " items=" + items.length + " hasNext=" + !!(data && data.hasNext));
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
      title: "NO视频搜索",
      cache: { ttlSeconds: 3600 },
      search: async function (ctx, input) {
        var query = (input.query || "").trim();
        if (!query) return { items: [] };
        var data = await fetchProxyJson(ctx, "/api/novideo/search?q=" + encodeURIComponent(query));
        var items = (data && data.items) || [];
        console.log("novideo search: q=" + query + " items=" + items.length);
        return { items: items };
      }
    },
    {
      type: "detail",
      id: "main",
      title: "NO视频详情",
      accepts: { sources: ["custom"], mediaTypes: ["movie", "tv"] },
      cache: { ttlSeconds: 3600 },
      load: async function (ctx, input) {
        var id = splitRef(input.ref);
        if (!id || id === "novideo-list") {
          return null;
        }
        var data = await fetchProxyJson(ctx, "/api/novideo/detail?id=" + encodeURIComponent(id));
        console.log("novideo detail: proxy ok=" + !!(data && data.title));
        return data && data.title ? data : null;
      }
    },
    {
      type: "playback",
      id: "main",
      title: "NO视频播放",
      accepts: { sources: ["custom"], mediaTypes: ["movie", "tv"] },
      cache: { ttlSeconds: 0 },
      sources: async function (ctx, input) {
        var id = splitRef(input.ref);
        if (!id || id === "novideo-list") {
          return [];
        }
        var ep = input.episode && input.episode > 0 ? input.episode : 1;
        var data = await fetchProxyJson(
          ctx,
          "/api/novideo/play?id=" + encodeURIComponent(id) + "&ep=" + encodeURIComponent(ep)
        );
        console.log("novideo playback: ep=" + ep + " proxy lines=" + ((data && data.lines && data.lines.length) || 0));
        return (data && data.lines) || [];
      }
    }
  ]
});

function isCat(v) {
  for (var i = 0; i < NV_CAT_OPTIONS.length; i++) {
    if (NV_CAT_OPTIONS[i].value === v) return true;
  }
  return false;
}

function catParam(input) {
  var cat = input && input.params && input.params.cat;
  return isCat(cat) ? cat : "movie";
}

function placeholderItems() {
  return [{
    ref: { source: "custom", id: "tv/japan:155273", mediaType: "tv" },
    title: "深夜食堂 第六季",
    subtitle: "日剧",
    genre: "日剧",
    images: { poster: "https://conflux-javdb.lutqhysky.kdns.fr/icons/novideo.png" }
  }];
}

function splitRef(ref) {
  return (ref && ref.id) || "";
}

var PROXY_HOST = "conflux-javdb.lutqhysky.kdns.fr";

async function fetchProxyJson(ctx, path) {
  var url = "https://" + PROXY_HOST + path;
  var res = await ctx.http.get(url, {
    headers: { Accept: "application/json" },
    followRedirects: true,
    timeoutMs: 120000
  });
  console.log("novideo proxy: " + url + " status=" + (res && res.status));
  if (!res || (res.status !== 200 && res.status !== 201)) {
    throw new ExtensionError({ code: "unavailable", message: "中转返回 " + (res ? res.status : "无响应"), retryable: true });
  }
  var data = res.data;
  if (typeof data === "string") {
    return JSON.parse(data);
  }
  return data;
}
