// 简讯点赞 -> LilyFM 桥 (列表同步版)
// 简讯打开时拉取点赞列表转发到 VPS 桥，桥去重后把新点赞投递 LilyFM 生成播客。
const RECEIVER = "http://100.73.255.62:18787/C6wTwFjJQAGxYIdCQJKQi4TAZ1ZCA6lU/jianxun_list";
function done() { $done({}); }
try {
  const now = Date.now();
  const last = parseInt($persistentStore.read("jianxun_last_sync") || "0");
  if (now - last < 10 * 60 * 1000) { done(); }
  else {
    $persistentStore.write(String(now), "jianxun_last_sync");
    const headers = Object.assign({}, $request.headers);
    delete headers["Content-Length"]; delete headers["content-length"];
    $httpClient.get({
      url: "https://api.tipsoon.com/api/v1/person/getlikearticle?page=1&perpage=20",
      headers: headers
    }, (err, r, data) => {
      try {
        const items = JSON.parse(data).data.items.map(it => ({
          info_id: it.info_id, title: it.title, content: it.content,
          auth: it.auth, class_name: it.class_name
        }));
        console.log("jianxun: likes fetched " + items.length);
        $httpClient.post({
          url: RECEIVER,
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ items: items })
        }, (err2, r2) => {
          console.log("jianxun: list post err=" + err2 + " status=" + (r2 && r2.status));
          done();
        });
      } catch (e) { console.log("jianxun: " + e + " err=" + err); done(); }
    });
  }
} catch (e) { console.log("jianxun: " + e); done(); }
