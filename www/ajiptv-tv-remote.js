// ============================================================================
// AJIPTV Beta v1.0.14 — Google TV / Android TV Leanback & D-Pad Engine
// - Auto-scales 960x540 (320dpi Google TV WebView) to crisp 1540px widescreen UI
// - Full 5-Way D-Pad Spatial Remote Navigation (Up / Down / Left / Right / OK)
// - Auto-expands Live Sports Period/Inning Box Scores on D-Pad card focus!
// - TV Remote Back / Escape Router (Closes Menus -> Player -> Detail -> Sidebar)
// - Media Remote Keys (Play/Pause, Fast-Forward, Rewind, Channel +/-)
// - Native Android TV Picture-in-Picture trigger (`window.AndroidTvBridge`)
// ============================================================================

(function initAjiptvGoogleTvEngine() {
  const IS_ANDROID_OR_TV = Boolean(window.AndroidTvBridge) || /Android|GoogleTV|AFT|BRAVIA|SHIELD|SmartTV|TV/i.test(navigator.userAgent || '');
  if (!IS_ANDROID_OR_TV || window.ajDesktop?.isElectron) {
    return; // Running on Windows Desktop — skip Android TV zoom & Leanback overrides!
  }
  const TV_STYLE = `
    /* Crisp, High-Visibility 10-Foot Google TV Focus Ring */
    .gtv-focused,
    button:focus-visible,
    select:focus-visible,
    input:focus-visible,
    .poster-card:focus,
    .live-card:focus,
    .cw-card:focus,
    .ep-row-card:focus {
      outline: 3.5px solid #ffffff !important;
      outline-offset: 3px !important;
      box-shadow: 0 0 0 6px rgba(37, 106, 235, 0.75), 0 18px 36px rgba(0, 0, 0, 0.92) !important;
      z-index: 35 !important;
    }

    .poster-card.gtv-focused,
    .cw-card.gtv-focused,
    .live-card.gtv-focused {
      transform: translateY(-5px) scale(1.055) !important;
    }

    /* Reveal Poster Play/Details overlay & Live Sports Box Score automatically when focused via D-Pad! */
    .poster-card.gtv-focused .card-play-overlay {
      opacity: 1 !important;
    }
    .scoreboard-card.gtv-focused .boxscore-hover-panel {
      opacity: 1 !important;
      transform: translateY(0) !important;
      pointer-events: auto !important;
    }

    .nav-item.gtv-focused {
      background: rgba(59, 130, 246, 0.28) !important;
      color: #ffffff !important;
    }

    /* Hide desktop-only VLC / Folder-picker buttons on Google TV */
    body.is-google-tv #v4DetailVlcBtn,
    body.is-google-tv #b110ModeFolderBox,
    body.is-google-tv option[value="folder"] {
      display: none !important;
    }
  `;

  let currentFocusedEl = null;

  // 1. Scale 960x540dp Google TV WebView cleanly so our 1540x920 Cinema UI fits 10-foot TVs edge-to-edge without phone cramped wrapping!
  function applyGoogleTvViewportZoom() {
    document.body.classList.add('is-google-tv');
    const sw = window.innerWidth || screen.width || 1920;
    // Standard Android TV / Chromecast with Google TV reports 960x540 CSS px (at devicePixelRatio 2.0 for 1080p, or 4.0 for 4K)
    if (sw > 0 && sw < 1360) {
      const zoomRatio = Math.max(0.55, Math.min(1.0, sw / 1480));
      document.documentElement.style.zoom = String(zoomRatio);
    } else {
      document.documentElement.style.zoom = '1';
    }
  }

  // 2. Discover all currently visible, interactive elements on the active screen/modal for D-Pad navigation
  function getActiveFocusScope() {
    // Priority order of modal / overlay scopes so D-Pad never wanders behind an open modal!
    const modalIds = [
      'b113UpdateModal',
      'b109OnboardingModal',
      'b109TapSyncModal',
      'profileModal',
      'playerOverlay',
      'detailPageStage',
      'multiViewStage'
    ];
    for (const id of modalIds) {
      const el = document.getElementById(id);
      if (el && !el.classList.contains('hidden') && el.offsetParent !== null) {
        return el;
      }
    }
    return document.body;
  }

  function collectFocusableElements() {
    const scope = getActiveFocusScope();

    // Ensure dynamic cards have tabIndex=0 so they can receive TV remote focus
    scope.querySelectorAll('.poster-card, .live-card, .cw-card, .ep-row-card').forEach(card => {
      if (!card.hasAttribute('tabindex')) card.setAttribute('tabindex', '0');
    });

    const candidates = Array.from(
      scope.querySelectorAll('button, select, input:not([type="hidden"]):not([type="file"]), [tabindex="0"]')
    );

    return candidates.filter(el => {
      if (el.disabled) return false;
      const style = window.getComputedStyle(el);
      if (style.display === 'none' || style.visibility === 'hidden' || parseFloat(style.opacity) === 0) return false;
      if (el.closest('.hidden')) return false;
      const rect = el.getBoundingClientRect();
      return rect.width > 8 && rect.height > 8;
    });
  }

  function setTvFocus(el, scrollSmooth = true) {
    if (!el) return;
    if (currentFocusedEl && currentFocusedEl !== el) {
      currentFocusedEl.classList.remove('gtv-focused');
    }
    currentFocusedEl = el;
    el.classList.add('gtv-focused');
    try { el.focus({ preventScroll: true }); } catch (_) {}

    if (scrollSmooth) {
      try {
        el.scrollIntoView({ behavior: 'smooth', block: 'nearest', inline: 'center' });
      } catch (_) {
        el.scrollIntoView(false);
      }
    }
  }

  // 2D Spatial D-Pad Nearest-Neighbor Finder (Up / Down / Left / Right)
  function moveSpatialFocus(direction) {
    const items = collectFocusableElements();
    if (!items.length) return;

    if (!currentFocusedEl || !items.includes(currentFocusedEl)) {
      // Pick sensible initial focus (active sidebar item or primary Play button)
      const scope = getActiveFocusScope();
      const preferred =
        scope.querySelector('#v4DetailPlayBtn') ||
        scope.querySelector('button[onclick="watchHeroItem()"]') ||
        scope.querySelector('.nav-item.active') ||
        items[0];
      setTvFocus(preferred);
      return;
    }

    const curRect = currentFocusedEl.getBoundingClientRect();
    const cx = curRect.left + curRect.width / 2;
    const cy = curRect.top + curRect.height / 2;
    const curRowScroller = currentFocusedEl.closest('.row-scroller, .row-scr, #v4RelatedRow');

    let bestCandidate = null;
    let bestScore = Infinity;

    for (const cand of items) {
      if (cand === currentFocusedEl) continue;
      const r = cand.getBoundingClientRect();
      const tx = r.left + r.width / 2;
      const ty = r.top + r.height / 2;
      const dx = tx - cx;
      const dy = ty - cy;

      let primaryDist = 0;
      let orthoDist = 0;

      if (direction === 'left') {
        if (dx >= -6) continue;
        primaryDist = -dx;
        orthoDist = Math.abs(dy);
      } else if (direction === 'right') {
        if (dx <= 6) continue;
        primaryDist = dx;
        orthoDist = Math.abs(dy);
      } else if (direction === 'up') {
        if (dy >= -6) continue;
        primaryDist = -dy;
        orthoDist = Math.abs(dx);
      } else if (direction === 'down') {
        if (dy <= 6) continue;
        primaryDist = dy;
        orthoDist = Math.abs(dx);
      }

      // Strongly prefer staying inside the same horizontal carousel rail when pressing Left/Right!
      let railBonus = 0;
      if ((direction === 'left' || direction === 'right') && curRowScroller) {
        if (cand.closest('.row-scroller, .row-scr, #v4RelatedRow') === curRowScroller) {
          railBonus = -250;
        } else if (cand.closest('aside.sidebar') && direction === 'left') {
          // Smoothly jump into the active left sidebar item when pressing Left from the leftmost card!
          if (cand.classList.contains('active')) railBonus = -180;
        } else {
          orthoDist *= 4.0;
        }
      }

      const score = primaryDist + (orthoDist * 2.35) + railBonus;
      if (score < bestScore) {
        bestScore = score;
        bestCandidate = cand;
      }
    }

    if (bestCandidate) {
      setTvFocus(bestCandidate);
    }
  }

  // 3. Google TV Remote Back Button Handler (Called by Android MainActivity `onBackPressed` OR Escape/Backspace)
  window.handleGoogleTvBack = function() {
    // 1. Close open popovers / modals first
    const popovers = ['b113UpdateModal', 'playerCcMenu', 'heroCcPopover', 'genreDropdownMenu', 'b109TapSyncModal', 'profileModal'];
    for (const id of popovers) {
      const el = document.getElementById(id);
      if (el && !el.classList.contains('hidden')) {
        el.classList.add('hidden');
        return true; // Consumed back press
      }
    }

    // 2. Exit Fullscreen Video Player if open
    const playerOv = document.getElementById('playerOverlay');
    if (playerOv && !playerOv.classList.contains('hidden')) {
      window.closePlayerOverlay?.();
      setTimeout(() => moveSpatialFocus('none'), 90);
      return true;
    }

    // 3. Close Movie / Series Detail Page back to Browse rails
    const detailStg = document.getElementById('detailPageStage');
    if (detailStg && !detailStg.classList.contains('hidden')) {
      document.getElementById('v4DetailBackBtn')?.click();
      setTimeout(() => moveSpatialFocus('none'), 90);
      return true;
    }

    // 4. Close Multi-View back to Live Sports
    const mvStg = document.getElementById('multiViewStage');
    if (mvStg && !mvStg.classList.contains('hidden')) {
      window.closeMultiViewStage?.();
      return true;
    }

    // 5. If focus is deep inside content rails, move focus to the active Left Sidebar menu item (classic Netflix/Google TV UX!)
    if (currentFocusedEl && !currentFocusedEl.closest('aside.sidebar')) {
      const activeNav = document.querySelector('aside.sidebar .nav-item.active') || document.querySelector('aside.sidebar .nav-item');
      if (activeNav) {
        setTvFocus(activeNav);
        return true;
      }
    }

    // Return false so Android can show "Press Back again to exit AJIPTV"
    return false;
  };

  // 4. Native Android TV Picture-in-Picture Hook
  const prevPip = window.requestVideoPip;
  window.requestVideoPip = async function() {
    if (window.AndroidTvBridge && typeof window.AndroidTvBridge.enterNativeTvPip === 'function') {
      const video = document.getElementById('cinemaVideo');
      // Hide top player HUD before shrinking into Google TV native corner PiP!
      document.getElementById('playerOverlay')?.classList.add('b112-hud-idle');
      if (video) video.controls = false;
      window.AndroidTvBridge.enterNativeTvPip();
      return;
    }
    if (prevPip) return prevPip();
  };

  window.onGoogleTvPipChanged = function(isInPip) {
    const video = document.getElementById('cinemaVideo');
    const ov = document.getElementById('playerOverlay');
    if (isInPip) {
      if (video) video.controls = false;
      ov?.classList.add('b112-hud-idle');
    } else {
      if (video) video.controls = true;
      ov?.classList.remove('b112-hud-idle');
    }
    window.renderCurrentSubtitleCue?.();
  };

  // 5. Intercept D-Pad Remote Keys & Media Remote Buttons
  window.addEventListener('keydown', (e) => {
    const activeTag = document.activeElement?.tagName || '';
    const isTypingInput = (activeTag === 'INPUT' || activeTag === 'TEXTAREA') && !['checkbox', 'range', 'button'].includes(document.activeElement?.type);
    const playerOpen = !document.getElementById('playerOverlay')?.classList.contains('hidden');
    const video = document.getElementById('cinemaVideo');

    // Media Play/Pause button on Google TV Remote (`MediaPlayPause`, `MediaPlay`, `MediaPause`)
    if (e.key === 'MediaPlayPause' || e.keyCode === 179) {
      e.preventDefault();
      if (playerOpen && video) {
        if (video.paused) video.play().catch(() => {});
        else video.pause();
      } else if (currentFocusedEl) {
        currentFocusedEl.click();
      }
      return;
    }
    if (e.key === 'MediaFastForward' || e.keyCode === 228) {
      if (playerOpen && video) { e.preventDefault(); video.currentTime += 15; window.renderCurrentSubtitleCue?.(); }
      return;
    }
    if (e.key === 'MediaRewind' || e.keyCode === 227) {
      if (playerOpen && video) { e.preventDefault(); video.currentTime = Math.max(0, video.currentTime - 15); window.renderCurrentSubtitleCue?.(); }
      return;
    }

    // When inside video player and HUD is idle, Left/Right seeks and Up/Down wakes HUD controls!
    if (playerOpen) {
      // Wake player HUD on Up arrow so D-Pad can select Audio / CC / Next Ep / PiP!
      if (e.key === 'ArrowUp' && document.getElementById('playerOverlay')?.classList.contains('b112-hud-idle')) {
        e.preventDefault();
        document.getElementById('playerOverlay').classList.remove('b112-hud-idle');
        const ccBtn = document.getElementById('playerCcBtn');
        if (ccBtn) setTvFocus(ccBtn);
        return;
      }
      // If a Skip Recap / Skip Intro / Next Episode floating button is visible on screen, pressing Enter/OK triggers it immediately!
      if (e.key === 'Enter') {
        const skipWrap = document.getElementById('b111PrecisionSkipWrap');
        if (skipWrap && !skipWrap.classList.contains('hidden') && skipWrap.style.display !== 'none') {
          if (!currentFocusedEl || !document.getElementById('playerOverlay').contains(currentFocusedEl)) {
            e.preventDefault();
            document.getElementById('b111PrecisionSkipBtn')?.click();
            return;
          }
        }
        const nextCard = document.getElementById('b110NextEpisodeEndCard');
        if (nextCard && !nextCard.classList.contains('hidden') && nextCard.style.display !== 'none') {
          if (!currentFocusedEl || !document.getElementById('playerOverlay').contains(currentFocusedEl)) {
            e.preventDefault();
            document.getElementById('b110PlayNextEpNowBtn')?.click();
            return;
          }
        }
      }
    }

    if (isTypingInput) {
      if (e.key === 'Escape') {
        document.activeElement.blur();
      }
      return;
    }

    if (e.key === 'ArrowLeft') {
      if (playerOpen && (!currentFocusedEl || currentFocusedEl.id === 'cinemaVideo')) return; // let player seek handle it
      e.preventDefault();
      moveSpatialFocus('left');
    } else if (e.key === 'ArrowRight') {
      if (playerOpen && (!currentFocusedEl || currentFocusedEl.id === 'cinemaVideo')) return;
      e.preventDefault();
      moveSpatialFocus('right');
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      moveSpatialFocus('up');
    } else if (e.key === 'ArrowDown') {
      e.preventDefault();
      moveSpatialFocus('down');
    } else if (e.key === 'Enter') {
      if (currentFocusedEl && currentFocusedEl.tagName !== 'SELECT') {
        e.preventDefault();
        currentFocusedEl.click();
      }
    } else if (e.key === 'Escape' || e.key === 'GoBack' || e.key === 'BrowserBack') {
      if (window.handleGoogleTvBack()) {
        e.preventDefault();
      }
    }
  });

  
  // Amazon Fire TV Remote Dedicated Hardware Callbacks (Invoked from MainActivity.dispatchKeyEvent!)
  window.onFireTvMenuKey = function() {
    const playerOpen = !document.getElementById('playerOverlay')?.classList.contains('hidden');
    if (playerOpen) {
      // Pressing the 3-line Menu button on a Firestick remote during playback wakes HUD & opens Subtitles/Audio!
      document.getElementById('playerOverlay')?.classList.remove('b112-hud-idle');
      const ccMenu = document.getElementById('playerCcMenu');
      if (ccMenu) {
        ccMenu.classList.toggle('hidden');
        const firstOpt = ccMenu.querySelector('button');
        if (firstOpt && !ccMenu.classList.contains('hidden')) setTvFocus(firstOpt);
      }
      return;
    }
    // Outside player: pressing Fire TV Menu button toggles focus to Left Sidebar or opens Settings!
    const activeNav = document.querySelector('aside.sidebar .nav-item.active') || document.getElementById('nav-settings');
    if (activeNav) setTvFocus(activeNav);
  };

  window.onTvMediaKey = function(action) {
    const playerOpen = !document.getElementById('playerOverlay')?.classList.contains('hidden');
    const video = document.getElementById('cinemaVideo');
    if (action === 'playpause') {
      if (playerOpen && video) {
        if (video.paused) video.play().catch(() => {});
        else video.pause();
      } else if (currentFocusedEl) {
        currentFocusedEl.click();
      }
    } else if (action === 'ff' && playerOpen && video) {
      video.currentTime += 15;
      window.renderCurrentSubtitleCue?.();
    } else if (action === 'rew' && playerOpen && video) {
      video.currentTime = Math.max(0, video.currentTime - 15);
      window.renderCurrentSubtitleCue?.();
    }
  };

  window.addEventListener('resize', applyGoogleTvViewportZoom);

  window.addEventListener('DOMContentLoaded', () => {
    const st = document.createElement('style');
    st.textContent = TV_STYLE;
    document.head.appendChild(st);

    applyGoogleTvViewportZoom();

    // Set initial D-Pad focus onto active sidebar item or onboarding input
    setTimeout(() => {
      const onboard = document.getElementById('b109OnboardingModal');
      if (onboard && !onboard.classList.contains('hidden')) {
        setTvFocus(document.getElementById('b109ProfileNameInput'));
      } else {
        setTvFocus(document.querySelector('aside.sidebar .nav-item.active') || document.getElementById('nav-home'));
      }
    }, 450);
  });
})();
