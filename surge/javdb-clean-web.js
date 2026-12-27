// JavDB 详情页去广告 + 磁力一键复制（浏览器端）
// 由 Surge 脚本注入到 javdb.com/v/* 页面。
// 广告特征：<a data-ad-id>、图片域名 c0.jdbstatic.com/ads/。
// 磁力条目：.item[data-type="magnet"]，内含 a[href^="magnet:"] 与官方复制按钮
// （官方按钮在部分内置浏览器里点不动，这里补一个自己的复制按钮）。
(function () {
  'use strict';
  if (window.__javdbClean) return;
  window.__javdbClean = true;

  var style = document.createElement('style');
  style.textContent =
    'a[data-ad-id],a[data-ad-rotation-target]{display:none!important}' +
    'img[src*="jdbstatic.com/ads/"]{display:none!important}';
  (document.head || document.documentElement).appendChild(style);

  function hideAds() {
    var ads = document.querySelectorAll('a[data-ad-id],a[data-ad-rotation-target]');
    for (var i = 0; i < ads.length; i++) ads[i].style.display = 'none';
    var imgs = document.querySelectorAll('img[src*="jdbstatic.com/ads/"]');
    for (var j = 0; j < imgs.length; j++) {
      var p = imgs[j].closest ? imgs[j].closest('a') : null;
      (p || imgs[j]).style.display = 'none';
    }
  }

  function copyText(text, btn) {
    function done() {
      var old = btn.textContent;
      btn.textContent = '已复制 ✓';
      btn.style.background = '#b8332a';
      setTimeout(function () { btn.textContent = old; btn.style.background = '#e9a319'; }, 1500);
    }
    function fallback() {
      var ta = document.createElement('textarea');
      ta.value = text;
      ta.setAttribute('readonly', '');
      ta.style.cssText = 'position:fixed;top:0;left:0;opacity:0;';
      document.body.appendChild(ta);
      ta.select();
      try { ta.setSelectionRange(0, ta.value.length); } catch (e) {}
      try { document.execCommand('copy'); done(); } catch (e) {}
      document.body.removeChild(ta);
    }
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(text).then(done, fallback);
    } else {
      fallback();
    }
  }

  function addButtons() {
    var items = document.querySelectorAll('.item[data-type="magnet"]');
    for (var i = 0; i < items.length; i++) {
      var item = items[i];
      if (item.querySelector('.javdb-copy-btn')) continue;
      var a = item.querySelector('a[href^="magnet:"]');
      if (!a) continue;
      var magnet = a.getAttribute('href');
      var btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'javdb-copy-btn';
      btn.textContent = '复制磁力';
      btn.style.cssText = 'display:block;width:100%;margin:8px 0;padding:10px;border:none;border-radius:8px;background:#e9a319;color:#fff;font-size:15px;font-weight:600;cursor:pointer;-webkit-appearance:none;';
      (function (mg, b) {
        b.addEventListener('click', function (ev) {
          ev.preventDefault();
          ev.stopPropagation();
          copyText(mg, b);
        });
      })(magnet, btn);
      item.appendChild(btn);
    }
  }

  function run() { hideAds(); addButtons(); }
  run();
  setTimeout(run, 800);
  setTimeout(run, 2000);
  if (window.MutationObserver) {
    var timer = null;
    new MutationObserver(function () {
      if (timer) clearTimeout(timer);
      timer = setTimeout(run, 300);
    }).observe(document.documentElement, { childList: true, subtree: true });
  }
})();
