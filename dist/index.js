(function () {
  if (window.top !== window.self) return;
  if (window.__VEGAPLAY_TB_V2__) return;
  window.__VEGAPLAY_TB_V2__ = true;

  var VERSION = '2.0';
  var ZOOM_LEVELS = [100, 115, 130];
  var currentZoom = 100;
  var cursorMode = false;
  var barHidden = false;
  var helpVisible = false;
  var currentFocus = null;
  var toastTimer = null;

  // Virtual cursor state
  var cursorX = Math.round(window.innerWidth / 2);
  var cursorY = Math.round(window.innerHeight / 2);
  var lastCursorKeyTime = 0;
  var cursorSpeed = 20;

  // Safe localStorage helpers (ES5)
  function loadPref(key, fallback) {
    try {
      var v = window.localStorage.getItem(key);
      return v !== null ? v : fallback;
    } catch (e) {
      return fallback;
    }
  }

  function savePref(key, val) {
    try {
      window.localStorage.setItem(key, String(val));
    } catch (e) {}
  }

  function elMatches(el, selector) {
    if (!el || el.nodeType !== 1) return false;
    var fn = el.matches || el.webkitMatchesSelector || el.msMatchesSelector;
    if (!fn) return false;
    try {
      return fn.call(el, selector);
    } catch (e) {
      return false;
    }
  }

  function elClosest(el, selector) {
    var cur = el;
    while (cur && cur.nodeType === 1) {
      if (elMatches(cur, selector)) return cur;
      cur = cur.parentElement;
    }
    return null;
  }

  // 1. Inject TV styles (without overriding position on focused elements)
  var style = document.createElement('style');
  style.type = 'text/css';
  style.appendChild(document.createTextNode(
    'html, body { overflow-x: hidden !important; }' +
    'body.tb-bar-active { padding-top: 44px !important; }' +
    '::-webkit-scrollbar { display: none !important; }' +
    '.tb-tv-focus {' +
    '  outline: 4px solid #00e5ff !important;' +
    '  outline-offset: 2px !important;' +
    '  box-shadow: 0 0 20px rgba(0, 229, 255, 0.9) !important;' +
    '  border-radius: 4px !important;' +
    '}' +
    '#tb-tv-bar {' +
    '  position: fixed !important;' +
    '  top: 0 !important; left: 0 !important; right: 0 !important;' +
    '  height: 42px !important;' +
    '  background: rgba(12, 16, 24, 0.94) !important;' +
    '  border-bottom: 1px solid rgba(0, 229, 255, 0.35) !important;' +
    '  display: flex !important; align-items: center !important;' +
    '  padding: 0 14px !important; gap: 8px !important;' +
    '  z-index: 2147483640 !important;' +
    '  font-family: Arial, sans-serif !important;' +
    '  box-sizing: border-box !important;' +
    '}' +
    '#tb-tv-bar.tb-hidden { display: none !important; }' +
    '.tb-bar-brand {' +
    '  color: #00e5ff !important; font-weight: bold !important;' +
    '  font-size: 14px !important; margin-right: 8px !important;' +
    '  white-space: nowrap !important;' +
    '}' +
    '.tb-bar-btn {' +
    '  background: #1d2636 !important; color: #f1f5f9 !important;' +
    '  border: 1px solid #334155 !important; border-radius: 6px !important;' +
    '  padding: 5px 12px !important; font-size: 13px !important;' +
    '  cursor: pointer !important; white-space: nowrap !important;' +
    '  line-height: 1.2 !important;' +
    '}' +
    '.tb-bar-btn.tb-active {' +
    '  background: #007791 !important; border-color: #00e5ff !important;' +
    '  color: #ffffff !important;' +
    '}' +
    '.tb-bar-hint {' +
    '  margin-left: auto !important; color: #94a3b8 !important;' +
    '  font-size: 12px !important; white-space: nowrap !important;' +
    '}' +
    '#tb-tv-toast {' +
    '  position: fixed !important; bottom: 28px !important; left: 50% !important;' +
    '  transform: translateX(-50%) !important;' +
    '  background: rgba(12, 16, 24, 0.94) !important; color: #ffffff !important;' +
    '  border: 2px solid #00e5ff !important; border-radius: 8px !important;' +
    '  padding: 10px 20px !important; font-size: 16px !important;' +
    '  font-family: Arial, sans-serif !important;' +
    '  z-index: 2147483645 !important; pointer-events: none !important;' +
    '  opacity: 0; transition: opacity 0.18s ease !important;' +
    '}' +
    '#tb-tv-toast.tb-show { opacity: 1 !important; }' +
    '#tb-tv-cursor {' +
    '  position: fixed !important; width: 24px !important; height: 24px !important;' +
    '  border-radius: 50% !important; background: rgba(0, 229, 255, 0.35) !important;' +
    '  border: 3px solid #ffffff !important;' +
    '  box-shadow: 0 0 12px #00e5ff, 0 0 4px #000000 !important;' +
    '  pointer-events: none !important; z-index: 2147483647 !important;' +
    '  display: none !important; transform: translate(-50%, -50%) !important;' +
    '}' +
    '#tb-tv-cursor.tb-click-pulse {' +
    '  background: rgba(0, 229, 255, 0.9) !important;' +
    '  transform: translate(-50%, -50%) scale(1.35) !important;' +
    '}' +
    '#tb-tv-help {' +
    '  position: fixed !important; top: 50% !important; left: 50% !important;' +
    '  transform: translate(-50%, -50%) !important;' +
    '  background: rgba(10, 14, 22, 0.96) !important; color: #f8fafc !important;' +
    '  border: 2px solid #00e5ff !important; border-radius: 12px !important;' +
    '  padding: 20px 26px !important; z-index: 2147483646 !important;' +
    '  font-family: Arial, sans-serif !important; font-size: 15px !important;' +
    '  line-height: 1.6 !important; max-width: 560px !important; display: none !important;' +
    '}' +
    '#tb-tv-help.tb-show { display: block !important; }' +
    '#tb-tv-help h3 { margin: 0 0 10px 0 !important; color: #00e5ff !important; font-size: 18px !important; }' +
    '#tb-tv-help p { margin: 4px 0 !important; }'
  ));
  (document.head || document.documentElement).appendChild(style);

  // 2. Block ad popups and keep same-site links in the same tab
  window.open = function (url) {
    if (url && typeof url === 'string') {
      if (url.charAt(0) === '/' || url.indexOf(location.hostname) !== -1) {
        window.location.href = url;
      } else {
        showToast('Blocked popup redirect');
      }
    }
    return null;
  };

  document.addEventListener('click', function (e) {
    var link = elClosest(e.target, 'a[target="_blank"]');
    if (link && link.href) {
      if (link.href.indexOf(location.hostname) !== -1) {
        link.removeAttribute('target');
      }
    }
  }, true);

  // 3. Build TV Control Bar, Toast, Virtual Cursor, and Help Overlay
  var barEl, toastEl, cursorEl, helpEl, cursorBtnEl, zoomBtnEl;

  function showToast(msg) {
    if (!toastEl) return;
    toastEl.textContent = msg;
    toastEl.classList.add('tb-show');
    if (toastTimer) clearTimeout(toastTimer);
    toastTimer = setTimeout(function () {
      toastEl.classList.remove('tb-show');
    }, 2000);
  }

  function applyZoom(percent, silent) {
    currentZoom = percent;
    savePref('tb_vegaplay_zoom', percent);
    if (document.body) {
      document.body.style.zoom = (percent === 100) ? '' : (percent + '%');
    }
    if (zoomBtnEl) {
      zoomBtnEl.textContent = 'Zoom: ' + percent + '%';
    }
    if (!silent) showToast('TV Zoom: ' + percent + '%');
  }

  function cycleZoom() {
    var idx = 0;
    for (var i = 0; i < ZOOM_LEVELS.length; i++) {
      if (ZOOM_LEVELS[i] === currentZoom) {
        idx = (i + 1) % ZOOM_LEVELS.length;
        break;
      }
    }
    applyZoom(ZOOM_LEVELS[idx], false);
  }

  function setBarVisibility(show) {
    barHidden = !show;
    if (!barEl) return;
    if (show && !isFullscreen()) {
      barEl.classList.remove('tb-hidden');
      if (document.body) document.body.classList.add('tb-bar-active');
    } else {
      barEl.classList.add('tb-hidden');
      if (document.body) document.body.classList.remove('tb-bar-active');
    }
  }

  function setHelpVisibility(show) {
    helpVisible = !!show;
    if (!helpEl) return;
    if (helpVisible) helpEl.classList.add('tb-show');
    else helpEl.classList.remove('tb-show');
  }

  function updateCursorPosition() {
    if (!cursorEl) return;
    cursorEl.style.left = cursorX + 'px';
    cursorEl.style.top = cursorY + 'px';
  }

  function setCursorMode(enabled) {
    cursorMode = !!enabled;
    if (cursorBtnEl) {
      cursorBtnEl.textContent = cursorMode ? 'Cursor: ON' : 'Cursor: OFF';
      if (cursorMode) cursorBtnEl.classList.add('tb-active');
      else cursorBtnEl.classList.remove('tb-active');
    }
    if (cursorEl) {
      cursorEl.style.display = cursorMode ? 'block' : 'none';
    }
    if (cursorMode) {
      if (currentFocus && currentFocus.classList) {
        currentFocus.classList.remove('tb-tv-focus');
      }
      cursorX = Math.round(window.innerWidth / 2);
      cursorY = Math.round(window.innerHeight / 2);
      updateCursorPosition();
      showToast('Cursor Mode: ON (Arrows move, OK clicks, Back exits)');
    } else {
      showToast('Cursor Mode: OFF (D-pad navigation)');
      initFocus();
    }
  }

  function clickAtCursor() {
    if (!cursorEl) return;
    cursorEl.classList.add('tb-click-pulse');
    setTimeout(function () {
      if (cursorEl) cursorEl.classList.remove('tb-click-pulse');
    }, 160);

    var target = document.elementFromPoint(cursorX, cursorY);
    if (!target) return;

    var evOpts = { bubbles: true, cancelable: true, clientX: cursorX, clientY: cursorY };
    try {
      target.dispatchEvent(new MouseEvent('mouseover', evOpts));
      target.dispatchEvent(new MouseEvent('mousedown', evOpts));
      target.dispatchEvent(new MouseEvent('mouseup', evOpts));
    } catch (e) {}

    if (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA') {
      target.focus();
      target.click();
    } else if (typeof target.click === 'function') {
      target.click();
    } else {
      try {
        target.dispatchEvent(new MouseEvent('click', evOpts));
      } catch (e) {}
    }
  }

  function jumpToSearch() {
    var selectors = [
      'input[type="search"]',
      'input[name*="search" i]',
      'input[placeholder*="search" i]',
      'input[aria-label*="search" i]',
      'input[type="text"]',
      'button[aria-label*="search" i]',
      'a[href*="search"]',
      '[class*="search"] input',
      '[class*="search"] button'
    ];
    for (var i = 0; i < selectors.length; i++) {
      var nodes = document.querySelectorAll(selectors[i]);
      for (var j = 0; j < nodes.length; j++) {
        if (nodes[j].id && nodes[j].id.indexOf('tb-') === 0) continue;
        if (isVisible(nodes[j])) {
          if (cursorMode) setCursorMode(false);
          setFocus(nodes[j]);
          nodes[j].focus();
          nodes[j].click();
          showToast('Search opened');
          return;
        }
      }
    }
    showToast('No search box found on this page');
  }

  function createOverlayUI() {
    if (!document.body || document.getElementById('tb-tv-bar')) return;

    barEl = document.createElement('div');
    barEl.id = 'tb-tv-bar';

    var brand = document.createElement('span');
    brand.className = 'tb-bar-brand';
    brand.textContent = 'VegaPlay TV';
    barEl.appendChild(brand);

    function addBarButton(label, handler) {
      var btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'tb-bar-btn';
      btn.textContent = label;
      btn.addEventListener('click', function (e) {
        e.preventDefault();
        e.stopPropagation();
        handler();
      });
      barEl.appendChild(btn);
      return btn;
    }

    addBarButton('Home', function () {
      window.location.href = 'https://vegaplay.im/';
    });
    addBarButton('Search', jumpToSearch);
    cursorBtnEl = addBarButton('Cursor: OFF', function () {
      setCursorMode(!cursorMode);
    });
    zoomBtnEl = addBarButton('Zoom: 100%', cycleZoom);
    addBarButton('Reload', function () {
      showToast('Reloading...');
      window.location.reload();
    });
    addBarButton('Help', function () {
      setHelpVisibility(!helpVisible);
    });
    addBarButton('Hide Bar', function () {
      setBarVisibility(false);
      showToast('Bar hidden (Press Yellow/Info or Up at top to show)');
    });

    var hint = document.createElement('span');
    hint.className = 'tb-bar-hint';
    hint.textContent = 'CH+/- Scroll | Blue: Cursor | Red: Fullscreen';
    barEl.appendChild(hint);

    toastEl = document.createElement('div');
    toastEl.id = 'tb-tv-toast';

    cursorEl = document.createElement('div');
    cursorEl.id = 'tb-tv-cursor';

    helpEl = document.createElement('div');
    helpEl.id = 'tb-tv-help';
    helpEl.innerHTML =
      '<h3>VegaPlay TV Remote Controls (v' + VERSION + ')</h3>' +
      '<p><b>Arrows + OK:</b> Highlight &amp; open movies, menus, and buttons</p>' +
      '<p><b>CH+ / CH-:</b> Fast page scroll (or skip 30s in fullscreen video)</p>' +
      '<p><b>Blue (or TV Bar):</b> Toggle Virtual Mouse Cursor for tricky buttons</p>' +
      '<p><b>Red:</b> Toggle video / player fullscreen</p>' +
      '<p><b>Green / Search:</b> Jump straight to Search bar</p>' +
      '<p><b>Yellow / Info:</b> Show or hide top TV bar</p>' +
      '<p><b>Media Keys:</b> Play/Pause, Rewind (-10s), Fast Forward (+10s)</p>' +
      '<p><b>Back:</b> Close help / cursor / fullscreen, or go to previous page</p>';

    document.body.appendChild(barEl);
    document.body.appendChild(toastEl);
    document.body.appendChild(cursorEl);
    document.body.appendChild(helpEl);

    setBarVisibility(true);

    var savedZoom = parseInt(loadPref('tb_vegaplay_zoom', '100'), 10);
    if (ZOOM_LEVELS.indexOf(savedZoom) !== -1) {
      applyZoom(savedZoom, true);
    }

    showToast('VegaPlay TV v' + VERSION + ' Ready');
  }

  // 4. Smart Spatial Navigation Engine
  var BASE_SELECTOR = 'a[href], button, input, select, textarea, summary, [role="button"], [role="link"], [role="tab"], [role="menuitem"], [tabindex]:not([tabindex="-1"]), [onclick]';
  var CARD_SELECTOR = 'article, figure, li, [class*="card"], [class*="movie"], [class*="poster"], [class*="item"], [class*="episode"], [class*="server"], [class*="btn"]';

  function isVisible(el) {
    if (!el || el.disabled) return false;
    var rect = el.getBoundingClientRect();
    if (rect.width < 10 || rect.height < 10) return false;
    var cs = window.getComputedStyle(el);
    if (cs.visibility === 'hidden' || cs.display === 'none' || parseFloat(cs.opacity) === 0) {
      return false;
    }
    return true;
  }

  function isGiantContainer(rect) {
    return rect.width > window.innerWidth * 0.88 && rect.height > window.innerHeight * 0.65;
  }

  function getFocusableElements() {
    var seen = [];
    var list = [];

    function addIfValid(el, checkPointer) {
      if (!el || seen.indexOf(el) !== -1) return;
      if (elClosest(el, '#tb-tv-help')) return;
      if (!isVisible(el)) return;
      var rect = el.getBoundingClientRect();
      if (isGiantContainer(rect)) return;

      if (checkPointer) {
        var cs = window.getComputedStyle(el);
        if (cs.cursor !== 'pointer') return;
        // Skip if it already contains or sits inside a standard link/button
        if (elClosest(el, 'a[href], button')) return;
        if (el.querySelector('a[href], button')) return;
      }

      seen.push(el);
      list.push(el);
    }

    var baseNodes = document.querySelectorAll(BASE_SELECTOR);
    for (var i = 0; i < baseNodes.length; i++) {
      addIfValid(baseNodes[i], false);
    }

    var cardNodes = document.querySelectorAll(CARD_SELECTOR);
    for (var j = 0; j < cardNodes.length; j++) {
      addIfValid(cardNodes[j], true);
    }

    return list;
  }

  function setFocus(el) {
    if (!el) return;
    if (currentFocus && currentFocus.classList) {
      currentFocus.classList.remove('tb-tv-focus');
    }
    currentFocus = el;
    if (currentFocus.classList) {
      currentFocus.classList.add('tb-tv-focus');
    }
    if (!elClosest(currentFocus, '#tb-tv-bar')) {
      try {
        currentFocus.scrollIntoView({ behavior: 'smooth', block: 'center', inline: 'center' });
      } catch (e) {
        try { currentFocus.scrollIntoView(false); } catch (err) {}
      }
    }
  }

  function focusNearestToCenter() {
    var list = getFocusableElements();
    if (!list.length) return;
    var cx = window.innerWidth / 2;
    var cy = window.innerHeight / 2;
    var best = null;
    var bestDist = Infinity;

    for (var i = 0; i < list.length; i++) {
      var el = list[i];
      if (elClosest(el, '#tb-tv-bar')) continue;
      var r = el.getBoundingClientRect();
      if (r.bottom < 44 || r.top > window.innerHeight) continue;
      var dx = (r.left + r.width / 2) - cx;
      var dy = (r.top + r.height / 2) - cy;
      var dist = dx * dx + dy * dy;
      if (dist < bestDist) {
        bestDist = dist;
        best = el;
      }
    }
    if (best) setFocus(best);
    else setFocus(list[0]);
  }

  function initFocus() {
    if (cursorMode) return;
    if (currentFocus && document.body && document.body.contains(currentFocus) && isVisible(currentFocus)) {
      return;
    }
    var list = getFocusableElements();
    for (var i = 0; i < list.length; i++) {
      if (!elClosest(list[i], '#tb-tv-bar')) {
        setFocus(list[i]);
        return;
      }
    }
    if (list.length) setFocus(list[0]);
  }

  function moveFocus(direction) {
    var elements = getFocusableElements();
    if (!elements.length) return;

    if (!currentFocus || !document.body || !document.body.contains(currentFocus) || !isVisible(currentFocus)) {
      initFocus();
      return;
    }

    var currRect = currentFocus.getBoundingClientRect();
    var cx = currRect.left + currRect.width / 2;
    var cy = currRect.top + currRect.height / 2;
    var best = null;
    var bestScore = Infinity;

    for (var i = 0; i < elements.length; i++) {
      var el = elements[i];
      if (el === currentFocus) continue;
      var r = el.getBoundingClientRect();
      var ex = r.left + r.width / 2;
      var ey = r.top + r.height / 2;
      var dx = ex - cx;
      var dy = ey - cy;

      if (direction === 'left' && dx >= -6) continue;
      if (direction === 'right' && dx <= 6) continue;
      if (direction === 'up' && dy >= -6) continue;
      if (direction === 'down' && dy <= 6) continue;

      var primary = (direction === 'left' || direction === 'right') ? Math.abs(dx) : Math.abs(dy);
      var secondary = (direction === 'left' || direction === 'right') ? Math.abs(dy) : Math.abs(dx);

      // Strongly favor elements aligned on the same row or column
      var overlapBonus = 0;
      if (direction === 'left' || direction === 'right') {
        if (r.top < currRect.bottom && r.bottom > currRect.top) overlapBonus = -60;
      } else {
        if (r.left < currRect.right && r.right > currRect.left) overlapBonus = -60;
      }

      var score = primary + secondary * 2.8 + overlapBonus;
      if (score < bestScore) {
        bestScore = score;
        best = el;
      }
    }

    if (best) {
      setFocus(best);
    } else if (direction === 'down') {
      window.scrollBy(0, Math.round(window.innerHeight * 0.45));
      setTimeout(focusNearestToCenter, 150);
    } else if (direction === 'up') {
      if (window.pageYOffset > 10) {
        window.scrollBy(0, -Math.round(window.innerHeight * 0.45));
        setTimeout(focusNearestToCenter, 150);
      } else if (barHidden) {
        setBarVisibility(true);
        var firstBarBtn = barEl ? barEl.querySelector('.tb-bar-btn') : null;
        if (firstBarBtn) setFocus(firstBarBtn);
      }
    }
  }

  // 5. Video & Iframe Fullscreen Controls
  function getActiveVideo() {
    var videos = document.querySelectorAll('video');
    for (var i = 0; i < videos.length; i++) {
      if (videos[i].readyState > 0 || !videos[i].paused) return videos[i];
    }
    return videos.length ? videos[0] : null;
  }

  function getActivePlayerIframe() {
    var frames = document.querySelectorAll('iframe');
    var best = null;
    var maxArea = 0;
    for (var i = 0; i < frames.length; i++) {
      var r = frames[i].getBoundingClientRect();
      var area = r.width * r.height;
      if (r.width >= 280 && r.height >= 160 && area > maxArea) {       
          maxArea = area;
        best = frames[i];
      }
    }
    return best;
  }

  function isFullscreen() {
    return !!(document.fullscreenElement || document.webkitFullscreenElement);
  }

  function requestElFullscreen(el) {
    if (!el) return false;
    if (el.requestFullscreen) { el.requestFullscreen(); return true; }
    if (el.webkitRequestFullscreen) { el.webkitRequestFullscreen(); return true; }
    if (el.webkitEnterFullscreen) { el.webkitEnterFullscreen(); return true; }
    return false;
  }

  function toggleFullscreen() {
    if (isFullscreen()) {
      if (document.exitFullscreen) document.exitFullscreen();
      else if (document.webkitExitFullscreen) document.webkitExitFullscreen();
      showToast('Exited fullscreen');
      return;
    }
    var target = getActiveVideo() || getActivePlayerIframe();
    if (target && requestElFullscreen(target)) {
      showToast('Fullscreen');
    } else {
      showToast('No video player found');
    }
  }

  function togglePlayPause(video) {
    if (!video) return;
    if (video.paused) {
      video.play();
      showToast('Play');
    } else {
      video.pause();
      showToast('Paused');
    }
  }

  function seekVideo(video, delta) {
    if (!video) return;
    var next = Math.max(0, video.currentTime + delta);
    if (video.duration && !isNaN(video.duration)) {
      next = Math.min(video.duration, next);
    }
    video.currentTime = next;
    showToast((delta > 0 ? 'Forward +' : 'Rewind ') + delta + 's');
  }

  function cycleSubtitles(video) {
    if (!video || !video.textTracks || !video.textTracks.length) {
      showToast('No subtitles available');
      return;
    }
    var tracks = video.textTracks;
    var activeIdx = -1;
    for (var i = 0; i < tracks.length; i++) {
      if (tracks[i].mode === 'showing') activeIdx = i;
      tracks[i].mode = 'disabled';
    }
    var nextIdx = activeIdx + 1;
    if (nextIdx < tracks.length) {
      tracks[nextIdx].mode = 'showing';
      showToast('Subtitles: ' + (tracks[nextIdx].label || tracks[nextIdx].language || ('Track ' + (nextIdx + 1))));
    } else {
      showToast('Subtitles: OFF');
    }
  }

  function onFullscreenChange() {
    if (isFullscreen()) {
      if (barEl) barEl.classList.add('tb-hidden');
      if (document.body) document.body.classList.remove('tb-bar-active');
    } else if (!barHidden) {
      setBarVisibility(true);
    }
  }

  document.addEventListener('fullscreenchange', onFullscreenChange);
  document.addEventListener('webkitfullscreenchange', onFullscreenChange);

  // 6. Main Samsung TV Remote Handler
  document.addEventListener('keydown', function (e) {
    var code = e.keyCode;
    var activeTag = document.activeElement ? document.activeElement.tagName : '';
    var inInput = (activeTag === 'INPUT' || activeTag === 'TEXTAREA');
    var video = getActiveVideo();

    // Back / Return (Samsung Tizen = 10009, Desktop Escape = 27)
    if (code === 10009 || code === 27) {
      if (helpVisible) {
        e.preventDefault();
        setHelpVisibility(false);
        return;
      }
      if (cursorMode) {
        e.preventDefault();
        setCursorMode(false);
        return;
      }
      if (isFullscreen()) {
        e.preventDefault();
        toggleFullscreen();
        return;
      }
      if (inInput) {
        e.preventDefault();
        document.activeElement.blur();
        return;
      }
      var isHomePage = (location.pathname === '/' && !location.search && !location.hash);
      if (!isHomePage && window.history.length > 1) {
        e.preventDefault();
        window.history.back();
      }
      return;
    }

    // Allow TV keyboard typing when inside an input field
    if (inInput && code !== 38 && code !== 40) return;

    // Color & Utility Shortcut Keys
    if (code === 406) { e.preventDefault(); setCursorMode(!cursorMode); return; } // Blue: Cursor Mode
    if (code === 403) { e.preventDefault(); toggleFullscreen(); return; } // Red: Fullscreen
    if (code === 404 || code === 10225) { e.preventDefault(); jumpToSearch(); return; } // Green / Search
    if (code === 405 || code === 457) { // Yellow / Info: Toggle TV Bar
      e.preventDefault();
      setBarVisibility(barHidden);
      showToast(barHidden ? 'TV Bar hidden' : 'TV Bar shown');
      return;
    }
    if (code === 10221) { e.preventDefault(); cycleSubtitles(video); return; } // Caption

    // Media Playback Keys
    if (code === 10252) { e.preventDefault(); togglePlayPause(video); return; }
    if (code === 415 && video) { e.preventDefault(); video.play(); showToast('Play'); return; }
    if (code === 19 && video) { e.preventDefault(); video.pause(); showToast('Paused'); return; }
    if (code === 413 && video) {
      e.preventDefault();
      video.pause();
      if (isFullscreen()) toggleFullscreen();
      showToast('Stopped');
      return;
    }
    if (code === 412 && video) { e.preventDefault(); seekVideo(video, -10); return; }
    if (code === 417 && video) { e.preventDefault(); seekVideo(video, 10); return; }

    // Channel Up / Down: Fast Scroll (or +/-30s in fullscreen video)
    if (code === 427) {
      e.preventDefault();
      if (isFullscreen() && video) { seekVideo(video, 30); return; }
      window.scrollBy(0, -Math.round(window.innerHeight * 0.7));
      if (!cursorMode) setTimeout(focusNearestToCenter, 150);
      return;
    }
    if (code === 428) {
      e.preventDefault();
      if (isFullscreen() && video) { seekVideo(video, -30); return; }
      window.scrollBy(0, Math.round(window.innerHeight * 0.7));
      if (!cursorMode) setTimeout(focusNearestToCenter, 150);
      return;
    }

    // Virtual Mouse Cursor Mode Navigation
    if (cursorMode) {
      if (code === 37 || code === 38 || code === 39 || code === 40) {
        e.preventDefault();
        var now = Date.now();
        if (now - lastCursorKeyTime < 180) {
          cursorSpeed = Math.min(48, cursorSpeed + 6);
        } else {
          cursorSpeed = 20;
        }
        lastCursorKeyTime = now;

        if (code === 37) cursorX = Math.max(4, cursorX - cursorSpeed);
        if (code === 39) cursorX = Math.min(window.innerWidth - 4, cursorX + cursorSpeed);
        if (code === 38) {
          cursorY = Math.max(4, cursorY - cursorSpeed);
          if (cursorY < 60) window.scrollBy(0, -140);
        }
        if (code === 40) {
          cursorY = Math.min(window.innerHeight - 4, cursorY + cursorSpeed);
          if (cursorY > window.innerHeight - 60) window.scrollBy(0, 140);
        }
        updateCursorPosition();
        return;
      }
      if (code === 13) {
        e.preventDefault();
        clickAtCursor();
        return;
      }
    }

    // Fullscreen Video D-Pad Controls
    if (isFullscreen() && video) {
      if (code === 13) { e.preventDefault(); togglePlayPause(video); return; }
      if (code === 37) { e.preventDefault(); seekVideo(video, -10); return; }
      if (code === 39) { e.preventDefault(); seekVideo(video, 10); return; }
    }

    // Standard D-Pad Spatial Navigation
    if (code === 37) { e.preventDefault(); moveFocus('left'); return; }
    if (code === 38) { e.preventDefault(); if (inInput) document.activeElement.blur(); moveFocus('up'); return; }
    if (code === 39) { e.preventDefault(); moveFocus('right'); return; }
    if (code === 40) { e.preventDefault(); if (inInput) document.activeElement.blur(); moveFocus('down'); return; }

    // OK / Enter button
    if (code === 13 && currentFocus) {
      e.preventDefault();
      if (currentFocus.tagName === 'INPUT' || currentFocus.tagName === 'TEXTAREA') {
        currentFocus.focus();
        currentFocus.click();
      } else {
        currentFocus.click();
      }
    }
  }, true);

  // 7. Boot safely whether injected before or after page load
  function boot() {
    createOverlayUI();
    setTimeout(initFocus, 400);
    setTimeout(initFocus, 1600);
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', boot);
    window.addEventListener('load', function () {
      createOverlayUI();
      setTimeout(initFocus, 500);
    });
  } else {
    boot();
  }
})();
