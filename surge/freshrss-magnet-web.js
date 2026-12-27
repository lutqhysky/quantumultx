// FreshRSS 磁力链接面板（浏览器端）
// 由 Surge 脚本注入到 freshrss.lutqhysky.kdns.fr 的文章页。
// 作用：扫描文章正文里的磁力链接（JavDB 的 <a href="magnet:..."> 与色花堂的纯文本 magnet:），
// 在文章顶部集中显示一个面板，每条带文件名与「复制磁力」按钮，点一下就复制完整 magnet 链接。
// 不依赖任何外部库；用 MutationObserver 兼容 FreshRSS 动态加载的文章。
(function () {
  'use strict';

  var PANEL_CLASS = 'fr-magnet-panel';

  // ---- 工具 ----
  function hashFromMagnet(uri) {
    var m = uri.match(/btih:([a-fA-F0-9]{40}|[a-zA-Z2-7]{32})/i);
    return m ? m[1].toUpperCase() : '';
  }

  function nameFromMagnet(uri) {
    var m = uri.match(/[?&]dn=([^&]*)/);
    if (m && m[1]) {
      try { return decodeURIComponent(m[1].replace(/\+/g, ' ')); } catch (e) { return m[1]; }
    }
    return '';
  }

  // 在一个容器里提取所有磁力链接（href + 纯文本），按 btih 去重（优先保留带文件名的那条）
  function extractMagnets(root) {
    var byHash = {};
    var order = [];
    function add(uri, name) {
      if (!uri) return;
      var hash = hashFromMagnet(uri);
      if (!hash) return;
      var nm = name || nameFromMagnet(uri) || '';
      var cur = byHash[hash];
      if (!cur) {
        byHash[hash] = { uri: uri, hash: hash, name: nm };
        order.push(hash);
      } else if (!cur.name && nm) {
        cur.uri = uri;
        cur.name = nm;
      }
    }
    // 1. <a href="magnet:...">（JavDB 的磁力在这种链接里）
    var links = root.querySelectorAll('a[href^="magnet:"]');
    for (var i = 0; i < links.length; i++) {
      var a = links[i];
      var name = '';
      var span = a.querySelector('.name');
      if (span) name = (span.textContent || '').trim();
      if (!name) name = (a.textContent || '').trim();
      add(a.getAttribute('href') || '', name);
    }
    // 2. 纯文本里的 magnet:?xt=urn:btih:...（色花堂的磁力是裸文本，藏在 <li> 里）
    // btih 只认 40 位 hex 或 32 位 base32，避免贪婪匹配吞掉相邻文本
    var text = root.innerText || root.textContent || '';
    var re = /magnet:\?xt=urn:btih:(?:[a-fA-F0-9]{40}|[a-zA-Z2-7]{32})(?:&[^\s"'<>]*)?/g;
    var m;
    while ((m = re.exec(text)) !== null) {
      add(m[0], '');
    }
    // 3. 草榴 rmdown 链接（原 Miniflux 脚本 t66y/magnet.js 的 parseT66y，2026-12-27 迁入）：
    // hash 参数末 40 位即 info hash，直接拼磁链
    var rmLinks = root.querySelectorAll('a[href*="rmdown.com/link.php"]');
    for (var k = 0; k < rmLinks.length; k++) {
      var href = rmLinks[k].getAttribute('href') || '';
      var hm = href.match(/rmdown\.com\/link\.php\?hash=([a-zA-Z0-9]+)/i);
      if (hm && hm[1].length >= 40) {
        add('magnet:?xt=urn:btih:' + hm[1].slice(-40).toUpperCase(), '');
      }
    }
    // 4. 【驗證全碼】兜底（原 parseVerifyHash）：帖子只有 40 位 hash 时拼磁链
    var vm = text.match(/【驗[證证]全[碼码]】\s*[：:]\s*([a-fA-F0-9]{40})/);
    if (vm) add('magnet:?xt=urn:btih:' + vm[1].toUpperCase(), '');
    var out = [];
    for (var j = 0; j < order.length; j++) out.push(byHash[order[j]]);
    return out;
  }

  // 复制到剪贴板（优先 Clipboard API，失败时用 textarea 兜底）
  function copyText(text, btn) {
    function done() {
      var old = btn.textContent;
      btn.textContent = '已复制';
      btn.disabled = true;
      setTimeout(function () { btn.textContent = old; btn.disabled = false; }, 1500);
    }
    function fallback() {
      var ta = document.createElement('textarea');
      ta.value = text;
      ta.setAttribute('readonly', '');
      ta.style.position = 'fixed';
      ta.style.top = '0';
      ta.style.opacity = '0';
      document.body.appendChild(ta);
      ta.select();
      try { document.execCommand('copy'); done(); } catch (e) { /* 复制失败，保持原样 */ }
      document.body.removeChild(ta);
    }
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(text).then(done, fallback);
    } else {
      fallback();
    }
  }

  // 给一篇文章加面板（已加过则跳过）
  function addPanel(contentEl) {
    if (!contentEl || contentEl.querySelector('.' + PANEL_CLASS)) return;
    var magnets = extractMagnets(contentEl);
    if (!magnets.length) return;

    var panel = document.createElement('div');
    panel.className = PANEL_CLASS;
    panel.style.cssText = 'margin:12px 0;padding:12px 14px;border:1px solid #e5c07b;background:#fff8e6;border-radius:10px;font-size:14px;line-height:1.6;color:#333;box-sizing:border-box;';

    var head = document.createElement('div');
    head.style.cssText = 'font-weight:700;margin-bottom:8px;';
    head.textContent = '磁力链接（' + magnets.length + ' 条）';
    panel.appendChild(head);

    magnets.forEach(function (mg, idx) {
      var row = document.createElement('div');
      row.style.cssText = 'display:flex;align-items:center;gap:8px;margin:6px 0;';
      var label = document.createElement('span');
      label.style.cssText = 'flex:1;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;';
      label.textContent = (mg.name || ('磁力链接 ' + (idx + 1))) + '  ·  ' + mg.hash.slice(0, 8);
      label.title = mg.uri;
      var btn = document.createElement('button');
      btn.type = 'button';
      btn.textContent = '复制磁力';
      btn.style.cssText = 'flex:none;padding:4px 10px;border:1px solid #d4a017;background:#e9a319;color:#fff;border-radius:6px;font-size:13px;cursor:pointer;-webkit-appearance:none;';
      btn.addEventListener('click', function () { copyText(mg.uri, btn); });
      row.appendChild(label);
      row.appendChild(btn);
      panel.appendChild(row);
    });

    contentEl.insertBefore(panel, contentEl.firstChild);
  }

  // 隐藏 JavDB 广告块（RSS 正文里带 data-ad-id / sda-content / jdbstatic ads 图）
  function hideAds() {
    var ads = document.querySelectorAll('a[data-ad-id],a[data-ad-rotation-target],[data-controller="ad-rotation"],.sda-content');
    for (var i = 0; i < ads.length; i++) ads[i].style.display = 'none';
    var imgs = document.querySelectorAll('img[src*="jdbstatic.com/ads/"]');
    for (var j = 0; j < imgs.length; j++) {
      var p = imgs[j].closest ? imgs[j].closest('a') : null;
      (p || imgs[j]).style.display = 'none';
    }
  }

  // 扫描全页文章
  function scan() {
    hideAds();
    var fluxes = document.querySelectorAll('.flux');
    if (fluxes.length) {
      for (var i = 0; i < fluxes.length; i++) {
        var content = fluxes[i].querySelector('.content');
        if (content) addPanel(content);
      }
      return;
    }
    // 兜底：没有 .flux 时直接扫 .content
    var contents = document.querySelectorAll('.content');
    for (var j = 0; j < contents.length; j++) addPanel(contents[j]);
  }

  // 监听动态加载的文章（防抖，避免频繁扫描）
  var timer = null;
  function scheduleScan() {
    if (timer) clearTimeout(timer);
    timer = setTimeout(scan, 300);
  }
  if (window.MutationObserver) {
    var observer = new MutationObserver(scheduleScan);
    observer.observe(document.documentElement, { childList: true, subtree: true });
  }

  scan();
  setTimeout(scan, 800);
  setTimeout(scan, 2000);
})();
