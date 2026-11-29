// Movie Paradise 会员状态改写（2026-11-29）
// 原因：RevenueCat 注入只改了本机 SDK 看到的订阅，Movie Paradise 自己的
// 服务器（api.movieparadise.app）仍返回 subscriptionStatus=expired、
// premiumOption=none，个人页皇冠按服务器状态画，所以一直不显示。
// 本脚本改写 /v1/auth/profile 的响应，把服务器状态改成终身会员。
// 只改三个字段，其余原样放行；解析失败时原样返回。
const $ = new Env("MovieParadise_Profile");

let body = $response.body;
try {
    const obj = JSON.parse(body);
    if (obj && typeof obj === "object") {
        if ("subscriptionStatus" in obj) obj.subscriptionStatus = "active";
        if ("premiumOption" in obj) obj.premiumOption = "lifetime";
        if ("subscriptionExpiresAt" in obj) obj.subscriptionExpiresAt = "2099-12-31T23:59:59.000Z";
        body = JSON.stringify(obj);
        console.log("[MP] profile 会员状态已改写为 lifetime/active");
    }
} catch (e) {
    console.log("[MP] profile 解析失败，原样返回: " + e.message);
}
$done({ body });

function Env(name) {
    this.name = name;
    this.log = console.log;
}
