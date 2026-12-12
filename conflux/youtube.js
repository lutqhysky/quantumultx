// Conflux 扩展包：YouTube（爱吃橙子的申公豹频道 + 搜索）
// 数据经 VPS 中转 yt-dlp 解析（宿主机二进制+deno，机房 IP 实测
// 无登录墙）：频道列表、搜索、详情、播放。googlevideo 地址绑
// 解析 IP，手机直链播不了，两条线都走中转：720p HLS（音视频
// 分离，中转合成带音频轨主列表）排第一，360p 合并 MP4 中转
// 排第二，卡了切第二条。
// v1.0.0（2026-12-12）：首版。频道 UCsFyZ0FBhnV9XLAvAPUC8aw
// flat-playlist 30 条/页，搜索 ytsearch30，播放现解析缓存
// 10 分钟（地址约 6 小时过期）。首页小组件 poster-grid 手机
// 只显示 6 张是 Conflux 规则，看全部走标题箭头全屏 list
// （headerIntent: "list" + list 扩展）。
// ref 约定：{ source: "custom", id: "<videoId>", mediaType: "movie" }

definePackage({
  id: "conflux.youtube",
  title: "YouTube",
  description: "YouTube：爱吃橙子的申公豹频道视频，另可搜索全站；中转播放。",
  version: "1.0.0",
  icon: "https://conflux-javdb.lutqhysky.kdns.fr/icons/youtube.png",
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
      title: "申公豹频道",
      template: "poster-grid",
      headerIntent: "list",
      ref: { source: "custom", id: "youtube-list", mediaType: "movie" },
      params: [],
      cache: { ttlSeconds: 300 },
      placeholderData: {
        items: [
          {
            ref: { source: "custom", id: "SeehpTQuuOY", mediaType: "movie" },
            title: "假如大明王朝1566全员穿上正确的明制汉服质感拉满",
            subtitle: "爱吃橙子的申公豹",
            genre: "YouTube",
            images: { poster: "https://i.ytimg.com/vi/SeehpTQuuOY/hq720.jpg" }
          }
        ]
      },
      load: async function (ctx, input) {
        if (input.page) {
          return { items: [] };
        }
        try {
          var data = await fetchProxyJson(ctx, "/api/youtube/list?cat=channel&page=1");
          if (data && data.items && data.items.length) {
            console.log("youtube widget: proxy items=" + data.items.length);
            return { items: data.items };
          }
        } catch (e) {
          console.log("youtube widget: proxy failed: " + (e && e.message));
        }
        return { items: placeholderItems() };
      }
    },
    {
      type: "list",
      id: "main",
      title: "YouTube列表",
      style: "grid",
      accepts: { sources: ["custom"], mediaTypes: ["movie"] },
      search: { id: "main" },
      cache: { ttlSeconds: 300 },
      tabs: async function (ctx, input) {
        return {
          tabs: [{ id: "channel", title: "申公豹频道" }],
          default: "channel"
        };
      },
      load: async function (ctx, input) {
        var page = 1;
        if (input.page) {
          page = typeof input.page === "number" ? input.page : (input.page.page || 1);
        }
        var data = await fetchProxyJson(
          ctx,
          "/api/youtube/list?cat=channel&page=" + encodeURIComponent(page)
        );
        var items = (data && data.items) || [];
        console.log("youtube list: page=" + page + " items=" + items.length + " hasNext=" + !!(data && data.hasNext));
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
      title: "YouTube搜索",
      cache: { ttlSeconds: 3600 },
      search: async function (ctx, input) {
        var query = (input.query || "").trim();
        if (!query) return { items: [] };
        var data = await fetchProxyJson(ctx, "/api/youtube/search?q=" + encodeURIComponent(query));
        var items = (data && data.items) || [];
        console.log("youtube search: q=" + query + " items=" + items.length);
        return { items: items };
      }
    },
    {
      type: "detail",
      id: "main",
      title: "YouTube详情",
      accepts: { sources: ["custom"], mediaTypes: ["movie"] },
      cache: { ttlSeconds: 3600 },
      load: async function (ctx, input) {
        var id = splitRef(input.ref);
        if (!id || id === "youtube-list") {
          return null;
        }
        var data = await fetchProxyJson(ctx, "/api/youtube/detail?id=" + encodeURIComponent(id));
        console.log("youtube detail: proxy ok=" + !!(data && data.title));
        return data && data.title ? data : null;
      }
    },
    {
      type: "playback",
      id: "main",
      title: "YouTube播放",
      accepts: { sources: ["custom"], mediaTypes: ["movie"] },
      cache: { ttlSeconds: 0 },
      sources: async function (ctx, input) {
        var id = splitRef(input.ref);
        if (!id || id === "youtube-list") {
          return [];
        }
        var data = await fetchProxyJson(ctx, "/api/youtube/play?id=" + encodeURIComponent(id));
        console.log("youtube playback: proxy lines=" + ((data && data.lines && data.lines.length) || 0));
        return (data && data.lines) || [];
      }
    }
  ]
});

function placeholderItems() {
  return [{
    ref: { source: "custom", id: "SeehpTQuuOY", mediaType: "movie" },
    title: "假如大明王朝1566全员穿上正确的明制汉服质感拉满",
    subtitle: "爱吃橙子的申公豹",
    genre: "YouTube",
    images: { poster: "https://i.ytimg.com/vi/SeehpTQuuOY/hq720.jpg" }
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
  console.log("youtube proxy: " + url + " status=" + (res && res.status));
  if (!res || (res.status !== 200 && res.status !== 201)) {
    throw new ExtensionError({ code: "unavailable", message: "中转返回 " + (res ? res.status : "无响应"), retryable: true });
  }
  var data = res.data;
  if (typeof data === "string") {
    return JSON.parse(data);
  }
  return data;
}
