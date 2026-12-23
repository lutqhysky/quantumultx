// Conflux 扩展包：禁漫天堂查片 + 站内播放
// 数据与播放都来自禁漫天堂（18mh.net）：3D动漫、H动漫、AI短剧、
// 国产视频、日本AV、无码流出、高清AV、同人热播，搜索、详情、
// 站内 HLS。站方普通请求就能打开，但仍走 VPS 中转
// conflux-javdb-proxy（普通请求优先、真浏览器兜底，播放直链排
// 第一、另给 HLS 中转线并做深预检，封面加密图由中转解密缩略），
// Conflux 只跟中转域名说话。
// v1.0.0（2026-12-12）：首版。实测依据：分类 /mv/all/<码> 20 条/
// 页（3D动漫 8306 部 416 页，H动漫/国产视频/日本AV/高清AV 分页
// 尾页恒 500 是站方封顶）；搜索 /mv/search/<词> 20 条/页；详情
// /mv/detail/<数字id> 内嵌 _detail_ JSON，播放 /media/m3u8 带
// token（约 3 小时），媒体列表、AES 加密分片 .ts。首页小组件
// poster-grid 手机只显示 6 张是 Conflux 规则，看全部走标题箭头
// 全屏 list（headerIntent: "list" + list 扩展，顶部按分类分段，
// 往下滚自动翻页）。
// v1.0.2（2026-12-23）：AI短剧选集。短剧条目 mediaType tv、
// 详情带 episodes，选集后 playback 带 ep 按集取线；站方前 2 集
// 免费全长，第 3 集起网页只给 15 秒预览（选集与线路名已标注）。
// 普通单片保持 movie。接口带 v=2，中转对旧版保持 movie 形状。
// ref 约定：{ source: "custom", id: "<详情数字id>", mediaType: "movie"|"tv" }

definePackage({
  id: "conflux.jinman",
  title: "禁漫天堂",
  description: "禁漫天堂：3D动漫、H动漫、AI短剧选集、国产视频、日本AV、无码流出、高清AV、同人热播。",
  version: "1.0.2",
  icon: "https://conflux-javdb.lutqhysky.kdns.fr/icons/jinman.png",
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
      title: "禁漫天堂",
      template: "poster-grid",
      // 标题箭头打开全屏列表：App 拿这个 ref 在同源包里找 accepts 匹配
      // 且有 style 的 list 扩展（就是下面 id "main" 那个）。
      headerIntent: "list",
      ref: { source: "custom", id: "jinman-list", mediaType: "movie" },
      params: [
        { name: "cat", title: "列表", type: "select", default: "3ddm", options: [{ value: "3ddm", title: "3D动漫" }, { value: "hdm", title: "H动漫" }, { value: "aidj", title: "AI短剧" }, { value: "gcsp", title: "国产视频" }, { value: "rbav", title: "日本AV" }, { value: "wmlc", title: "无码流出" }, { value: "gqav", title: "高清AV" }, { value: "trrb", title: "同人热播" }] }
      ],
      cache: { ttlSeconds: 300 },
      placeholderData: {
        items: [
          {
            ref: { source: "custom", id: "75453", mediaType: "movie" },
            title: "第一次玩性爱机器人，这触感太真实了",
            subtitle: "3D动漫 · 17分33秒",
            genre: "3D动漫"
          }
        ]
      },
      load: async function (ctx, input) {
        // 第一页已返回 20 条；带 page 再调是“展开全部”式的重复调用，
        // 回空避免重复条目（看全部走标题箭头的全屏 list）。
        if (input.page) {
          return { items: [] };
        }
        var cat = normalizeCat(input.params && input.params.cat);
        try {
          var data = await fetchProxyJson(ctx, "/api/jinman/list?v=2&cat=" + encodeURIComponent(cat));
          if (data && data.items && data.items.length) {
            console.log("Jinman widget: proxy items=" + data.items.length);
            return { items: data.items };
          }
          console.log("Jinman widget: proxy 0 items");
        } catch (e) {
          console.log("Jinman widget: proxy failed: " + (e && e.message));
        }
        // 只显示占位这一条 = 取数据被拦或中转没通（跟 JavDB 扩展同一个信号约定）
        return { items: placeholderItems() };
      }
    },
    {
      type: "list",
      id: "main",
      title: "禁漫天堂列表",
      style: "grid",
      accepts: { sources: ["custom"], mediaTypes: ["movie", "tv"] },
      search: { id: "main" },
      cache: { ttlSeconds: 300 },
      tabs: async function (ctx, input) {
        return {
          tabs: [
            { id: "3ddm", title: "3D动漫" },
            { id: "hdm", title: "H动漫" },
            { id: "aidj", title: "AI短剧" },
            { id: "gcsp", title: "国产视频" },
            { id: "rbav", title: "日本AV" },
            { id: "wmlc", title: "无码流出" },
            { id: "gqav", title: "高清AV" },
            { id: "trrb", title: "同人热播" }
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
        var data = await fetchProxyJson(ctx, "/api/jinman/list?v=2&cat=" + encodeURIComponent(cat) + "&page=" + encodeURIComponent(page));
        var items = (data && data.items) || [];
        console.log("Jinman list: cat=" + cat + " page=" + page + " items=" + items.length + " hasNext=" + !!(data && data.hasNext));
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
      title: "禁漫天堂搜索",
      cache: { ttlSeconds: 3600 },
      search: async function (ctx, input) {
        var query = (input.query || "").trim();
        if (!query) {
          return { items: [] };
        }
        var data = await fetchProxyJson(ctx, "/api/jinman/search?v=2&q=" + encodeURIComponent(query));
        console.log("Jinman search: proxy items=" + ((data && data.items && data.items.length) || 0));
        return { items: (data && data.items) || [] };
      }
    },
    {
      type: "detail",
      id: "main",
      title: "禁漫天堂详情",
      accepts: { sources: ["custom"], mediaTypes: ["movie", "tv"] },
      cache: { ttlSeconds: 60 },
      load: async function (ctx, input) {
        var id = splitRef(input.ref);
        if (!id || !/^\d+$/.test(id)) {
          return null;
        }
        var data = await fetchProxyJson(ctx, "/api/jinman/detail?v=2&id=" + encodeURIComponent(id));
        console.log("Jinman detail: proxy ok=" + !!(data && data.title) + " episodes=" + ((data && data.episodes && data.episodes.length) || 0));
        return data && data.title ? data : null;
      }
    },
    {
      type: "playback",
      id: "main",
      title: "禁漫天堂播放",
      accepts: { sources: ["custom"], mediaTypes: ["movie", "tv"] },
      cache: { ttlSeconds: 0 },
      sources: async function (ctx, input) {
        var id = splitRef(input.ref);
        if (!id || !/^\d+$/.test(id)) {
          return [];
        }
        // 短剧选集后 App 带 season/episode；tv 没选集默认第 1 集，
        // 单片不带 ep（中转保持旧行为）。中转线在前、直链第二。
        var path = "/api/jinman/play?id=" + encodeURIComponent(id);
        var ep = input.episode && input.episode > 0 ? input.episode : 0;
        if (!ep && input.ref && input.ref.mediaType === "tv") ep = 1;
        if (ep) path += "&ep=" + encodeURIComponent(ep);
        var data = await fetchProxyJson(ctx, path);
        console.log("Jinman playback: ep=" + ep + " proxy lines=" + ((data && data.lines && data.lines.length) || 0));
        return (data && data.lines) || [];
      }
    }
  ]
});

// ---------- 通用 ----------

function placeholderItems() {
  return [{
    ref: { source: "custom", id: "75453", mediaType: "movie" },
    title: "第一次玩性爱机器人，这触感太真实了",
    subtitle: "3D动漫 · 17分33秒",
    genre: "3D动漫"
  }];
}

function splitRef(ref) {
  var id = (ref && ref.id) || "";
  var idx = id.indexOf("|");
  return idx === -1 ? id : id.slice(0, idx);
}

// 分类取值跟中转对齐；认不出的值一律按 3D动漫。
var JINMAN_CATS = ["3ddm", "hdm", "aidj", "gcsp", "rbav", "wmlc", "gqav", "trrb"];
function normalizeCat(cat) {
  return JINMAN_CATS.indexOf(cat) === -1 ? "3ddm" : cat;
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
  console.log("Jinman proxy: " + url + " status=" + (res && res.status));
  if (!res || (res.status !== 200 && res.status !== 201)) {
    throw new ExtensionError({ code: "unavailable", message: "中转返回 " + (res ? res.status : "无响应"), retryable: true });
  }
  var data = res.data;
  if (typeof data === "string") {
    return JSON.parse(data);
  }
  return data;
}
