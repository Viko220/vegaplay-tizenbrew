(function () {
  if (window.top !== window.self) return;
  if (window.__VEGAPLAY_TB_LOADED__) return;
  window.__VEGAPLAY_TB_LOADED__ = true;

  // 1. Inject TV-friendly styles and high-visibility cyan focus ring
  var style = document.createElement('style');
  style.type = 'text/css';
  style.appendChild(document.createTextNode(
    'html, body { overflow-x: hidden !important; }' +
    '::-webkit-scrollbar { display: none !important; }' +
    '.tb-tv-focus {' +
    '  outline: 4px solid #00e5ff !important;' +
    '  outline-offset: 2px !important;' +
    '  box-shadow: 0 0 18px rgba(0, 229, 255, 0.85) !important;' +
    '  position: relative !important;' +
    '  z-index: 9999 !important;' +
    '}'
  ));
  (document.head || document.documentElement).appendChild(style);

  // Prevent popups/new tabs from hijacking the single-window TV browser
  window.open = function (url) {
    if (url && typeof url === 'string' && url.indexOf(location.hostname) !== -1) {
      window.location.href = url;
    }
    return null;
  };

  var currentFocus = null;
  var SELECTOR = 'a, button, input, select, textarea, summary, video, [role="button"], [tabindex]:not([tabindex="-1"]), [onclick]';

  function isVisible(el) {
    if (!el || el.disabled) return false;
    var rect = el.getBoundingClientRect();
    if (rect.width < 8 || rect.height < 8) return false;
    var cs = window.getComputedStyle(el);
    if (cs.visibility === 'hidden' || cs.display === 'none' || parseFloat(cs.opacity) === 0) {
      return false;
    }
    return true;
  }

  function getFocusableElements() {
    var nodes = document.querySelectorAll(SELECTOR);
    var list = [];
    for (var i = 0; i < nodes.length; i++) {
      if (isVisible(nodes[i])) list.push(nodes[i]);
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
    try {
      currentFocus.scrollIntoView({ behavior: 'smooth', block: 'center', inline: 'center' });
    } catch (e) {
      try { currentFocus.scrollIntoView(false); } catch (err) {}
    }
  }

  function initFocus() {
    if (currentFocus && document.body && document.body.contains(currentFocus) && isVisible(currentFocus)) {
      return;
    }
    var list = getFocusableElements();
    if (list.length) setFocus(list[0]);
  }

  function moveFocus(direction) {
    var elements = getFocusableElements();
    if (!elements.length) return;

    if (!currentFocus || !document.body || !document.body.contains(currentFocus) || !isVisible(currentFocus)) {
      setFocus(elements[0]);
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

      if (direction === 'left' && dx >= -5) continue;
      if (direction === 'right' && dx <= 5) continue;
      if (direction === 'up' && dy >= -5) continue;
      if (direction === 'down' && dy <= 5) continue;

      var primary = (direction === 'left' || direction === 'right') ? Math.abs(dx) : Math.abs(dy);
      var secondary = (direction === 'left' || direction === 'right') ? Math.abs(dy) : Math.abs(dx);
      var score = primary + secondary * 2.5;

      if (score < bestScore) {
        bestScore = score;
        best = el;
      }
    }

    if (best) {
      setFocus(best);
    } else if (direction === 'down') {
      window.scrollBy(0, 260);
    } else if (direction === 'up') {
      window.scrollBy(0, -260);
    }
  }

  function getActiveVideo() {
    var videos = document.querySelectorAll('video');
    for (var i = 0; i < videos.length; i++) {
      if (videos[i].readyState > 0 || !videos[i].paused) return videos[i];
    }
    return videos.length ? videos[0] : null;
  }

  function isFullscreen() {
    return !!(document.fullscreenElement || document.webkitFullscreenElement);
  }

  function toggleFullscreen(video) {
    if (isFullscreen()) {
      if (document.exitFullscreen) document.exitFullscreen();
      else if (document.webkitExitFullscreen) document.webkitExitFullscreen();
      return;
    }
    if (!video) return;
    if (video.requestFullscreen) video.requestFullscreen();
    else if (video.webkitRequestFullscreen) video.webkitRequestFullscreen();
    else if (video.webkitEnterFullscreen) video.webkitEnterFullscreen();
  }

  function togglePlayPause(video) {
    if (!video) return;
    if (video.paused) video.play();
    else video.pause();
  }

  // 2. Samsung TV Remote key handler
  document.addEventListener('keydown', function (e) {
    var code = e.keyCode;
    var activeTag = document.activeElement ? document.activeElement.tagName : '';
    var inInput = (activeTag === 'INPUT' || activeTag === 'TEXTAREA');
    var video = getActiveVideo();

    // Back / Return (Samsung Tizen = 10009, Desktop Escape = 27)
    if (code === 10009 || code === 27) {
      if (isFullscreen()) {
        e.preventDefault();
        toggleFullscreen(video);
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

    // Let the TV on-screen keyboard work normally while typing
    if (inInput && code !== 38 && code !== 40) return;

    // Media keys (Play/Pause, Play, Pause, Rewind, FastForward)
    if (code === 10252) { e.preventDefault(); togglePlayPause(video); return; }
    if (code === 415 && video) { e.preventDefault(); video.play(); return; }
    if (code === 19 && video) { e.preventDefault(); video.pause(); return; }
    if (code === 412 && video) { e.preventDefault(); video.currentTime = Math.max(0, video.currentTime - 10); return; }
    if (code === 417 && video) { e.preventDefault(); video.currentTime = video.currentTime + 10; return; }

    // Red button (403): Toggle video fullscreen
    if (code === 403 && video) {
      e.preventDefault();
      toggleFullscreen(video);
      return;
    }

    // Fullscreen video controls using standard D-pad / OK
    if (isFullscreen() && video) {
      if (code === 13) { e.preventDefault(); togglePlayPause(video); return; }
      if (code === 37) { e.preventDefault(); video.currentTime = Math.max(0, video.currentTime - 10); return; }
      if (code === 39) { e.preventDefault(); video.currentTime = video.currentTime + 10; return; }
    }

    // D-pad navigation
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

  // Initialize focus whether TizenBrew injects before or after page load
  if (document.readyState === 'complete') {
    setTimeout(initFocus, 500);
    setTimeout(initFocus, 1800);
  } else {
    window.addEventListener('load', function () {
      setTimeout(initFocus, 500);
      setTimeout(initFocus, 1800);
    });
  }
})();
