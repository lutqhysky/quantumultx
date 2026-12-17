/*
 * 吾爱破解 (52pojie.cn) 每日签到 - Surge 版 v3 (诊断版)
 *
 * 背景: 论坛任务页有 WAF (创宇盾) 双层验证 (JS 挑战 + 图形验证码),
 * 纯脚本请求过不去, 只有真实浏览器能过. 所以改为浏览器内签到:
 *
 * 1. 你打开论坛任意页面时, 模块往页面注入一小段 JS, 由浏览器自己
 *    发出签到请求 (每天只发一次, 结果用 Surge 通知告诉你).
 * 2. 每天 21:00 检查: 今天还没签成的话通知提醒你打开一次论坛.
 *
 * v3 变化 (2026-12-18): 连续两天未签却误判"已签过". 疑似签到地址
 * 打开的是任务详情/确认页 (需再点一次申请), 页面文字含"已申请人数"
 * 之类字样被旧判断误匹配, 而真正的签到从未发生. 本版:
 * - 判断时排除"已申请人数", 成功词优先于已签词;
 * - 页面里若有"申请此任务/立即申请/领取奖励"按钮, 自动点一次;
 * - 通知里附带判定依据的原文片段, 方便看清到底匹配到了什么.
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
  const xm = url.match(/[?&]x=([^&]*)/);
  let extra = "";
  if (xm) { try { extra = decodeURIComponent(xm[1]); } catch (e) {} }
  const suffix = extra ? `\n依据: ${extra}` : "";
  if (r === "success" || r === "already") {
    $persistentStore.write(todayStr(), LAST_SIGN_KEY);
    notify((r === "success" ? "签到成功 🎉" : "今天已签过 ⚠️") + suffix);
  } else if (r === "login") {
    notify("登录失效 ‼️ 在论坛重新登录一次, 下次打开页面会自动签" + suffix);
  } else if (r === "waf") {
    notify("没签上 ‼️ 先手动点横幅签一次, 并把这条通知截图发给小不点" + suffix);
  } else {
    notify("签到结果未知 ‼️ 把这条通知发给小不点看看" + suffix);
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
        if (localStorage.getItem("52pojie_sign_day_v9") === today) return;
        localStorage.setItem("52pojie_sign_day_v9", today);
        var done = false, clicked = "";
        function report(r, extra){
          if (done) return; done = true;
          if (r !== "success" && r !== "already") localStorage.removeItem("52pojie_sign_day_v9");
          var x = extra ? "&x=" + encodeURIComponent(extra.slice(0, 160)) : "";
          fetch("/52pojie-sign-result?r=" + r + x, {credentials:"include"}).catch(function(){});
        }
        function snippet(t, m){
          var i = t.indexOf(m);
          if (i < 0) return m;
          return t.slice(Math.max(0, i - 30), i + m.length + 30).replace(/\\s+/g, " ");
        }
        var f = document.createElement("iframe");
        f.style.display = "none";
        f.src = "/home.php?mod=task&do=apply&id=2";
        document.body.appendChild(f);
        var tries = 0;
        var timer = setInterval(function(){
          tries++;
          try {
            var doc = f.contentDocument;
            var t = doc && doc.body ? doc.body.innerText : "";
            var title = doc ? (doc.title || "") : "";
            var ms = t.match(/恭喜您[^，。]*/);
            var ma = t.match(/下期再来|已经申请|已申请(?!人数)|已完成此任务/);
            if (ms) { clearInterval(timer); report("success", snippet(t, ms[0]) + (clicked ? " [已点:" + clicked + "]" : "")); return; }
            if (ma && !clicked) {
              // 先看看是不是确认页: 有申请按钮就点, 点完继续等结果页
              var els = doc.querySelectorAll("a, button, input[type=submit], input[type=button]");
              for (var i = 0; i < els.length; i++) {
                var label = (els[i].innerText || els[i].value || "").trim();
                if (/申请此任务|立即申请|领取奖励|马上签到|我要签到/.test(label)) {
                  clicked = label;
                  els[i].click();
                  break;
                }
              }
              if (!clicked) { clearInterval(timer); report("already", snippet(t, ma[0])); return; }
            } else if (ma && clicked && tries > 6) {
              clearInterval(timer); report("already", snippet(t, ma[0]) + " [已点:" + clicked + "]"); return;
            }
            if (/需要先登录|先登录|请登录/.test(t)) { clearInterval(timer); report("login", title); return; }
            if (tries > 25) {
              clearInterval(timer);
              report("waf", title + " | " + t.replace(/\\s+/g, " ").slice(0, 120) + (clicked ? " [已点:" + clicked + "]" : ""));
            }
          } catch(e) {}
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
