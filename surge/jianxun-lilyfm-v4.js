// 简讯点赞 -> LilyFM 桥
// 拦截 POST api.tipsoon.com/api/v1/info/like/save，点赞成功且当前为已赞状态时，
// 拉取该条内容转发到 VPS 桥队列，桥再投递 LilyFM 生成播客。取消点赞不推送。
const RECEIVER = "http://100.73.255.62:18787/C6wTwFjJQAGxYIdCQJKQi4TAZ1ZCA6lU/jianxun";

function done() { $done({}); }

$notification.post("简讯脚本", "已触发", $request.url); console.log("jianxun: triggered " + $request.url);
try {
  console.log("jianxun: resp body=" + ($response.body || "").slice(0,120) + " req body=" + ($request.body || "").slice(0,200)); const resp = JSON.parse($response.body || "{}");
  if (resp.code !== 1) { done(); }
  else {
    const body = $request.body || "";
    const m = body.match(/info_id["'\s:=]+(\d+)/);
    if (!m) { console.log("jianxun: no info_id in body: " + body.slice(0, 200)); done(); }
    else {
      const infoId = m[1];
      const headers = Object.assign({}, $request.headers);
      delete headers["Content-Length"]; delete headers["content-length"];
      $httpClient.get({
        url: "https://api.tipsoon.com/api/v1/info/islike?info_id=" + infoId,
        headers: headers
      }, (err, r, data) => {
        let liked = false;
        try { liked = JSON.parse(data).data.is_like === true; } catch (e) {}
        if (err || !liked) { console.log("jianxun: not liked state, skip " + infoId); done(); return; }
        $httpClient.get({
          url: "https://api.tipsoon.com/api/v1/info/item?info_id=" + encodeURIComponent('["' + infoId + '"]'),
          headers: headers
        }, (err2, r2, data2) => {
          try {
            const item = JSON.parse(data2).data.items[0];
            const payload = {
              info_id: item.info_id, title: item.title, content: item.content,
              auth: item.auth, class_name: item.class_name
            };
            $httpClient.post({
              url: RECEIVER,
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify(payload)
            }, (err3, r3) => {
              if (!err3 && r3.status === 200) {
                $notification.post("简讯 → LilyFM", "已推送生成播客", item.title || "");
              } else {
                console.log("jianxun: receiver post failed " + err3 + " " + (r3 && r3.status));
              }
              done();
            });
          } catch (e) { console.log("jianxun: item parse failed " + e); done(); }
        });
      });
    }
  }
} catch (e) { console.log("jianxun: " + e); done(); }
