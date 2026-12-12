// Conflux 扩展包：中文字幕（射手网 assrt.net）
// 播放器字幕服务：播电影/电视剧/动漫时 App 把标题、季集交给
// match，扩展经 VPS 中转去射手网搜中文字幕，file 返回中转
// 解压转码好的单个 srt 文件地址。无必填参数，安装后自动启用
// 一份（Conflux 文档 user/subtitle）。
// v1.0.0（2026-12-12）：首版。字幕源实测：射手网网页搜索/
// 详情/下载普通请求全通、免登录（API 要注册 token，不用）；
// SubHD 搜索通但下载被 Cloudflare 拦，字幕库 zimuku 是防火墙
// 页，OpenSubtitles 要 API key，都不用。下载包多为 zip，中转
// 7z 解压选简体文件、编码统一 UTF-8。剧集 hit id 带季集，
// 包内按 SxxEyy 选对应集文件。

definePackage({
  id: "conflux.subtitle",
  title: "中文字幕",
  description: "中文字幕：播电影电视剧时自动搜射手网中文字幕，简体优先。",
  version: "1.0.0",
  icon: "https://conflux-javdb.lutqhysky.kdns.fr/icons/subtitle.png",
  engine: 1,
  permissions: {
    network: [
      "https://conflux-javdb.lutqhysky.kdns.fr"
    ]
  },
  settings: [],
  extensions: [
    {
      type: "subtitle",
      id: "main",
      title: "中文字幕（射手）",
      cache: { ttlSeconds: 3600 },
      match: async function (ctx, input) {
        var q = buildQuery(input);
        if (!q) return [];
        try {
          var hits = await searchProxy(ctx, q, input.season, input.episode);
          console.log("subtitle match: q=" + q + " hits=" + hits.length);
          return hits;
        } catch (e) {
          console.log("subtitle match failed: " + (e && e.message));
          return [];
        }
      },
      search: async function (ctx, input) {
        var q = (input.query || "").trim();
        if (!q) return [];
        try {
          var hits = await searchProxy(ctx, q, input.season, input.episode);
          console.log("subtitle search: q=" + q + " hits=" + hits.length);
          return hits;
        } catch (e) {
          console.log("subtitle search failed: " + (e && e.message));
          return [];
        }
      },
      file: async function (ctx, input) {
        var hit = input.hit;
        if (!hit || !hit.id) return null;
        try {
          var data = await fetchProxyJson(ctx, "/api/subtitle/file?id=" + encodeURIComponent(hit.id));
          if (data && data.url) {
            console.log("subtitle file: " + data.url);
            return { url: data.url, fileName: data.fileName || "subtitle.srt" };
          }
        } catch (e) {
          console.log("subtitle file failed: " + (e && e.message));
        }
        return null;
      }
    }
  ]
});

// 标题清洗：去掉季集后缀、年份括号、画质标记，射手按片名搜最准。
function buildQuery(input) {
  var title = (input.title || "").trim();
  if (!title && input.fileName) {
    title = input.fileName
      .replace(/\.[a-z0-9]{2,4}$/i, "")
      .replace(/[._]+/g, " ")
      .replace(/\b(19|20)\d{2}\b.*$/, "")
      .replace(/\b(1080p|720p|2160p|4k|bluray|web[- ]?dl|webrip|hdtv|x26[45]|hevc)\b.*$/i, "")
      .trim();
  }
  title = title
    .replace(/第[一二三四五六七八九十\d]+季.*$/, "")
    .replace(/\s*season\s*\d+.*$/i, "")
    .replace(/\s*\(\d{4}\)\s*$/, "")
    .trim();
  return title;
}

async function searchProxy(ctx, q, season, episode) {
  var path = "/api/subtitle/search?q=" + encodeURIComponent(q);
  if (season && episode) {
    path += "&season=" + encodeURIComponent(season) + "&episode=" + encodeURIComponent(episode);
  }
  var data = await fetchProxyJson(ctx, path);
  return (data && data.hits) || [];
}

var PROXY_HOST = "conflux-javdb.lutqhysky.kdns.fr";

async function fetchProxyJson(ctx, path) {
  var url = "https://" + PROXY_HOST + path;
  var res = await ctx.http.get(url, {
    headers: { Accept: "application/json" },
    followRedirects: true,
    timeoutMs: 60000
  });
  console.log("subtitle proxy: " + url + " status=" + (res && res.status));
  if (!res || (res.status !== 200 && res.status !== 201)) {
    throw new ExtensionError({ code: "unavailable", message: "中转返回 " + (res ? res.status : "无响应"), retryable: true });
  }
  var data = res.data;
  if (typeof data === "string") {
    return JSON.parse(data);
  }
  return data;
}
