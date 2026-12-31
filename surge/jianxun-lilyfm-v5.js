// 简讯点赞 -> LilyFM 桥 (http-request版)
// 拦截 POST api.tipsoon.com/api/v1/info/like/save，等点赞落库后确认已赞状态，
// 拉取该条内容转发到 VPS 桥队列，桥再投递 LilyFM 生成播客。取消点赞不推送。
const RECEIVER = "http://100.73.255.62:18787/C6wTwFjJQAGxYIdCQJKQi4TAZ1ZCA6lU/jianxun";
function done() { $done({}); }
console.log("jianxun: triggered " + $request.url + " body=" + ($request.body || "").slice(0, 200));
try {
  const body = $request.body || "";
  const m = body.match(/info_id["'\s:=]+(\d+)/);
  if (!m) { console.log("jianxun: no info_id in body"); done(); }
  else {
    const infoId = m[1];
    const headers = Object.assign({}, $request.headers);
    delete headers["Content-Length"]; delete headers["content-length"];
    setTimeout(() => {
      $httpClient.get({
        url: "https://api.tipsoon.com/api/v1/info/islike?info_id=" + infoId,
        headers: headers
      }, (err, r, data) => {
        let liked = false;
        try { liked = JSON.parse(data).data.is_like === true; } catch (e) {}
        console.log("jianxun: islike " + infoId + " = " + liked + " err=" + err);
        if (err || !liked) { done(); return; }
        $httpClient.get({
          url: "https://api.tipsoon.com/api/v1/info/item?info_id=" + encodeURIComponent('["' + infoId + '"]'),
          headers: headers
        }, (err2, r2, data2) => {
          try {
            const item = JSON.parse(data2).data.items[0];
            $httpClient.post({
              url: RECEIVER,
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({ info_id: item.info_id, title: item.title, content: item.content, auth: item.auth, class_name: item.class_name })
            }, (err3, r3) => {
              console.log("jianxun: receiver post err=" + err3 + " status=" + (r3 && r3.status));
              if (!err3 && r3.status === 200) $notification.post("简讯 → LilyFM", "已推送生成播客", item.title || "");
              done();
            });
          } catch (e) { console.log("jianxun: item parse failed " + e); done(); }
        });
      });
    }, 1500);
  }
} catch (e) { console.log("jianxun: " + e); done(); }
