// 财新收藏 -> LilyFM 桥 v2
// 打开文章时记下真实地址，收藏时用该地址取全文转发 VPS 桥。
const RECEIVER = "http://100.73.255.62:18787/C6wTwFjJQAGxYIdCQJKQi4TAZ1ZCA6lU/caixin";
function done() { $done({}); }
try {
  const url = $request.url;
  const am = url.match(/articlev5\/(\d+)\/(\d+)\.html/);
  if (am) {
    $persistentStore.write(url.split("?")[0], "caixin_url_" + am[2]);
    done();
  } else {
    const m = url.match(/article_id=(\d+)/);
    if (!m) { done(); }
    else {
      const aid = m[1];
      const artUrl = $persistentStore.read("caixin_url_" + aid) || ("https://mappsv5.caixin.com/articlev5/" + aid.slice(3) + "/" + aid + ".html");
      const api = "https://caixin-surge.pages.dev/api?url=" + encodeURIComponent(artUrl) + "&fmt=json";
      $httpClient.get({ url: api }, (err, r, data) => {
        try {
          const d = JSON.parse(data);
          const body = (d.body || "").replace(/<[^>]+>/g, "\n").replace(/&nbsp;/g, " ").replace(/\n{3,}/g, "\n\n").trim();
          if (!body) { console.log("caixin: empty body " + aid + " " + artUrl); done(); return; }
          $httpClient.post({
            url: RECEIVER,
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ article_id: aid, title: d.title || ("财新文章 " + aid), content: body, summary: d.summary || "", author: d.author || "", url: artUrl })
          }, (err2, r2) => { console.log("caixin: post err=" + err2 + " status=" + (r2 && r2.status)); done(); });
        } catch (e) { console.log("caixin: " + e + " err=" + err); done(); }
      });
    }
  }
} catch (e) { console.log("caixin: " + e); done(); }
