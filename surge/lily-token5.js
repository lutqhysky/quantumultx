// Forward LilyFM Supabase tokens to the bridge receiver (tailnet only).
try {
  const data = JSON.parse($response.body || "{}");
  if (data.access_token) {
    $httpClient.post({
      url: "http://100.73.255.62:18787/C6wTwFjJQAGxYIdCQJKQi4TAZ1ZCA6lU",
      headers: {"Content-Type": "application/json"},
      body: JSON.stringify({access_token: data.access_token, refresh_token: data.refresh_token, expires_in: data.expires_in}),
      timeout: 10
    }, (err, resp) => {
      $notification.post("LilyFM令牌转发", err ? ("发送失败: " + err) : ("已发送 " + (resp && resp.status)), "");
      $done({});
    });
  } else { $done({}); }
} catch (e) { $done({}); }
