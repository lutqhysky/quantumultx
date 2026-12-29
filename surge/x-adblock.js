// X / Twitter 去广告（移植自 Reukix/mitmhub presets/x-adblock，AGPL-3.0，适配 Surge）
// http-request 阶段：拦截 /1.1/promoted_content/* 广告上报
// http-response 阶段：移除 GraphQL 时间线推广条目
(function () {
  if (typeof $response === 'undefined') {
    $done({ response: { status: 200, headers: { 'Content-Type': 'application/json; charset=utf-8' }, body: '{}' } });
    return;
  }

  if ($response.status !== 200 || !$response.body) {
    $done({});
    return;
  }

  var root;
  try {
    root = JSON.parse($response.body);
  } catch (e) {
    $done({});
    return;
  }

  var ENTRY_ID_KEYS = ['entry_id', 'entryId'];
  var PROMO_KEYS = ['promoted_metadata', 'promotedMetadata', 'promoted_trend', 'promotedTrend'];
  var CHILD_KEYS = ['content', 'item', 'itemContent', 'item_content', 'entry'];

  function isPromotedItem(v) {
    if (!v || typeof v !== 'object' || Array.isArray(v)) {
      return false;
    }
    for (var i = 0; i < ENTRY_ID_KEYS.length; i++) {
      var idVal = v[ENTRY_ID_KEYS[i]];
      if (typeof idVal === 'string' && idVal.toLowerCase().indexOf('promoted') === 0) {
        return true;
      }
    }
    for (var j = 0; j < PROMO_KEYS.length; j++) {
      var pVal = v[PROMO_KEYS[j]];
      if (pVal !== undefined && pVal !== null) {
        return true;
      }
    }
    for (var k = 0; k < CHILD_KEYS.length; k++) {
      var child = v[CHILD_KEYS[k]];
      if (child && isPromotedItem(child)) {
        return true;
      }
    }
    return false;
  }

  var removed = 0;
  function stripPromoted(v) {
    if (!v || typeof v !== 'object') return v;
    if (Array.isArray(v)) {
      var out = [];
      for (var i = 0; i < v.length; i++) {
        if (isPromotedItem(v[i])) {
          removed++;
          continue;
        }
        out.push(stripPromoted(v[i]));
      }
      return out;
    }
    var keys = Object.keys(v);
    for (var j = 0; j < keys.length; j++) {
      var key = keys[j];
      v[key] = stripPromoted(v[key]);
    }
    return v;
  }

  var cleaned = stripPromoted(root);
  if (removed === 0) {
    $done({});
    return;
  }

  var note = 'X 去广告：移除 ' + removed + ' 条推广';
  console.log(note + ' (' + $request.url + ')');
  $done({ body: JSON.stringify(cleaned) });
})();
