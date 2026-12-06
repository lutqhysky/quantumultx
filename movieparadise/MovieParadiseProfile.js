// Movie Paradise 会员状态改写（2026-11-29，v4）
// 原因：RevenueCat 注入只改了本机 SDK 看到的订阅，Movie Paradise 自己的
// 服务器（api.movieparadise.app）仍返回未会员，个人页皇冠按服务器状态画。
// 两个接口都要改：
//   /v1/auth/profile        -> subscriptionStatus/premiumOption/subscriptionExpiresAt
//   /v1/users/<id>/profile  -> user.premium（皇冠就看这个），以及 mdblist 的 pausedReason
// 注意：user.premium 的取值经实测：
//   "lifetime"（v2）皇冠不出，"premium"（v3）皇冠不出；
//   auth/profile 里订阅状态用的是 "active"，user.premium 很可能也是状态值，
//   故 v4 改用 "active"。
// 只改会员相关字段，其余原样放行；解析失败时原样返回。
const $ = new Env("MovieParadise_Profile");

let body = $response.body;
try {
    const obj = JSON.parse(body);
    if (obj && typeof obj === "object") {
        // ① auth/profile：会话级订阅状态
        if ("subscriptionStatus" in obj) obj.subscriptionStatus = "active";
        if ("premiumOption" in obj) obj.premiumOption = "lifetime";
        if ("subscriptionExpiresAt" in obj) obj.subscriptionExpiresAt = "2099-12-31T23:59:59.000Z";
        // ② users/<id>/profile：个人页皇冠就看 user.premium
        if (obj.user && typeof obj.user === "object" && "premium" in obj.user) {
            obj.user.premium = "active";
        }
        // ③ mdblist 同步的暂停原因（两处接口都有），会员时应为空
        const md = obj.externalSync && obj.externalSync.mdblist;
        if (md && "pausedReason" in md) md.pausedReason = null;
        body = JSON.stringify(obj);
        console.log("[MP] profile 会员状态已改写为 active");
    }
} catch (e) {
    console.log("[MP] profile 解析失败，原样返回: " + e.message);
}
$done({ body });

function Env(name) {
    this.name = name;
    this.log = console.log;
}
