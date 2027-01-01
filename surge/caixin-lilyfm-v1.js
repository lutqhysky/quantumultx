// 财新收藏 -> LilyFM 桥
// 收藏文章时取正文转发到 VPS 桥，桥投递 LilyFM 生成播客。
const RECEIVER = "http://100.73.255.62:18787/C6wTwFjJQAGxYIdCQJKQi4TAZ1ZCA6lU/caixin";
function done() { $done({}); }
try {
  const m = $request.url.match(/article_id=(\d+)/);
  if (!m) { done(); }
  else {
    const aid = m[1];
    const chan = aid.slice(3);
    const artUrl = "https://mappsv5.caixin.com/articlev5/" + chan + "/" + aid + ".html";
    const api = "https://caixin-surge.pages.dev/api?url=" + encodeURIComponent(artUrl) + "&fmt=json";
    $httpClient.get({ url: api }, (err, r, data) => {
      try {
        const d = JSON.parse(data);
        const body = (d.body || "").replace(/<[^>]+>/g, "\n").replace(/&nbsp;/g, " ").replace(/\n{3,}/g, "\n\n").trim();
        $httpClient.post({
          url: RECEIVER,
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ article_id: aid, title: d.title || ("财新文章 " + aid), content: body, summary: d.summary || "", author: d.author || "", url: artUrl })
        }, (err2, r2) => { console.log("caixin: post err=" + err2 + " status=" + (r2 && r2.status)); done(); });
      } catch (e) { console.log("caixin: " + e + " err=" + err); done(); }
    });
  }
} catch (e) { console.log("caixin: " + e); done(); }
