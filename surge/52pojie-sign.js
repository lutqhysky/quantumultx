/*
 * 吾爱破解 (52pojie.cn) 每日签到 - Surge 版
 *
 * 用法:
 * 1. 启用模块后, 在浏览器打开 https://www.52pojie.cn/home.php 登录账号,
 *    收到「写入 Cookie 成功」通知即完成抓取.
 * 2. 之后每天 9:00 自动签到 (带 0-180 秒随机延迟), 结果发通知.
 * 3. 论坛会强制掉登录, Cookie 大约一周失效; 收到「Cookie 失效」通知后,
 *    重新打开上面那个页面登录一次即可自动刷新 Cookie, 不用改任何配置.
 *
 * 签到走 Discuz 任务系统: home.php?mod=task&do=apply&id=2 (每日签到任务).
 * 流程参考 NobyDa 的 52pojie 脚本, 本文件为干净重写, 无混淆、无第三方请求,
 * Cookie 只存在 Surge 本地持久化存储里.
 */

const COOKIE_KEY = "52pojie_cookie";
const COOKIE_TIME_KEY = "52pojie_cookie_time";
const SIGN_URL = "https://www.52pojie.cn/home.php?mod=task&do=apply&id=2";
const UA =
  "Mozilla/5.0 (Windows NT 10.0; Win64; x64; rv:128.0) Gecko/20100101 Firefox/128.0";

function notify(body) {
  $notification.post("吾爱破解签到", "", body);
}

if (typeof $request !== "undefined") {
  // http-request 模式: 抓 Cookie
  const cookie =
    ($request.headers && ($request.headers["Cookie"] || $request.headers["cookie"])) || "";
  if (cookie.includes("_auth=")) {
    $persistentStore.write(cookie, COOKIE_KEY);
    const last = Number($persistentStore.read(COOKIE_TIME_KEY) || 0);
    if (!last || Date.now() - last >= 6 * 3600 * 1000) {
      $persistentStore.write(String(Date.now()), COOKIE_TIME_KEY);
      notify("写入 Cookie 成功 🎉 明天 9 点起自动签到");
    }
  }
  $done({});
} else {
  // cron 模式: 签到
  const cookie = $persistentStore.read(COOKIE_KEY) || "";
  if (!cookie.includes("_auth=")) {
    notify("还没抓到 Cookie ‼️ 打开 52pojie.cn/home.php 登录一次");
    $done();
  } else {
    const delay = Math.floor(Math.random() * 180) * 1000;
    setTimeout(() => {
      $httpClient.get(
        {
          url: SIGN_URL,
          headers: {
            Cookie: cookie,
            "User-Agent": UA,
            Referer: "https://www.52pojie.cn/home.php?mod=task",
          },
        },
        (error, response, data) => {
          const today = `${new Date().getMonth() + 1}月${new Date().getDate()}日`;
          if (error) {
            notify(`${today} 签到失败 ‼️ 网络错误: ${error}`);
          } else if (/恭喜您|已完成|ÒÑÍê³É/.test(data || "")) {
            // 后一个是 GBK 页面被按 Latin1 解码时的「已完成」乱码形态
            notify(`${today} 签到成功 🎉`);
          } else if (/下期再来|您已|已经申请|已申请|ÄúÒÑ/.test(data || "")) {
            notify(`${today} 今天已签过 ⚠️`);
          } else if (/需要先登录|先登录|请登录|ÏÈµÇ¼/.test(data || "")) {
            notify("Cookie 失效 ‼️ 打开 52pojie.cn/home.php 重新登录一次即可自动刷新");
          } else if (response && response.status === 403) {
            notify(`${today} 签到失败 ⚠️ 服务器返回 403, 可能暂停签到或触发防护`);
          } else {
            notify(`${today} 签到结果未知 ‼️ 论坛页面可能改版, 把这条通知发给小不点看看`);
          }
          $done();
        }
      );
    }, delay);
  }
}
