/*************************************
项目名称：UU远程解锁（网易 UU远程，api.nrd.nie.163.com）
版本：2026-12-06 19:23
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
未核实（推断，待实机验证后修正）：
  - 帧率 [30,60,144]：144 来自会员页权益对比表（"最高 144 帧"，2026-12-06
    实测截图）；60 是推断值（免费只给 30，VIP 中间档位名包里没出现过）。
  - 画质 ["general"] 没敢填：VIP 档位名未知，乱填字符串可能让画质选择器出错。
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
          } else if (k === 'fps' && Array.isArray(v)) {
            // 帧率：免费只给 [30]；144 见会员页权益对比（最高 144 帧），60 为推断中间档
            limit[k] = Array.from(new Set(v.concat([60, 144])));
          } else {
            // quality ["general"] 等枚举原样保留，VIP 档位名未知，不乱填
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
