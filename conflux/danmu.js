// Conflux 扩展包：弹幕（聚合+B站）
// 播放器弹幕服务：播片时 App 把标题、季集交给 match，扩展经
// VPS 中转按标题匹配弹幕，comments 返回弹幕 cue。
// v1.1.0（2026-12-14）：接自建聚合 danmu-api（腾讯/爱奇艺/
// 优酷/芒果/B站等），影视覆盖补齐，B站直连兜底。
// 无必填参数，安装后自动启用一份（Conflux 文档 danmu）。
// v1.0.0（2026-12-14）：首版。源实测：弹弹play API 要
// appId/appSecret（无 key 回 403，不注册账号不用）；B站免登录
// 全通（搜索/选集/弹幕 XML，凡人修仙传第 1 集 3600 条）。
// B站番剧/国创覆盖好，电影/电视剧版权少（流浪地球只有第 3
// 部、庆余年无），匹配不上返回空、不乱配。自动匹配只认标题
// 归一化全等 + 季号对齐；手动 search 放宽到包含匹配。

definePackage({
id: "conflux.danmu",
title: "弹幕",
description: "弹幕：播动漫影视时自动匹配腾讯/爱奇艺/优酷/芒果/B站弹幕，播放器弹幕列表里选。",
version: "1.1.0",
icon: "https://conflux-javdb.lutqhysky.kdns.fr/icons/danmu.png",
engine: 1,
permissions: {
network: [
"https://conflux-javdb.lutqhysky.kdns.fr"
]
},
settings: [],
extensions: [
{
type: "danmu",
id: "main",
title: "弹幕（聚合）",
cache: { ttlSeconds: 3600},
match: async function (ctx, input) {
var q = buildQuery(input);
if (!q) return [];
try {
var path = "/api/danmu/match?q=" + encodeURIComponent(q);
if (input.season) path += "&season=" + encodeURIComponent(input.season);
if (input.episode) path += "&episode=" + encodeURIComponent(input.episode);
var data = await fetchProxyJson(ctx, path);
var matches = (data && data.matches) || [];
console.log("danmu match: q=" + q + " matches=" + matches.length);
return matches;
} catch (e) {
console.log("danmu match failed: " + (e && e.message));
return [];
}
},
search: async function (ctx, input) {
var q = (input.query || "").trim();
if (!q) return [];
try {
var data = await fetchProxyJson(ctx, "/api/danmu/search?q=" + encodeURIComponent(q));
var matches = (data && data.matches) || [];
console.log("danmu search: q=" + q + " matches=" + matches.length);
return matches;
} catch (e) {
console.log("danmu search failed: " + (e && e.message));
return [];
}
},
episodes: async function (ctx, input) {
var match = input.match;
if (!match ||!match.id) return [];
try {
var data = await fetchProxyJson(ctx, "/api/danmu/episodes?id=" + encodeURIComponent(match.id));
var episodes = (data && data.episodes) || [];
console.log("danmu episodes: " + match.id + " count=" + episodes.length);
return episodes;
} catch (e) {
console.log("danmu episodes failed: " + (e && e.message));
return [];
}
},
comments: async function (ctx, input) {
var ep = input.episode || (input.match && input.match.episode);
var epId = ep && ep.id? String(ep.id): "";
var cid = epId.replace(/^cid:/, "");
var isAgg = /^agg:\d+$/.test(epId);
if (!isAgg && !/^\d+$/.test(cid)) return [];
try {
var path = isAgg? "/api/danmu/comments?ep=" + encodeURIComponent(epId)
: "/api/danmu/comments?cid=" + encodeURIComponent(cid);
if (input.segment) {
if (typeof input.segment.start === "number") path += "&start=" + input.segment.start;
if (typeof input.segment.end === "number") path += "&end=" + input.segment.end;
}
var data = await fetchProxyJson(ctx, path);
var cues = (data && data.cues) || [];
console.log("danmu comments: ep=" + epId + " cues=" + cues.length);
return cues;
} catch (e) {
console.log("danmu comments failed: " + (e && e.message));
return [];
}
}
}
]
});

// 标题清洗：去掉画质/字幕组标记；季号保留（中转靠它对齐季），
// 年份括号保留无妨（中转归一化会剥）。
function buildQuery(input) {
var title = (input.title || "").trim();
if (!title && input.fileName) {
title = input.fileName
.replace(/\.[a-z0-9]{2,4}$/i, "")
.replace(/[._]+/g, " ")
.replace(/\b(19|20)\d{2}\b.*$/, "")
.replace(/\b(1080p|720p|2160p|4k|bluray|web[-]?dl|webrip|hdtv|x26[45]|hevc)\b.*$/i, "")
.replace(/\bS\d{1,2}E\d{1,4}\b.*$/i, "")
.trim();
}
title = title
.replace(/]*】/g, " ")
.replace(/\[[^\]]*\]/g, " ")
.replace(/\s+/g, " ")
.trim();
return title;
}

var PROXY_HOST = "conflux-javdb.lutqhysky.kdns.fr";

async function fetchProxyJson(ctx, path) {
var url = "https://" + PROXY_HOST + path;
var res = await ctx.http.get(url, {
headers: { Accept: "application/json"},
followRedirects: true,
timeoutMs: 60000
});
console.log("danmu proxy: " + url + " status=" + (res && res.status));
if (!res || (res.status!== 200 && res.status!== 201)) {
throw new ExtensionError({ code: "unavailable", message: "中转返回 " + (res? res.status: "无响应"), retryable: true});
}
var data = res.data;
if (typeof data === "string") {
return JSON.parse(data);
}
return data;
}
