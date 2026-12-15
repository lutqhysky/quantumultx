/*
 * 吾爱破解 (52pojie.cn) 每日签到 - Surge 版 v2
 *
 * 背景: 论坛任务页有 WAF (创宇盾) 双层验证 (JS 挑战 + 图形验证码),
 * 纯脚本请求过不去, 只有真实浏览器能过. 所以改为浏览器内签到:
 *
 * 1. 你打开论坛任意页面时, 模块往页面注入一小段 JS, 由浏览器自己
 *    发出签到请求 (每天只发一次, 结果用 Surge 通知告诉你).
 * 2. 每天 21:00 检查: 今天还没签成的话通知提醒你打开一次论坛.
 *
 * 不抓 Cookie、不存账号密码, 签到请求只发往 52pojie.cn 本站.
 */

const LAST_SIGN_KEY = "52pojie_last_sign_date";

function todayStr() {
  const d = new Date();
  return `${d.getFullYear()}-${d.getMonth() + 1}-${d.getDate()}`;
}

function notify(body) {
  $notification.post("吾爱破解签到", "", body);
}

const url = typeof $request !== "undefined" ? $request.url || "" : "";

if (url.includes("52pojie-sign-result")) {
  // 浏览器注入 JS 回报签到结果
  const m = url.match(/[?&]r=([a-z]+)/);
  const r = m ? m[1] : "unknown";
  if (r === "success" || r === "already") {
    $persistentStore.write(todayStr(), LAST_SIGN_KEY);
    notify(r === "success" ? "签到成功 🎉" : "今天已签过 ⚠️");
  } else if (r === "login") {
    notify("登录失效 ‼️ 在论坛重新登录一次, 下次打开页面会自动签");
  } else if (r === "waf") {
    notify("被 WAF 拦了 ‼️ 手动打开任务页签一次, 或把这条发给小不点");
  } else {
    notify("签到结果未知 ‼️ 把这条通知发给小不点看看");
  }
  $done({ response: { status: 204, headers: {}, body: "" } });
} else if (typeof $response !== "undefined") {
  // http-response: 往论坛页面注入签到 JS
  const headers = $response.headers || {};
  let raw = $response.body;
  let body = "";
  if (raw && typeof raw !== "string") {
    try { body = new TextDecoder("gbk").decode(new Uint8Array(raw)); }
    catch (e) { body = new TextDecoder().decode(new Uint8Array(raw)); }
  } else {
    body = raw || "";
  }
  if (body.includes("</body>") && !body.includes("52pojie-sign-result")) {
    const js = `<script>(function(){
      try {
        var today = new Date().toDateString();
        if (localStorage.getItem("52pojie_sign_day_v8") === today) return;
        localStorage.setItem("52pojie_sign_day_v8", today);
        var done = false;
        function report(r){
          if (done) return; done = true;
          if (r !== "success" && r !== "already") localStorage.removeItem("52pojie_sign_day_v8");
          fetch("/52pojie-sign-result?r=" + r, {credentials:"include"}).catch(function(){});
        }
        var f = document.createElement("iframe");
        f.style.display = "none";
        f.src = "/home.php?mod=task&do=apply&id=2";
        document.body.appendChild(f);
        var tries = 0;
        var timer = setInterval(function(){
          tries++;
          try {
            var t = f.contentDocument && f.contentDocument.body ? f.contentDocument.body.innerText : "";
            if (/下期再来|已经申请|已申请|已完成此任务/.test(t)) { clearInterval(timer); report("already"); }
            else if (/恭喜您/.test(t)) { clearInterval(timer); report("success"); }
            else if (/需要先登录|先登录|请登录/.test(t)) { clearInterval(timer); report("login"); }
          } catch(e) {}
          if (tries > 20) { clearInterval(timer); report("waf"); }
        }, 1000);
      } catch(e) {}
    })();</script>`;
    body = body.replace("</body>", js + "</body>");
    body = body.replace(/charset=gbk/gi, "charset=utf-8");
    const outHeaders = Object.assign({}, headers);
    delete outHeaders["Content-Encoding"]; delete outHeaders["content-encoding"];
    delete outHeaders["Content-Length"]; delete outHeaders["content-length"];
    outHeaders["Content-Type"] = "text/html; charset=utf-8";
    $done({ body, headers: outHeaders });
  } else {
    $done({});
  }
} else {
  // cron 21:00: 今天没签成则提醒
  if ($persistentStore.read(LAST_SIGN_KEY) !== todayStr()) {
    notify("今天还没签到 ⚠️ 打开一次吾爱破解论坛任意页面即可自动签");
  }
  $done();
}
