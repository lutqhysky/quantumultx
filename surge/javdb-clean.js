// JavDB 详情页去广告 + 磁力复制（Surge 端）
// 只改 text/html 页面，注入浏览器端脚本 javdb-clean-web.js，其余原样放行。
var WEB_JS = 'https://cdn.jsdelivr.net/gh/lutqhysky/quantumultx@mylove/surge/javdb-clean-web.js';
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
