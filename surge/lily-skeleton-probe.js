// 临时探针：把 LilyFM podcasts/skeleton 请求体转发给桥看格式
$httpClient.post({
  url: "http://100.73.255.62:18787/C6wTwFjJQAGxYIdCQJKQi4TAZ1ZCA6lU/probe",
  headers: { "Content-Type": "application/json" },
  body: JSON.stringify({ url: $request.url, body: ($request.body || "").slice(0, 800) })
}, () => $done({}));
