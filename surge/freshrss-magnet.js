// FreshRSS 磁力链接面板（Surge 端）
// 在 FreshRSS 文章页（freshrss.lutqhysky.kdns.fr）注入磁力提取脚本，
// 把文章里的磁力链接集中显示在顶部，方便复制。
// 只改 text/html 页面，其余响应原样放行。
// 浏览器端逻辑见 surge/freshrss-magnet-web.js（同一仓库）。

var WEB_JS = 'https://cdn.jsdelivr.net/gh/lutqhysky/quantumultx@mylove/surge/freshrss-magnet-web.js';

function contentType(headers) {
  if (!headers) return '';
  for (var k in headers) {
    if (k.toLowerCase() === 'content-type') return headers[k] || '';
  }
  return '';
}

var ct = contentType($response.headers);
var body = $response.body;
if (ct && ct.indexOf('text/html') !== -1 && body && body.indexOf('</body>') !== -1) {
  var tag = '<script src="' + WEB_JS + '"></script>';
  $done({ body: body.replace('</body>', tag + '</body>') });
} else {
  $done({});
}
