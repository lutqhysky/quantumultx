// 财新收藏 -> LilyFM 桥 v3
// 打开文章时存下页面全文，标星时投递存好的全文。
const RECEIVER = "http://100.73.255.62:18787/C6wTwFjJQAGxYIdCQJKQi4TAZ1ZCA6lU/caixin";
function done() { $done({}); }
function strip(html) {
  return html.replace(/<script[\s\S]*?<\/script>/gi, " ").replace(/<style[\s\S]*?<\/style>/gi, " ")
    .replace(/<[^>]+>/g, "\n").replace(/&nbsp;/g, " ").replace(/&amp;/g, "&")
    .replace(/[ \t]+/g, " ").replace(/\n{3,}/g, "\n\n").trim();
}
try {
  const url = $request.url;
  const am = url.match(/articlev5\/(\d+)\/(\d+)\.html/);
  if (am) {
    const body = ($response && $response.body) || "";
    const tm = body.match(/<title>([^<]+)<\/title>/i);
    const text = strip(body);
    if (text.length > 500) {
      $persistentStore.write(JSON.stringify({ title: tm ? tm[1].trim() : "", content: text, url: url.split("?")[0] }), "caixin_art_" + am[2]);
      console.log("caixin: stored " + am[2] + " len=" + text.length);
    }
    done();
  } else {
    const m = url.match(/article_id=(\d+)/);
    if (!m) { done(); }
    else {
      const aid = m[1];
      const saved = $persistentStore.read("caixin_art_" + aid);
      if (!saved) { console.log("caixin: no stored article " + aid); done(); }
      else {
        const d = JSON.parse(saved);
        $httpClient.post({
          url: RECEIVER,
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ article_id: aid, title: d.title || ("财新文章 " + aid), content: d.content, summary: "", author: "", url: d.url })
        }, (err2, r2) => { console.log("caixin: post err=" + err2 + " status=" + (r2 && r2.status)); done(); });
      }
    }
  }
} catch (e) { console.log("caixin: " + e); done(); }
