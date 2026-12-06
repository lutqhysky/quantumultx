/*************************************
项目名称：UU远程解锁（网易 UU远程，api.nrd.nie.163.com）
版本：2026-12-06 19:34
作者：@lutqhysky
适用：Surge，type=http-response，配合 MySelf 模块的 [Script] 与 [MITM] 使用
改写接口（2026-12-06 抓包核实，会话 2026-12-06-191011）：
  - GET /api/v1/member/entitlements：会员权益总表，决定各功能是否可用及上限
  - GET /api/v1/user/info 与 /api/v1/web/user/info：会员身份展示（会员页用）
实测结论（抓包原文见 hidden_files/uu_entitlements.json）：
  - 免费账号：member_type=0，member_expired_at=0；各功能 grant_type=0，
    画质只给 ["general"]、帧率只给 [30]、自定义码率上限 8000000。
  - 包里已有两项 grant_type=2 的已授权档位（device_gamepad、viewing_mode），
    结束时间都是 2145864188（2038-01-01），本脚本照这个样子改写其余功能。
  - 会员枚举取自充值页 JS（ps.res.netease.com/uu_yc_service）：
    member_type 1=VIP会员、2=SVIP会员；member_display_status 1/2=会员态。
  - 商品：VIP 年卡 ¥238 / 连续包月 ¥24 / 月卡 ¥30；SVIP 年卡 ¥638 /
    连续包月 ¥88 / 月卡 ¥98，全部走 Apple IAP（uuyc.vip.*）。
  - 2026-12-06 19:29 第三次抓包：账号已开通 3 天试用（user/info 的
    member_trial_status=1，member_additional_desc="将于2026/12/09到期"；
    试用接口回"试用资格已激活，无法重复领取"）。试用账号的 entitlements
    里画质/帧率返回 null（表示不限）、码率上限 500000000；旧版脚本把 null
    原样透传，画质/帧率选择器拿不到数组，远控仍跑免费档。本版改为 null 时
    补实数组（帧率 [30,60,144]，画质 ["general","original"]）。
未核实（推断，待实机验证后修正）：
  - 帧率 [30,60,144]：144 来自会员页权益对比表（"最高 144 帧"，2026-12-06
    实测截图）；60 是推断值（免费只给 30，VIP 中间档位名包里没出现过）。
  - 画质 "original" 为推断：会员页写"4K 原画画质"，"original" 是对"原画"的
    推断，未核实；若选择器里出现异常选项或选后无效，须按实测修正。
  - 码率/传输速度上限抬到 20000000 是推断值（免费：码率 8000000、
    文件传输 4000000、剪贴板传输 1600000、端口映射 64000000）。
  - 远控画面的实际清晰度/帧率可能还受服务端限制，客户端改写不一定能突破。
    以 App 里实际显示的档位与实际画面为准。
已知限制：只改内存响应，不改服务器数据；服务器若另行校验会员，仍会受限。
免责声明：仅供个人研究使用。
**************************************/

const VIP_END = 2145864188; // 2038-01-01，包里已授权档位用的就是这个值
const VIP_SPEED = 20000000; // 码率/传输速度上限推断值，见头部说明

let body = $response.body;
try {
  const obj = JSON.parse(body);
  if (obj && obj.code === 0 && obj.data) {
    const url = $request.url || '';
    if (url.includes('/api/v1/member/entitlements')) {
      const data = obj.data;
      const now = Math.floor(Date.now() / 1000);
      const features = data.features || {};
      for (const key of Object.keys(features)) {
        const f = features[key] || {};
        const periods = Array.isArray(f.periods) ? f.periods : [];
        const oldLimit = (periods[0] && periods[0].limit) || {};
        const limit = {};
        for (const k of Object.keys(oldLimit)) {
          const v = oldLimit[k];
          if (typeof v === 'boolean') {
            limit[k] = true;
          } else if (k === 'max_bitrate' || k === 'max_total_speed') {
            limit[k] = Math.max(v || 0, VIP_SPEED);
          } else if (k === 'fps') {
            // 帧率：免费 [30]；试用账号服务器返回 null（表示不限），须给实数组否则选择器无选项
            const base = Array.isArray(v) && v.length ? v : [30];
            limit[k] = Array.from(new Set(base.concat([60, 144])));
          } else if (k === 'quality') {
            // 画质：免费 ["general"]；试用账号服务器返回 null（表示不限），须给实数组
            // "original" 为推断（会员页写"4K 原画画质"），待实机验证
            const base = Array.isArray(v) && v.length ? v : ['general'];
            limit[k] = Array.from(new Set(base.concat(['original'])));
          } else {
            limit[k] = v;
          }
        }
        // 照包里已授权档位的样子：grant_type=2，有效期到 2038-01-01
        f.periods = [{ start_time: now - 86400, end_time: VIP_END, grant_type: 2, limit }];
      }
      // 权益表自身的过期时间也顺延，减少客户端反复拉取
      data.expired_at = VIP_END;
    } else if (url.includes('/api/v1/user/info') || url.includes('/api/v1/web/user/info')) {
      const data = obj.data;
      // 会员页判定：member_type 1=VIP、member_display_status 1=会员态
      data.member_type = 1;
      data.member_display_status = 1;
      data.member_expired_at = VIP_END;
    }
    body = JSON.stringify(obj);
  }
} catch (e) {
  console.log('[UU远程解锁] 解析失败，原样放行：' + e.message);
}
$done({ body });
