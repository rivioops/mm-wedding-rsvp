(function () {
  'use strict';

  const splashOverlay = document.getElementById('splashOverlay');
  const openInvitationBtn = document.getElementById('openInvitationBtn');
  const openEnvelopeTextBtn = document.getElementById('openEnvelopeTextBtn');
  const reopenCoverBtn = document.getElementById('reopenCoverBtn');
  const floatingNav = document.getElementById('floatingNav');
  const bgMusic = document.getElementById('bgMusic');
  const musicToggleBtn = document.getElementById('musicToggleBtn');
  const musicToggleLabel = document.getElementById('musicToggleLabel');
  const reduceSplashMotion = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  let splashTimers = [];
  let isEnvelopeAnimating = false;

  // =========================================================================
  // Background Music Autoplay & Mute / Unmute Controller
  // =========================================================================
  const MUSIC_TARGET_VOLUME = 0.42;
  let userMutedMusic = false;
  let resumeMusicOnReturn = false;
  let musicFadeRaf = null;
  let musicUnlockBound = false;

  const isMobileOrInAppBrowser = (function () {
    const ua = navigator.userAgent || '';
    const isInApp = /FBAN|FBAV|Messenger|Instagram|Line\/|MicroMessenger|Viber|WhatsApp/i.test(ua);
    const isMobileUa = /Android|iPhone|iPad|iPod|Mobile|Tablet/i.test(ua);
    const isCoarsePointer = Boolean(window.matchMedia && window.matchMedia('(pointer: coarse)').matches);
    const isIpadDesktopMode = navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1;
    return isInApp || isMobileUa || isCoarsePointer || isIpadDesktopMode;
  })();

  function isPageHidden() {
    return Boolean(document.hidden || document.webkitHidden || document.visibilityState === 'hidden');
  }

  function cancelMusicFade() {
    if (musicFadeRaf !== null) {
      cancelAnimationFrame(musicFadeRaf);
      musicFadeRaf = null;
    }
  }

  function fadeMusicTo(targetVolume, durationMs) {
    if (!bgMusic) return;
    cancelMusicFade();
    const startVolume = bgMusic.volume;
    const startTime = performance.now ? performance.now() : Date.now();
    if (durationMs <= 0) {
      bgMusic.volume = targetVolume;
      return;
    }
    function step(now) {
      if (isPageHidden()) {
        musicFadeRaf = null;
        return;
      }
      const t = Math.min(1, ((now || Date.now()) - startTime) / durationMs);
      bgMusic.volume = Math.max(0, Math.min(1, startVolume + (targetVolume - startVolume) * t));
      if (t < 1 && !bgMusic.paused && !bgMusic.muted) {
        musicFadeRaf = requestAnimationFrame(step);
      } else {
        musicFadeRaf = null;
      }
    }
    musicFadeRaf = requestAnimationFrame(step);
  }

  function syncMusicButtonUI() {
    if (!musicToggleBtn || !bgMusic) return;
    const isPlaying = !bgMusic.paused && !bgMusic.muted;
    musicToggleBtn.classList.toggle('is-playing', isPlaying);
    musicToggleBtn.classList.toggle('is-muted', !isPlaying);
    musicToggleBtn.setAttribute('aria-pressed', isPlaying ? 'true' : 'false');
    musicToggleBtn.setAttribute('aria-label', isPlaying ? 'Mute background music' : 'Unmute background music');
    if (musicToggleLabel) {
      musicToggleLabel.textContent = isPlaying ? 'Sound' : 'Muted';
    }
  }

  function removeMusicUnlockListeners() {
    if (!musicUnlockBound) return;
    musicUnlockBound = false;
    document.removeEventListener('pointerdown', handleFirstGestureMusicUnlock, true);
    document.removeEventListener('touchstart', handleFirstGestureMusicUnlock, true);
    document.removeEventListener('keydown', handleFirstGestureMusicUnlock, true);
    document.removeEventListener('click', handleFirstGestureMusicUnlock, true);
  }

  function suspendBackgroundMusic(isHardExit) {
    if (!bgMusic) return;
    cancelMusicFade();
    const currentlyPlaying = !bgMusic.paused && !bgMusic.muted;
    if (isHardExit) {
      resumeMusicOnReturn = false;
    } else if (currentlyPlaying && !userMutedMusic) {
      resumeMusicOnReturn = true;
    }
    bgMusic.muted = true;
    bgMusic.pause();
    if (isHardExit) {
      try {
        bgMusic.currentTime = 0;
      } catch (_) {
        // Ignore seek errors if audio metadata is not loaded yet
      }
    }
    if ('mediaSession' in navigator) {
      try {
        navigator.mediaSession.playbackState = 'none';
      } catch (_) {
        // Ignore unsupported mediaSession state changes
      }
    }
    syncMusicButtonUI();
  }

  function startBackgroundMusic(withFade) {
    if (!bgMusic || userMutedMusic || isPageHidden()) return;
    bgMusic.muted = false;
    if (withFade) {
      bgMusic.volume = 0.02;
    } else {
      bgMusic.volume = MUSIC_TARGET_VOLUME;
    }

    const playPromise = bgMusic.play();
    if (playPromise && typeof playPromise.then === 'function') {
      playPromise.then(function () {
        if (isPageHidden() || userMutedMusic) {
          suspendBackgroundMusic(false);
          return;
        }
        removeMusicUnlockListeners();
        if (withFade) {
          fadeMusicTo(MUSIC_TARGET_VOLUME, 750);
        }
        syncMusicButtonUI();
      }).catch(function () {
        // Browser blocked unmuted autoplay prior to user interaction; unlock on first gesture
        bindMusicUnlockListeners();
        syncMusicButtonUI();
      });
    } else {
      removeMusicUnlockListeners();
      if (withFade) {
        fadeMusicTo(MUSIC_TARGET_VOLUME, 750);
      }
      syncMusicButtonUI();
    }
  }

  function resumeBackgroundMusicIfAllowed() {
    if (!bgMusic || userMutedMusic || !resumeMusicOnReturn || isPageHidden()) return;
    resumeMusicOnReturn = false;
    startBackgroundMusic(true);
  }

  function handleFirstGestureMusicUnlock(e) {
    if (userMutedMusic) {
      removeMusicUnlockListeners();
      return;
    }
    if (musicToggleBtn && (e.target === musicToggleBtn || musicToggleBtn.contains(e.target))) {
      return;
    }
    startBackgroundMusic(true);
  }

  function bindMusicUnlockListeners() {
    if (musicUnlockBound || userMutedMusic) return;
    musicUnlockBound = true;
    document.addEventListener('pointerdown', handleFirstGestureMusicUnlock, { capture: true, passive: true });
    document.addEventListener('touchstart', handleFirstGestureMusicUnlock, { capture: true, passive: true });
    document.addEventListener('keydown', handleFirstGestureMusicUnlock, { capture: true });
    document.addEventListener('click', handleFirstGestureMusicUnlock, { capture: true });
  }

  if (bgMusic) {
    bgMusic.addEventListener('play', function () {
      if (isPageHidden() || userMutedMusic) {
        suspendBackgroundMusic(false);
        return;
      }
      syncMusicButtonUI();
    });
    bgMusic.addEventListener('pause', syncMusicButtonUI);
    bgMusic.addEventListener('volumechange', syncMusicButtonUI);

    // Stop music immediately when leaving, minimizing, switching apps, or closing in-app browsers
    function handleVisibilityChange() {
      if (isPageHidden()) {
        suspendBackgroundMusic(false);
      } else {
        resumeBackgroundMusicIfAllowed();
      }
    }

    document.addEventListener('visibilitychange', handleVisibilityChange);
    document.addEventListener('webkitvisibilitychange', handleVisibilityChange);
    document.addEventListener('freeze', function () {
      suspendBackgroundMusic(true);
    });
    window.addEventListener('pagehide', function (e) {
      suspendBackgroundMusic(!e || !e.persisted);
    });
    window.addEventListener('beforeunload', function () {
      suspendBackgroundMusic(true);
    });
    window.addEventListener('unload', function () {
      suspendBackgroundMusic(true);
    });
    window.addEventListener('pageshow', function (e) {
      if (e && e.persisted) {
        resumeBackgroundMusicIfAllowed();
      }
    });

    // Catch mobile / iPad / Messenger & Facebook WebView close/minimize where visibilitychange may lag
    if (isMobileOrInAppBrowser) {
      window.addEventListener('blur', function () {
        suspendBackgroundMusic(false);
      });
      window.addEventListener('focus', function () {
        resumeBackgroundMusicIfAllowed();
      });
    }

    // Attempt automatic playback right as the site opens
    startBackgroundMusic(false);
  }

  if (musicToggleBtn && bgMusic) {
    musicToggleBtn.addEventListener('click', function (e) {
      e.stopPropagation();
      const isPlaying = !bgMusic.paused && !bgMusic.muted;
      if (isPlaying) {
        userMutedMusic = true;
        resumeMusicOnReturn = false;
        removeMusicUnlockListeners();
        cancelMusicFade();
        bgMusic.muted = true;
        bgMusic.pause();
        syncMusicButtonUI();
      } else {
        userMutedMusic = false;
        startBackgroundMusic(true);
      }
    });
  }

  // =========================================================================
  // Floating Navigation Auto-Hide (Idle Hide + Fast-Scroll Reveal)
  // =========================================================================
  const NAV_IDLE_HIDE_MS = 2000;
  const NAV_INITIAL_SHOW_MS = 2400;
  const FAST_SCROLL_WINDOW_MS = 200;
  const FAST_SCROLL_MIN_DISTANCE = 260;
  const FAST_SCROLL_MIN_VELOCITY = 1350; // px/s
  const FAST_SCROLL_JUMP_PX = 300;

  let navIdleTimer = null;
  let isNavHovered = false;
  let isNavFocused = false;
  let scrollSamples = [];
  let lastScrollY = Math.max(0, window.scrollY || window.pageYOffset || 0);

  function isInvitationOpened() {
    return !splashOverlay || splashOverlay.classList.contains('opened');
  }

  function clearNavIdleTimer() {
    if (navIdleTimer !== null) {
      clearTimeout(navIdleTimer);
      navIdleTimer = null;
    }
  }

  function hideFloatingNav() {
    clearNavIdleTimer();
    if (floatingNav) {
      floatingNav.classList.add('hidden');
    }
  }

  function scheduleFloatingNavHide(delayMs) {
    clearNavIdleTimer();
    if (!floatingNav || isNavHovered || isNavFocused) return;
    navIdleTimer = setTimeout(function () {
      if (!isNavHovered && !isNavFocused) {
        hideFloatingNav();
      }
    }, typeof delayMs === 'number' ? delayMs : NAV_IDLE_HIDE_MS);
  }

  function showFloatingNav(idleDelayMs) {
    if (!floatingNav || !isInvitationOpened()) return;
    floatingNav.classList.remove('hidden');
    scheduleFloatingNavHide(idleDelayMs);
  }

  if (floatingNav) {
    floatingNav.addEventListener('pointerenter', function () {
      isNavHovered = true;
      clearNavIdleTimer();
    });
    floatingNav.addEventListener('pointerleave', function () {
      isNavHovered = false;
      if (!floatingNav.classList.contains('hidden')) {
        scheduleFloatingNavHide(1600);
      }
    });
    floatingNav.addEventListener('focusin', function () {
      isNavFocused = true;
      showFloatingNav(NAV_IDLE_HIDE_MS);
      clearNavIdleTimer();
    });
    floatingNav.addEventListener('focusout', function (e) {
      isNavFocused = Boolean(e.relatedTarget && floatingNav.contains(e.relatedTarget));
      if (!isNavFocused && !floatingNav.classList.contains('hidden')) {
        scheduleFloatingNavHide(1600);
      }
    });
  }

  window.addEventListener('scroll', function () {
    const now = performance.now ? performance.now() : Date.now();
    const currentY = Math.max(0, window.scrollY || window.pageYOffset || 0);
    const stepDelta = Math.abs(currentY - lastScrollY);
    lastScrollY = currentY;

    if (!floatingNav || !isInvitationOpened() || document.body.classList.contains('modal-open')) {
      scrollSamples = [];
      return;
    }

    scrollSamples.push({ t: now, y: currentY });
    const cutoff = now - FAST_SCROLL_WINDOW_MS;
    while (scrollSamples.length > 1 && scrollSamples[0].t < cutoff) {
      scrollSamples.shift();
    }

    const isVisible = !floatingNav.classList.contains('hidden');
    if (isVisible) {
      scheduleFloatingNavHide(NAV_IDLE_HIDE_MS);
      return;
    }

    const oldest = scrollSamples[0];
    const windowDelta = Math.abs(currentY - oldest.y);
    const elapsed = Math.max(16, now - oldest.t);
    const velocity = (windowDelta / elapsed) * 1000;

    if (
      stepDelta >= FAST_SCROLL_JUMP_PX ||
      (windowDelta >= FAST_SCROLL_MIN_DISTANCE && velocity >= FAST_SCROLL_MIN_VELOCITY)
    ) {
      showFloatingNav(NAV_IDLE_HIDE_MS);
    }
  }, { passive: true });

  function clearSplashTimers() {
    splashTimers.forEach(function (id) { clearTimeout(id); });
    splashTimers = [];
    isEnvelopeAnimating = false;
  }

  function finishOpenInvitation() {
    if (splashOverlay) {
      splashOverlay.classList.add('opened');
    }
    scrollSamples = [];
    lastScrollY = Math.max(0, window.scrollY || window.pageYOffset || 0);
    showFloatingNav(NAV_INITIAL_SHOW_MS);
    document.body.style.overflow = '';
    isEnvelopeAnimating = false;
  }

  function openInvitation(instant) {
    if (!splashOverlay) return;
    if (!userMutedMusic && bgMusic && bgMusic.paused) {
      startBackgroundMusic(true);
    }
    if (instant || reduceSplashMotion) {
      clearSplashTimers();
      finishOpenInvitation();
      return;
    }
    if (isEnvelopeAnimating || splashOverlay.classList.contains('opened')) return;
    isEnvelopeAnimating = true;

    // Step 1: Flip the 3D lace envelope flap open
    splashOverlay.classList.add('is-opening');

    // Step 2: Once flap crosses 90deg, hand off z-index behind the rising letter
    splashTimers.push(setTimeout(function () {
      splashOverlay.classList.add('flap-behind');
    }, 275));

    // Step 3: Glide the invitation card gracefully up out of the envelope pocket
    splashTimers.push(setTimeout(function () {
      splashOverlay.classList.add('letter-rising');
    }, 360));

    // Step 4: Dissolve seamlessly into the main wedding invitation page
    splashTimers.push(setTimeout(function () {
      finishOpenInvitation();
    }, 1220));
  }

  function showCover() {
    clearSplashTimers();
    if (splashOverlay) {
      splashOverlay.classList.remove('opened', 'is-opening', 'flap-behind', 'letter-rising');
    }
    hideFloatingNav();
    scrollSamples = [];
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  if (openInvitationBtn) {
    openInvitationBtn.addEventListener('click', function () { openInvitation(false); });
  }

  if (openEnvelopeTextBtn) {
    openEnvelopeTextBtn.addEventListener('click', function () { openInvitation(false); });
  }

  if (splashOverlay) {
    splashOverlay.addEventListener('click', function (e) {
      if (e.target === splashOverlay) {
        openInvitation(false);
      }
    });
  }

  if (reopenCoverBtn) {
    reopenCoverBtn.addEventListener('click', showCover);
  }

  // Auto-open immediately if URL has a section hash
  if (window.location.hash && window.location.hash !== '#cover') {
    openInvitation(true);
  }

  // =========================================================================
  // Countdown to 22 May 2027, 2:00 P.M. Singapore Time (UTC+8)
  // =========================================================================
  const weddingTarget = new Date('2027-05-22T14:00:00+08:00').getTime();
  const elDays = document.getElementById('cdDays');
  const elHours = document.getElementById('cdHours');
  const elMinutes = document.getElementById('cdMinutes');
  const elSeconds = document.getElementById('cdSeconds');

  function updateCountdown() {
    const now = Date.now();
    const diff = Math.max(0, weddingTarget - now);

    const days = Math.floor(diff / (1000 * 60 * 60 * 24));
    const hours = Math.floor((diff / (1000 * 60 * 60)) % 24);
    const minutes = Math.floor((diff / (1000 * 60)) % 60);
    const seconds = Math.floor((diff / 1000) % 60);

    if (elDays) elDays.textContent = String(days).padStart(2, '0');
    if (elHours) elHours.textContent = String(hours).padStart(2, '0');
    if (elMinutes) elMinutes.textContent = String(minutes).padStart(2, '0');
    if (elSeconds) elSeconds.textContent = String(seconds).padStart(2, '0');
  }

  updateCountdown();
  setInterval(updateCountdown, 1000);

  // =========================================================================
  // Unified "Dress to Celebrate" & Interactive Boutique Clothes Racks
  // (Hover sway & drag/swipe enabled; no click popup on garments)
  // =========================================================================
  const RAIL_TIERS = [
    {
      id: 'ninang',
      prime: true,
      badge: '01 · Principal Sponsors',
      name: 'Ninang',
      subtitle: 'Chic & Elegant · Modern Semi-Formal',
      description: 'Chic &amp; elegant modern semi-formal attire — elegant gowns, cocktail dresses, or sophisticated evening attire in <strong>Dusty Pink, Mauve Pink, Burgundy, Crimson, or Deep Wine</strong>.',
      palette: [
        { name: 'Dusty Pink', hex: '#D8A1A6' },
        { name: 'Mauve Pink', hex: '#B97A8B' },
        { name: 'Burgundy', hex: '#6B1D2F' },
        { name: 'Crimson', hex: '#8B1E2F' },
        { name: 'Deep Wine', hex: '#4B101E' }
      ],
      slotClass: 'slot-gown',
      items: [
        {
          role: 'Ninang',
          color: 'Dusty Pink',
          hex: '#D8A1A6',
          cut: 'Short-Sleeve Gown',
          img: 'assets/attire/ninang-dusty-pink-short-sleeve.png'
        },
        {
          role: 'Ninang',
          color: 'Mauve Pink',
          hex: '#B97A8B',
          cut: 'Long-Sleeve Wrap',
          img: 'assets/attire/ninang-mauve-wrap.png'
        },
        {
          role: 'Ninang',
          color: 'Burgundy',
          hex: '#6B1D2F',
          cut: 'Long-Sleeve Wrap',
          img: 'assets/attire/ladies-burgundy-long-sleeve.png'
        },
        {
          role: 'Ninang',
          color: 'Burgundy & Rose',
          hex: '#6B1D2F',
          cut: 'Blazer + Satin Gown',
          img: 'assets/attire/ninang-rose-blazer-set.png'
        },
        {
          role: 'Ninang',
          color: 'Crimson',
          hex: '#8B1E2F',
          cut: 'Bolero + Velvet Gown',
          img: 'assets/attire/ninang-crimson-bolero-set.png'
        },
        {
          role: 'Ninang',
          color: 'Dusty Pink',
          hex: '#C98A94',
          cut: 'Cashmere Pashmina',
          slotClass: 'slot-shawl',
          img: 'assets/attire/ladies-rose-pashmina.png'
        },
        {
          role: 'Ninang',
          color: 'Burgundy',
          hex: '#6B1D2F',
          cut: 'Satin Evening Bolero',
          slotClass: 'slot-bolero',
          img: 'assets/attire/ninang-burgundy-bolero.png'
        }
      ]
    },
    {
      id: 'ninong',
      prime: false,
      badge: '02 · Principal Sponsors',
      name: 'Ninong',
      subtitle: 'Chic & Elegant · Modern Semi-Formal',
      description: 'Modern suits, tailored blazers, formal dress shirts, and smart trousers in <strong>black or other dark colours</strong> (navy blue, charcoal, or deep neutrals).',
      palette: [
        { name: 'Black', hex: '#181818' },
        { name: 'Navy Blue', hex: '#1F2A44' },
        { name: 'Charcoal', hex: '#3B3E42' },
        { name: 'Deep Neutral', hex: '#4B3D33' }
      ],
      slotClass: 'slot-suit',
      items: [
        {
          role: 'Ninong',
          color: 'Classic Black',
          hex: '#181818',
          cut: 'Peak-Lapel Suit',
          img: 'assets/attire/ninong-black.png'
        },
        {
          role: 'Ninong',
          color: 'Navy Blue',
          hex: '#1F2A44',
          cut: 'Linen Dress Shirt',
          img: 'assets/attire/ninong-navy-shirt.png'
        },
        {
          role: 'Ninong',
          color: 'Navy Blue',
          hex: '#1F2A44',
          cut: 'Midnight Suit',
          img: 'assets/attire/ninong-navy.png'
        },
        {
          role: 'Ninong',
          color: 'Charcoal',
          hex: '#3B3E42',
          cut: 'Tailored Dress Shirt',
          img: 'assets/attire/ninong-charcoal-shirt.png'
        },
        {
          role: 'Ninong',
          color: 'Charcoal',
          hex: '#3B3E42',
          cut: 'Structured Suit',
          img: 'assets/attire/ninong-charcoal.png'
        },
        {
          role: 'Ninong',
          color: 'Deep Neutral',
          hex: '#4B3D33',
          cut: 'Linen Dress Shirt',
          img: 'assets/attire/ninong-espresso-linen-shirt.png'
        },
        {
          role: 'Ninong',
          color: 'Deep Neutral',
          hex: '#4B3D33',
          cut: 'Espresso Tailoring',
          img: 'assets/attire/ninong-deep-neutral.png'
        }
      ]
    },
    {
      id: 'ladies',
      prime: false,
      badge: '03 · Guests',
      name: 'Ladies',
      subtitle: 'Chic & Elegant · Modern Semi-Formal',
      description: 'Elegant cocktail dresses, chic midi dresses, or sophisticated evening attire in <strong>Dusty Rose, Mauve Pink, Burgundy, Crimson, Deep Wine, Eucalypt, Sage Green, or Champagne</strong>.',
      palette: [
        { name: 'Dusty Rose', hex: '#C98A94' },
        { name: 'Mauve Pink', hex: '#B37282' },
        { name: 'Burgundy', hex: '#681827' },
        { name: 'Crimson', hex: '#8C1D2E' },
        { name: 'Deep Wine', hex: '#4B101E' },
        { name: 'Eucalypt', hex: '#5F7153' },
        { name: 'Sage Green', hex: '#9CAF88' },
        { name: 'Champagne', hex: '#E8D8C0' }
      ],
      slotClass: 'slot-midi',
      items: [
        {
          role: 'Ladies',
          color: 'Dusty Rose',
          hex: '#C98A94',
          cut: 'Cashmere Pashmina',
          slotClass: 'slot-shawl',
          img: 'assets/attire/ladies-rose-pashmina.png'
        },
        {
          role: 'Ladies',
          color: 'Dusty Rose',
          hex: '#C98A94',
          cut: 'Cowl Satin Midi',
          img: 'assets/attire/ladies-dusty-rose.png'
        },
        {
          role: 'Ladies',
          color: 'Mauve Pink',
          hex: '#B37282',
          cut: 'Short-Sleeve Wrap Midi',
          img: 'assets/attire/ladies-mauve-short-sleeve.png'
        },
        {
          role: 'Ladies',
          color: 'Burgundy',
          hex: '#681827',
          cut: 'Short-Sleeve Gown',
          slotClass: 'slot-gown',
          img: 'assets/attire/ninang-burgundy-sleeve.png'
        },
        {
          role: 'Ladies',
          color: 'Crimson',
          hex: '#8C1D2E',
          cut: 'Bias V-Neck Midi',
          img: 'assets/attire/ladies-crimson.png'
        },
        {
          role: 'Ladies',
          color: 'Eucalypt',
          hex: '#5F7153',
          cut: 'Structured Midi',
          img: 'assets/attire/ladies-eucalypt.png'
        },
        {
          role: 'Ladies',
          color: 'Sage Green',
          hex: '#9CAF88',
          cut: 'Short-Sleeve Dress',
          slotClass: 'slot-gown',
          img: 'assets/attire/ladies-sage-sleeve.png'
        },
        {
          role: 'Ladies',
          color: 'Sage Green',
          hex: '#9CAF88',
          cut: 'Cropped Bolero',
          slotClass: 'slot-bolero',
          img: 'assets/attire/ladies-sage-bolero.png'
        },
        {
          role: 'Ladies',
          color: 'Champagne',
          hex: '#E8D8C0',
          cut: 'Corset Flutter Midi',
          img: 'assets/attire/ladies-champagne-corset-midi.png'
        },
        {
          role: 'Ladies',
          color: 'Champagne & Espresso',
          hex: '#E8D8C0',
          cut: 'Blazer + Slip Dress',
          slotClass: 'slot-gown',
          img: 'assets/attire/ladies-champagne-blazer-set.png'
        }
      ]
    },
    {
      id: 'gentlemen',
      prime: false,
      badge: '04 · Guests',
      name: 'Gentlemen',
      subtitle: 'Chic & Elegant · Modern Semi-Formal',
      description: 'Modern suits, tailored blazers, dress shirts, and smart trousers in <strong>black, charcoal, navy, sage green, or warm neutrals</strong>.',
      palette: [
        { name: 'Jet Black', hex: '#1E1E1E' },
        { name: 'Slate Charcoal', hex: '#4A4F57' },
        { name: 'Modern Navy', hex: '#233554' },
        { name: 'Sage Green', hex: '#9CAF88' },
        { name: 'Warm Neutral', hex: '#C6B39A' }
      ],
      slotClass: 'slot-suit',
      items: [
        {
          role: 'Gentlemen',
          color: 'Jet Black',
          hex: '#1E1E1E',
          cut: 'Linen Dress Shirt',
          img: 'assets/attire/gents-black-linen-shirt.png'
        },
        {
          role: 'Gentlemen',
          color: 'Slate Charcoal',
          hex: '#4A4F57',
          cut: 'Relaxed Linen Blazer',
          img: 'assets/attire/gents-charcoal-relaxed.png'
        },
        {
          role: 'Gentlemen',
          color: 'Modern Navy',
          hex: '#233554',
          cut: 'Linen-Knit Polo',
          img: 'assets/attire/gents-navy-polo.png'
        },
        {
          role: 'Gentlemen',
          color: 'Modern Navy',
          hex: '#233554',
          cut: 'Linen-Knit Blazer',
          img: 'assets/attire/gents-navy-relaxed.png'
        },
        {
          role: 'Gentlemen',
          color: 'Sage Green',
          hex: '#9CAF88',
          cut: 'Short-Sleeve Polo',
          img: 'assets/attire/gents-sage-polo.png'
        },
        {
          role: 'Gentlemen',
          color: 'Sage Green',
          hex: '#9CAF88',
          cut: 'Linen Dress Shirt',
          img: 'assets/attire/gents-sage-shirt.png'
        },
        {
          role: 'Gentlemen',
          color: 'Warm Neutral',
          hex: '#9E8E7E',
          cut: 'Short-Sleeve Linen',
          img: 'assets/attire/gents-taupe-short-sleeve.png'
        },
        {
          role: 'Gentlemen',
          color: 'Warm Neutral',
          hex: '#9E8E7E',
          cut: 'Wool-Linen Blazer',
          img: 'assets/attire/gents-taupe.png'
        }
      ]
    }
  ];

  const railTiersWrap = document.getElementById('railTiersWrap');
  const railCarouselShell = document.getElementById('railCarouselShell');
  const railCarouselWindow = document.getElementById('railCarouselWindow');
  const railDeckPrev = document.getElementById('railDeckPrev');
  const railDeckNext = document.getElementById('railDeckNext');
  const railDeckStatus = document.getElementById('railDeckStatus');
  const railDeckDots = document.querySelectorAll('[data-deck-index]');
  const railFilterPills = document.querySelectorAll('[data-rail-filter]');
  const prefersReducedMotion = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  let activeRailFilter = 'all';
  let currentDeckIndex = 0;
  const physicsNodes = [];
  const railLayoutUpdaters = [];

  // Build the 4 Unified Boutique Rail Tiers
  if (railTiersWrap) {
    RAIL_TIERS.forEach(function (tier, tierIdx) {
      const tierEl = document.createElement('div');
      tierEl.className = 'rail-tier' + (tier.prime ? ' rail-tier-prime' : '');
      tierEl.dataset.railTier = tier.id;

      // Labelled colour swatch pills embedded in each rack header
      const swatchesHtml = tier.palette
        .map(function (sw) {
          return (
            '<span class="rail-swatch-chip">' +
              '<span class="rail-mini-swatch" style="background:' + sw.hex + ';"></span>' +
              '<span class="rail-swatch-label">' + sw.name + '</span>' +
            '</span>'
          );
        })
        .join('');

      tierEl.innerHTML =
        '<div class="rail-tier-top">' +
          '<div class="rail-tier-top-head">' +
            '<div class="rail-tier-heading-group">' +
              '<span class="rail-tier-badge">' + tier.badge + '</span>' +
              '<h4 class="rail-tier-name">' + tier.name + '</h4>' +
            '</div>' +
            '<p class="rail-tier-sub">' + tier.subtitle + '</p>' +
          '</div>' +
          '<p class="rail-tier-desc">' + tier.description + '</p>' +
          '<div class="rail-tier-swatches" aria-label="' + tier.name + ' colour palette">' + swatchesHtml + '</div>' +
        '</div>' +
        '<div class="rail-stage-wrap">' +
          '<div class="rail-scroll-viewport" tabindex="0" aria-label="' + tier.name + ' scrollable attire rail">' +
            '<div class="rail-track">' +
              '<svg class="rail-wire-svg" preserveAspectRatio="none" aria-hidden="true">' +
                '<defs>' +
                  '<linearGradient id="cordGrad-' + tier.id + '" x1="0%" y1="0%" x2="100%" y2="0%">' +
                    '<stop offset="0%" stop-color="#b59457" stop-opacity="0.72" />' +
                    '<stop offset="25%" stop-color="#d7be83" stop-opacity="0.95" />' +
                    '<stop offset="50%" stop-color="#b8944f" stop-opacity="1" />' +
                    '<stop offset="75%" stop-color="#d7be83" stop-opacity="0.95" />' +
                    '<stop offset="100%" stop-color="#b59457" stop-opacity="0.72" />' +
                  '</linearGradient>' +
                '</defs>' +
                '<path class="rail-wire-shadow" fill="none" stroke="rgba(61, 12, 20, 0.14)" stroke-width="3.5" stroke-linecap="round" />' +
                '<path class="rail-wire-path" fill="none" stroke="url(#cordGrad-' + tier.id + ')" stroke-width="2.4" stroke-linecap="round" />' +
              '</svg>' +
            '</div>' +
          '</div>' +
        '</div>' +
        '<div class="rail-tier-bottom">' +
          '<span class="rail-hint-text"><span class="rail-hint-line"></span>Hover a piece &middot; drag or swipe to browse</span>' +
          '<div class="rail-progress-track" aria-hidden="true"><div class="rail-progress-thumb"></div></div>' +
          '<div class="rail-arrow-group">' +
            '<button type="button" class="rail-arrow-btn rail-prev" aria-label="Scroll ' + tier.name + ' rail left">&larr;</button>' +
            '<button type="button" class="rail-arrow-btn rail-next" aria-label="Scroll ' + tier.name + ' rail right">&rarr;</button>' +
          '</div>' +
        '</div>';

      const viewport = tierEl.querySelector('.rail-scroll-viewport');
      const track = tierEl.querySelector('.rail-track');
      const wireSvg = tierEl.querySelector('.rail-wire-svg');
      const wirePath = tierEl.querySelector('.rail-wire-path');
      const wireShadow = tierEl.querySelector('.rail-wire-shadow');
      const progressThumb = tierEl.querySelector('.rail-progress-thumb');
      const prevBtn = tierEl.querySelector('.rail-prev');
      const nextBtn = tierEl.querySelector('.rail-next');

      const tierNodes = [];
      const slots = [];

      tier.items.forEach(function (item, itemIdx) {
        const slot = document.createElement('div');
        slot.className = 'rail-garment-slot ' + (item.slotClass || tier.slotClass);

        slot.innerHTML =
          '<div class="rail-garment-piece">' +
            '<div class="rail-garment-visual">' +
              '<img src="' + item.img + '" alt="' + item.role + ' — ' + item.color + ' ' + item.cut + '" class="rail-garment-img" loading="lazy" draggable="false" />' +
              '<span class="garment-tag">' +
                '<span class="garment-tag-role"><span class="garment-tag-dot" style="background:' + item.hex + ';"></span>' + item.role + '</span>' +
                '<span class="garment-tag-color">' + item.color + '</span>' +
              '</span>' +
            '</div>' +
          '</div>' +
          '<div class="garment-shadow" aria-hidden="true"></div>' +
          '<span class="garment-floor-label">' + item.cut + '</span>';

        const pieceEl = slot.querySelector('.rail-garment-piece');
        const node = {
          el: pieceEl,
          angle: 0,
          vel: 0,
          phase: (tierIdx * 1.7) + (itemIdx * 0.95),
          amp: 0.45 + ((itemIdx % 3) * 0.14)
        };
        tierNodes.push(node);
        physicsNodes.push(node);

        // Responsive brush-past sway on hover (no click action)
        let lastPointerX = null;
        pieceEl.addEventListener('pointerenter', function (e) {
          lastPointerX = e.clientX;
          node.vel += (e.movementX >= 0 ? 1.15 : -1.15);
        });
        pieceEl.addEventListener('pointermove', function (e) {
          if (lastPointerX !== null) {
            const dx = e.clientX - lastPointerX;
            node.vel += Math.max(-0.75, Math.min(0.75, dx * 0.055));
          }
          lastPointerX = e.clientX;
        });
        pieceEl.addEventListener('pointerleave', function () {
          lastPointerX = null;
        });

        track.appendChild(slot);
        slots.push(slot);
      });

      // Exact Catenary Curve Geometry + Device-Responsive Garments-Per-View Sizing
      function updateWireAndHooks() {
        const vpW = viewport.clientWidth;
        if (vpW >= 520) {
          // Desktop: 5 across | iPad Landscape / Large Tablet: 4 across | iPad Portrait / Tablet: 3 across
          const visibleCount = vpW >= 1000 ? 5 : (vpW >= 800 ? 4 : 3);
          const trackPad = vpW >= 640 ? 56 : 40;
          const gap = vpW >= 640 ? 18 : 14;
          const slotW = Math.max(152, Math.min(240, Math.floor((vpW - trackPad - gap * (visibleCount - 1)) / visibleCount)));
          slots.forEach(function (slot) {
            slot.style.width = slotW + 'px';
          });
        } else {
          slots.forEach(function (slot) {
            slot.style.width = '';
          });
        }

        const trackW = Math.max(track.scrollWidth, vpW);
        if (trackW <= 0) return;

        const yEdge = 16;
        const yCtrl = 74; // produces midpoint dip at y = (16 + 2*74 + 16)/4 = 45px
        wireSvg.setAttribute('viewBox', '0 0 ' + trackW + ' 92');
        wireSvg.style.width = trackW + 'px';

        const dMain = 'M 0,' + yEdge + ' Q ' + (trackW / 2) + ',' + yCtrl + ' ' + trackW + ',' + yEdge;
        const dShad = 'M 0,' + (yEdge + 4) + ' Q ' + (trackW / 2) + ',' + (yCtrl + 5) + ' ' + trackW + ',' + (yEdge + 4);
        wirePath.setAttribute('d', dMain);
        wireShadow.setAttribute('d', dShad);

        slots.forEach(function (slot) {
          const centerX = slot.offsetLeft + slot.offsetWidth / 2;
          const t = Math.max(0, Math.min(1, centerX / trackW));
          const oneMinusT = 1 - t;
          const cordY = (oneMinusT * oneMinusT * yEdge) + (2 * oneMinusT * t * yCtrl) + (t * t * yEdge);
          // Position hook top 3px above cord center so brass hook visually wraps over the cord
          slot.style.paddingTop = Math.max(8, Math.round(cordY - 3)) + 'px';
        });

        updateScrollProgress();
      }

      function updateScrollProgress() {
        const maxScroll = Math.max(0, viewport.scrollWidth - viewport.clientWidth);
        if (maxScroll <= 4) {
          progressThumb.style.width = '100%';
          progressThumb.style.transform = 'translateX(0)';
          return;
        }
        const ratio = viewport.clientWidth / viewport.scrollWidth;
        const thumbPct = Math.max(24, Math.min(85, ratio * 100));
        progressThumb.style.width = thumbPct + '%';
        const scrollRatio = viewport.scrollLeft / maxScroll;
        const maxShift = (100 - thumbPct) / thumbPct * 100;
        progressThumb.style.transform = 'translateX(' + (scrollRatio * maxShift) + '%)';
      }

      // Feed horizontal scroll inertia into every hanger on this rail
      let lastScrollLeft = 0;
      viewport.addEventListener('scroll', function () {
        const cur = viewport.scrollLeft;
        const delta = cur - lastScrollLeft;
        lastScrollLeft = cur;
        updateScrollProgress();

        if (!prefersReducedMotion && Math.abs(delta) > 0.5) {
          const impulse = Math.max(-1.6, Math.min(1.6, -delta * 0.048));
          tierNodes.forEach(function (n, idx) {
            n.vel += impulse * (0.85 + (idx % 3) * 0.12);
          });
        }
      }, { passive: true });

      // Smooth grab-and-drag scrolling inside a single rack (only when garments actually overflow horizontally!)
      let isPointerDown = false;
      let dragStartX = 0;
      let dragStartScroll = 0;

      viewport.addEventListener('pointerdown', function (e) {
        if (e.pointerType === 'touch') return;
        const innerOverflow = viewport.scrollWidth - viewport.clientWidth > 6;
        if (!innerOverflow) return; // let outer rack carousel handle the drag!
        e.stopPropagation();
        isPointerDown = true;
        dragStartX = e.clientX;
        dragStartScroll = viewport.scrollLeft;
        viewport.classList.add('is-dragging');
      });

      window.addEventListener('pointermove', function (e) {
        if (!isPointerDown) return;
        const dx = e.clientX - dragStartX;
        viewport.scrollLeft = dragStartScroll - dx;
      });

      function endDrag() {
        if (!isPointerDown) return;
        isPointerDown = false;
        viewport.classList.remove('is-dragging');
      }
      window.addEventListener('pointerup', endDrag);
      window.addEventListener('pointercancel', endDrag);

      // Left / Right arrow nudges (advances smoothly by 1 garment slot at a time)
      function getSlotStep() {
        return (slots[0] ? slots[0].offsetWidth : 240) + 24;
      }
      if (prevBtn) {
        prevBtn.addEventListener('click', function () {
          viewport.scrollBy({ left: -getSlotStep(), behavior: 'smooth' });
        });
      }
      if (nextBtn) {
        nextBtn.addEventListener('click', function () {
          viewport.scrollBy({ left: getSlotStep(), behavior: 'smooth' });
        });
      }

      railTiersWrap.appendChild(tierEl);
      railLayoutUpdaters.push(updateWireAndHooks);
    });

    // Horizontal Swipe / Arrow Carousel Controller for "All Racks" (zero vertical freeze!)
    function getDeckStepWidth() {
      if (!railCarouselWindow) return 1;
      const firstTier = railTiersWrap.querySelector('.rail-tier');
      const gap = 24; // matches 1.5rem gap
      return (firstTier ? firstTier.offsetWidth : railCarouselWindow.clientWidth) + gap;
    }

    function syncCarouselHeight(index) {
      if (!railCarouselWindow || !railTiersWrap) return;
      if (activeRailFilter !== 'all') {
        railCarouselWindow.style.height = '';
        return;
      }
      const tierEls = railTiersWrap.querySelectorAll('.rail-tier');
      const activeEl = tierEls[index];
      if (activeEl && activeEl.offsetHeight > 0) {
        // Include top/bottom breathing room for the card's soft drop shadow
        railCarouselWindow.style.height = (activeEl.offsetHeight + 24) + 'px';
      }
    }

    function syncDeckIndicators(index) {
      currentDeckIndex = Math.max(0, Math.min(RAIL_TIERS.length - 1, index));
      const tier = RAIL_TIERS[currentDeckIndex];
      if (railDeckStatus && tier) {
        railDeckStatus.textContent = '0' + (currentDeckIndex + 1) + ' / 0' + RAIL_TIERS.length + ' · ' + tier.name;
      }
      if (railDeckPrev) railDeckPrev.disabled = currentDeckIndex <= 0;
      if (railDeckNext) railDeckNext.disabled = currentDeckIndex >= RAIL_TIERS.length - 1;
      railDeckDots.forEach(function (dot, idx) {
        const active = idx === currentDeckIndex;
        dot.classList.toggle('active', active);
        dot.setAttribute('aria-selected', active ? 'true' : 'false');
      });
      syncCarouselHeight(currentDeckIndex);
    }

    function goToDeckSlide(index) {
      if (!railCarouselWindow || activeRailFilter !== 'all') return;
      const targetIdx = Math.max(0, Math.min(RAIL_TIERS.length - 1, index));
      const stepW = getDeckStepWidth();
      railCarouselWindow.scrollTo({ left: targetIdx * stepW, behavior: 'smooth' });
      syncDeckIndicators(targetIdx);
    }

    if (railDeckPrev) {
      railDeckPrev.addEventListener('click', function () {
        goToDeckSlide(currentDeckIndex - 1);
      });
    }
    if (railDeckNext) {
      railDeckNext.addEventListener('click', function () {
        goToDeckSlide(currentDeckIndex + 1);
      });
    }
    railDeckDots.forEach(function (dot) {
      dot.addEventListener('click', function () {
        const idx = parseInt(dot.dataset.deckIndex || '0', 10);
        goToDeckSlide(idx);
      });
    });

    // Listen to horizontal swipe/scroll on the carousel window & feed sway physics
    if (railCarouselWindow) {
      let lastDeckScrollLeft = 0;
      railCarouselWindow.addEventListener('scroll', function () {
        if (activeRailFilter !== 'all') return;
        const cur = railCarouselWindow.scrollLeft;
        const dx = cur - lastDeckScrollLeft;
        lastDeckScrollLeft = cur;

        const stepW = Math.max(1, getDeckStepWidth());
        const nearestIdx = Math.round(cur / stepW);
        if (nearestIdx !== currentDeckIndex) {
          syncDeckIndicators(nearestIdx);
        }

        if (!prefersReducedMotion && Math.abs(dx) > 0.8) {
          const impulse = Math.max(-1.5, Math.min(1.5, -dx * 0.035));
          for (let i = 0; i < physicsNodes.length; i++) {
            physicsNodes[i].vel += impulse * (0.85 + (i % 3) * 0.1);
          }
        }
      }, { passive: true });

      // Smooth desktop mouse grab-and-drag across racks (swiping left/right to switch racks)
      let deckDragging = false;
      let deckStartX = 0;
      let deckStartScroll = 0;

      railCarouselWindow.addEventListener('pointerdown', function (e) {
        if (activeRailFilter !== 'all' || e.pointerType === 'touch') return;
        if (e.target.closest('button')) return;
        deckDragging = true;
        deckStartX = e.clientX;
        deckStartScroll = railCarouselWindow.scrollLeft;
        railCarouselWindow.classList.add('is-dragging');
      });

      window.addEventListener('pointermove', function (e) {
        if (!deckDragging) return;
        const dx = e.clientX - deckStartX;
        railCarouselWindow.scrollLeft = deckStartScroll - dx;
      });

      function endDeckDrag() {
        if (!deckDragging) return;
        deckDragging = false;
        railCarouselWindow.classList.remove('is-dragging');
        // Snap smoothly to nearest rack (or next/prev if user dragged > 14% of rack width)
        const stepW = Math.max(1, getDeckStepWidth());
        const moved = railCarouselWindow.scrollLeft - deckStartScroll;
        let target = Math.round(railCarouselWindow.scrollLeft / stepW);
        if (moved > stepW * 0.14) target = Math.min(RAIL_TIERS.length - 1, Math.floor(deckStartScroll / stepW) + 1);
        if (moved < -stepW * 0.14) target = Math.max(0, Math.ceil(deckStartScroll / stepW) - 1);
        goToDeckSlide(target);
      }
      window.addEventListener('pointerup', endDeckDrag);
      window.addEventListener('pointercancel', endDeckDrag);

      // Keyboard arrow support when carousel is focused
      railCarouselWindow.addEventListener('keydown', function (e) {
        if (activeRailFilter !== 'all') return;
        if (e.key === 'ArrowRight') {
          e.preventDefault();
          goToDeckSlide(currentDeckIndex + 1);
        } else if (e.key === 'ArrowLeft') {
          e.preventDefault();
          goToDeckSlide(currentDeckIndex - 1);
        }
      });
    }

    function refreshAllRails() {
      if (railCarouselShell) {
        railCarouselShell.classList.toggle('is-all-racks', activeRailFilter === 'all');
      }
      railLayoutUpdaters.forEach(function (fn) { fn(); });
      if (activeRailFilter === 'all') {
        if (railCarouselWindow && currentDeckIndex > 0) {
          railCarouselWindow.scrollLeft = currentDeckIndex * getDeckStepWidth();
        }
        syncDeckIndicators(currentDeckIndex);
      } else if (railCarouselWindow) {
        railCarouselWindow.style.height = '';
      }
    }

    requestAnimationFrame(refreshAllRails);
    if (document.fonts && document.fonts.ready) {
      document.fonts.ready.then(refreshAllRails);
    }
    window.addEventListener('load', refreshAllRails);
    window.addEventListener('resize', refreshAllRails);
    window.addEventListener('orientationchange', function () {
      setTimeout(refreshAllRails, 140);
    });

    // Filter pill bar switching (All Racks | Ninang | Ladies | Ninong | Gentlemen)
    railFilterPills.forEach(function (pill) {
      pill.addEventListener('click', function () {
        const filter = pill.dataset.railFilter;
        activeRailFilter = filter;

        railFilterPills.forEach(function (p) {
          const isActive = p === pill;
          p.classList.toggle('active', isActive);
          p.setAttribute('aria-selected', isActive ? 'true' : 'false');
        });

        const tierEls = railTiersWrap.querySelectorAll('.rail-tier');
        tierEls.forEach(function (el) {
          const show = filter === 'all' || el.dataset.railTier === filter;
          el.classList.toggle('is-hidden', !show);
        });

        if (filter === 'all' && railCarouselWindow) {
          currentDeckIndex = 0;
          railCarouselWindow.scrollLeft = 0;
        }

        requestAnimationFrame(refreshAllRails);
      });
    });

    // Lightweight 60fps Pendulum Physics Loop (runs only while Dress section is in viewport)
    if (!prefersReducedMotion) {
      let physicsVisible = false;
      let animFrameId = null;

      function stepPhysics(time) {
        const t = time * 0.0011;
        for (let i = 0; i < physicsNodes.length; i++) {
          const n = physicsNodes[i];
          const targetBreeze = Math.sin(t + n.phase) * n.amp;
          const force = (targetBreeze - n.angle) * 0.075;
          n.vel = (n.vel + force) * 0.90;
          n.angle += n.vel;
          if (n.angle > 11) n.angle = 11;
          if (n.angle < -11) n.angle = -11;
          n.el.style.transform = 'rotate(' + n.angle.toFixed(2) + 'deg)';
        }
        if (physicsVisible) {
          animFrameId = requestAnimationFrame(stepPhysics);
        }
      }

      if ('IntersectionObserver' in window) {
        const io = new IntersectionObserver(function (entries) {
          const entry = entries[0];
          physicsVisible = Boolean(entry && entry.isIntersecting);
          if (physicsVisible && !animFrameId) {
            animFrameId = requestAnimationFrame(stepPhysics);
          } else if (!physicsVisible && animFrameId) {
            cancelAnimationFrame(animFrameId);
            animFrameId = null;
          }
        }, { rootMargin: '120px 0px' });
        io.observe(railCarouselShell || railTiersWrap);
      } else {
        physicsVisible = true;
        animFrameId = requestAnimationFrame(stepPhysics);
      }
    }
  }

  // =========================================================================
  // Sample Attire Lookbook Modal (Original Collage Guide)
  // =========================================================================
  const attireModal = document.getElementById('attireModal');
  const attireModalContent = attireModal ? attireModal.querySelector('.attire-modal-content') : null;
  const openAttireGuideBtn = document.getElementById('openAttireGuideBtn');
  const closeAttireModalBtn = document.getElementById('closeAttireModalBtn');
  let isAttireModalOpen = false;
  let savedModalScrollY = 0;

  function openModal() {
    if (!attireModal || isAttireModalOpen) return;
    isAttireModalOpen = true;
    savedModalScrollY = Math.max(0, window.scrollY || window.pageYOffset || 0);

    const scrollbarW = window.innerWidth - document.documentElement.clientWidth;
    document.documentElement.classList.add('modal-open');
    document.body.classList.add('modal-open');
    document.body.style.position = 'fixed';
    document.body.style.top = '-' + savedModalScrollY + 'px';
    document.body.style.left = '0';
    document.body.style.right = '0';
    document.body.style.width = '100%';
    if (scrollbarW > 0) {
      document.body.style.paddingRight = scrollbarW + 'px';
    }

    hideFloatingNav();
    if (attireModalContent) {
      attireModalContent.scrollTop = 0;
    }
    attireModal.classList.add('open');
    attireModal.setAttribute('aria-hidden', 'false');
  }

  function closeModal() {
    if (!attireModal || !isAttireModalOpen) return;
    isAttireModalOpen = false;
    attireModal.classList.remove('open');
    attireModal.setAttribute('aria-hidden', 'true');

    const prevScrollBehavior = document.documentElement.style.scrollBehavior;
    document.documentElement.style.scrollBehavior = 'auto';
    document.documentElement.classList.remove('modal-open');
    document.body.classList.remove('modal-open');
    document.body.style.position = '';
    document.body.style.top = '';
    document.body.style.left = '';
    document.body.style.right = '';
    document.body.style.width = '';
    document.body.style.paddingRight = '';

    window.scrollTo(0, savedModalScrollY);
    lastScrollY = savedModalScrollY;
    scrollSamples = [];
    requestAnimationFrame(function () {
      document.documentElement.style.scrollBehavior = prevScrollBehavior;
    });
  }

  if (openAttireGuideBtn) openAttireGuideBtn.addEventListener('click', openModal);
  if (closeAttireModalBtn) closeAttireModalBtn.addEventListener('click', closeModal);

  if (attireModal) {
    attireModal.addEventListener('click', function (e) {
      if (e.target === attireModal) {
        closeModal();
      }
    });
  }

  document.addEventListener('keydown', function (e) {
    if (e.key === 'Escape') {
      closeModal();
    }
  });

  // =========================================================================
  // RSVP Form: Origin Toggle, Dynamic Guest List & Messenger Validator
  // =========================================================================
  const rsvpForm = document.getElementById('rsvpForm');
  const rsvpDeadlineBanner = document.getElementById('rsvpDeadlineBanner');
  const rsvpSuccessCard = document.getElementById('rsvpSuccessCard');
  const rsvpSuccessTitle = document.getElementById('rsvpSuccessTitle');
  const rsvpSuccessMsg = document.getElementById('rsvpSuccessMsg');
  const rsvpReceiptNote = document.getElementById('rsvpReceiptNote');
  const rsvpConcernToggleBtn = document.getElementById('rsvpConcernToggleBtn');
  const rsvpConcernForm = document.getElementById('rsvpConcernForm');
  const rsvpConcernMessage = document.getElementById('rsvpConcernMessage');
  const rsvpConcernCancelBtn = document.getElementById('rsvpConcernCancelBtn');
  const rsvpConcernSent = document.getElementById('rsvpConcernSent');
  const rsvpClosedCard = document.getElementById('rsvpClosedCard');
  const rsvpSubmitBtn = document.getElementById('rsvpSubmitBtn');
  const rsvpSubmitError = document.getElementById('rsvpSubmitError');
  const rsvpConcernSendBtn = document.getElementById('rsvpConcernSendBtn');
  const rsvpConcernError = document.getElementById('rsvpConcernError');
  let lastSubmittedRsvp = null;
  let isSubmittingRsvp = false;
  let isSubmittingConcern = false;
  const outsideSingaporeBlock = document.getElementById('outsideSingaporeBlock');
  const guestCountryInput = document.getElementById('guestCountry');
  const accommodationRow = document.getElementById('accommodationRow');
  const accommodationTypeSelect = document.getElementById('accommodationType');
  const accommodationLocationGroup = document.getElementById('accommodationLocationGroup');
  const accommodationLocationInput = document.getElementById('accommodationLocation');
  const originRadios = document.querySelectorAll('input[name="guestOrigin"]');

  function applyRsvpAvailabilityUI(isClosed) {
    if (rsvpForm) {
      rsvpForm.style.display = isClosed ? 'none' : '';
    }
    if (rsvpClosedCard) {
      rsvpClosedCard.classList.toggle('is-hidden', !isClosed);
    }
  }

  // RSVP Availability Enforcement: Open until 28 February 2027, 23:59:59 (Singapore UTC+8)
  const RSVP_DEADLINE = new Date('2027-02-28T23:59:59+08:00').getTime();
  applyRsvpAvailabilityUI(Date.now() > RSVP_DEADLINE);

  // Sync live RSVP availability from backend (supports manual admin open/close toggle)
  if (typeof window.fetch === 'function') {
    fetch('/api/status')
      .then(function (res) {
        return res.ok ? res.json() : null;
      })
      .then(function (status) {
        if (status && typeof status.isOpen === 'boolean') {
          applyRsvpAvailabilityUI(!status.isOpen);
        }
      })
      .catch(function () {
        // Keep client deadline fallback when running offline/static
      });
  }

  function syncAccommodationLocationUI(isOutside) {
    const isStillPlanning = accommodationTypeSelect && accommodationTypeSelect.value === 'Still Planning';
    const showLocation = isOutside && !isStillPlanning;

    if (accommodationLocationGroup) {
      accommodationLocationGroup.classList.toggle('is-hidden', !showLocation);
    }
    if (accommodationRow) {
      accommodationRow.classList.toggle('is-single-col', isStillPlanning);
    }
    if (accommodationLocationInput) {
      accommodationLocationInput.required = showLocation;
      if (!showLocation) {
        accommodationLocationInput.value = '';
      }
    }
  }

  // Origin Toggle: Show Travel & Accommodation ONLY if Outside Singapore
  function syncGuestOriginUI() {
    let isOutside = false;
    originRadios.forEach(function (radio) {
      const card = radio.closest('.rsvp-radio-card');
      if (card) {
        card.classList.toggle('is-selected', radio.checked);
      }
      if (radio.checked && radio.value === 'Outside Singapore') {
        isOutside = true;
      }
    });

    if (outsideSingaporeBlock) {
      outsideSingaporeBlock.classList.toggle('is-hidden', !isOutside);
    }
    if (guestCountryInput) {
      guestCountryInput.required = isOutside;
      if (!isOutside) {
        guestCountryInput.value = '';
      }
    }
    if (accommodationTypeSelect && isOutside && accommodationTypeSelect.value === 'Residential') {
      accommodationTypeSelect.value = 'Hotel';
    }
    syncAccommodationLocationUI(isOutside);
  }

  if (accommodationTypeSelect) {
    accommodationTypeSelect.addEventListener('change', function () {
      let isOutside = false;
      originRadios.forEach(function (radio) {
        if (radio.checked && radio.value === 'Outside Singapore') isOutside = true;
      });
      syncAccommodationLocationUI(isOutside);
    });
  }

  if (originRadios.length) {
    originRadios.forEach(function (radio) {
      radio.addEventListener('change', syncGuestOriginUI);
    });
    syncGuestOriginUI();
  }

  // Dynamic Guest List with 60-character limit (max 4 entries)
  const guestList = document.getElementById('guestList');
  const addGuestBtn = document.getElementById('addGuestBtn');
  const MAX_GUESTS = 4;

  function syncAddGuestBtn() {
    if (!addGuestBtn || !guestList) return;
    const count = guestList.querySelectorAll('.guest-input-row').length;
    const isMax = count >= MAX_GUESTS;
    addGuestBtn.disabled = isMax;
    addGuestBtn.classList.toggle('is-maxed', isMax);
    addGuestBtn.innerHTML = isMax
      ? 'Maximum of 4 Guests Reached'
      : '<span class="plus-icon">+</span> Add Another Person';
  }

  function bindCharCounter(row) {
    const input = row.querySelector('.guest-name-input');
    const counter = row.querySelector('.char-count');
    if (!input || !counter) return;

    function update() {
      counter.textContent = input.value.length + '/60';
    }
    input.addEventListener('input', update);
    update();
  }

  // Bind initial primary guest input
  if (guestList) {
    const initialRows = guestList.querySelectorAll('.guest-input-row');
    initialRows.forEach(bindCharCounter);
    syncAddGuestBtn();
  }

  if (addGuestBtn && guestList) {
    addGuestBtn.addEventListener('click', function () {
      const currentRows = guestList.querySelectorAll('.guest-input-row');
      if (currentRows.length >= MAX_GUESTS) {
        syncAddGuestBtn();
        return;
      }

      const nextNum = currentRows.length + 1;
      const newRow = document.createElement('div');
      newRow.className = 'guest-input-row';
      newRow.dataset.guestIndex = String(nextNum);

      newRow.innerHTML =
        '<div class="guest-input-wrap">' +
          '<input type="text" name="guestName" class="form-control guest-name-input" placeholder="Guest ' + nextNum + ' full name" maxlength="60" required />' +
          '<span class="char-count">0/60</span>' +
        '</div>' +
        '<button type="button" class="remove-guest-btn" title="Remove guest" aria-label="Remove guest ' + nextNum + '">' +
          '<svg width="16" height="16" viewBox="0 0 16 16" fill="none" aria-hidden="true">' +
            '<path d="M3.5 3.5L12.5 12.5M12.5 3.5L3.5 12.5" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" />' +
          '</svg>' +
        '</button>';

      const removeBtn = newRow.querySelector('.remove-guest-btn');
      removeBtn.addEventListener('click', function () {
        newRow.remove();
        // Renumber remaining placeholder labels
        const remaining = guestList.querySelectorAll('.guest-input-row');
        remaining.forEach(function (r, idx) {
          const inp = r.querySelector('.guest-name-input');
          if (idx === 0) {
            inp.placeholder = 'Primary guest full name';
          } else {
            inp.placeholder = 'Guest ' + (idx + 1) + ' full name';
          }
        });
        syncAddGuestBtn();
      });

      guestList.appendChild(newRow);
      bindCharCounter(newRow);
      syncAddGuestBtn();
      newRow.querySelector('.guest-name-input').focus();
    });
  }

  // Facebook / Messenger Validator
  const messengerInput = document.getElementById('messengerName');
  const messengerFeedback = document.getElementById('messengerFeedback');

  function validateMessenger(value) {
    const trimmed = (value || '').trim();
    if (!trimmed) {
      return { valid: false, msg: 'Facebook / Messenger name or profile link is required.' };
    }
    if (trimmed.length > 60) {
      return { valid: false, msg: 'Name must be 60 characters or fewer.' };
    }

    // Pattern A: Messenger or Facebook profile link / username (m.me/..., facebook.com/..., @username)
    const linkPattern = /^(?:https?:\/\/)?(?:www\.)?(?:facebook\.com|fb\.com|m\.me)\/([a-zA-Z0-9.\-_]{3,60})\/?$/i;
    const handlePattern = /^@[a-zA-Z0-9._]{3,60}$/;

    if (linkPattern.test(trimmed) || handlePattern.test(trimmed)) {
      return { valid: true, msg: 'Valid Facebook Messenger link / handle.' };
    }

    // Pattern B: Realistic personal Facebook display name (letters, spaces, periods, hyphens, apostrophes)
    // Disallow pure numbers or random symbol strings
    const namePattern = /^[a-zA-Z\u00C0-\u024F\u1E00-\u1EFF\s.'\-]{2,60}$/;
    const hasAtLeastTwoLetters = (trimmed.match(/[a-zA-Z\u00C0-\u024F\u1E00-\u1EFF]/g) || []).length >= 2;

    if (namePattern.test(trimmed) && hasAtLeastTwoLetters) {
      return { valid: true, msg: 'Valid Facebook name: ' + trimmed };
    }

    return {
      valid: false,
      msg: 'Please enter a valid Facebook name (e.g. Guest Name) or Messenger link (e.g. m.me/guestname).'
    };
  }

  if (messengerInput) {
    function applyMessengerValidation(showFeedback) {
      const val = messengerInput.value;
      if (!val && !showFeedback) {
        messengerInput.classList.remove('is-valid', 'is-invalid');
        if (messengerFeedback) {
          messengerFeedback.className = 'form-field-msg';
          messengerFeedback.textContent = 'Please enter your Facebook display name or Messenger link (2–60 characters).';
        }
        return false;
      }
      const res = validateMessenger(val);
      messengerInput.classList.toggle('is-valid', res.valid);
      messengerInput.classList.toggle('is-invalid', !res.valid);

      if (messengerFeedback) {
        messengerFeedback.textContent = res.msg;
        messengerFeedback.className = 'form-field-msg ' + (res.valid ? 'is-success' : 'is-error');
      }
      return res.valid;
    }

    messengerInput.addEventListener('input', function () {
      applyMessengerValidation(messengerInput.value.length >= 2);
    });
    messengerInput.addEventListener('blur', function () {
      applyMessengerValidation(true);
    });
  }

  function showFormError(el, msg) {
    if (!el) return;
    if (msg) {
      el.textContent = msg;
      el.classList.remove('is-hidden');
    } else {
      el.textContent = '';
      el.classList.add('is-hidden');
    }
  }

  // Form Submit Handler
  if (rsvpForm) {
    rsvpForm.addEventListener('submit', async function (e) {
      e.preventDefault();
      if (isSubmittingRsvp) return;

      showFormError(rsvpSubmitError, '');

      // Enforce Messenger validation on submit
      const isMessengerOk = messengerInput ? validateMessenger(messengerInput.value).valid : true;
      if (!isMessengerOk) {
        if (messengerInput) {
          messengerInput.classList.add('is-invalid');
          messengerInput.focus();
        }
        if (messengerFeedback) {
          messengerFeedback.className = 'form-field-msg is-error';
          messengerFeedback.textContent = 'Please provide a valid Facebook / Messenger name before submitting.';
        }
        return;
      }

      // Collect all guest names
      const guestNameInputs = rsvpForm.querySelectorAll('.guest-name-input');
      const guestNames = [];
      guestNameInputs.forEach(function (inp) {
        const val = inp.value.trim().slice(0, 60);
        if (val) guestNames.push(val);
      });

      if (!guestNames.length) {
        showFormError(rsvpSubmitError, 'Please enter at least one guest full name.');
        return;
      }

      const formData = new FormData(rsvpForm);
      const origin = formData.get('guestOrigin') || 'From Singapore';
      const isOutside = origin === 'Outside Singapore';

      const guestEmailVal = (formData.get('guestEmail') || '').trim();

      const entry = {
        origin: origin,
        country: isOutside ? (formData.get('guestCountry') || '') : 'Singapore',
        accommodationType: isOutside ? formData.get('accommodationType') : 'N/A (Local Resident)',
        accommodationLocation: isOutside ? (formData.get('accommodationLocation') || '') : '',
        accommodationNotes: isOutside ? (formData.get('accommodationNotes') || '') : '',
        guestNames: guestNames,
        primaryName: guestNames[0],
        additionalGuests: guestNames.slice(1),
        messengerName: (formData.get('messengerName') || '').trim(),
        email: guestEmailVal,
        attendance: formData.get('attendance'),
        submittedAt: new Date().toISOString()
      };

      isSubmittingRsvp = true;
      if (rsvpSubmitBtn) {
        rsvpSubmitBtn.disabled = true;
        rsvpSubmitBtn.textContent = 'Sending RSVP...';
      }

      let apiData = null;
      try {
        const res = await fetch('/api/rsvp', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(entry)
        });
        apiData = await res.json().catch(function () {
          return null;
        });

        if (!res.ok || !apiData || !apiData.ok) {
          const errMsg = (apiData && apiData.error) || 'Unable to submit your RSVP right now. Please try again in a moment.';
          showFormError(rsvpSubmitError, errMsg);
          return;
        }
      } catch (_) {
        showFormError(rsvpSubmitError, 'Connection issue while saving your RSVP. Please check your internet connection and try again.');
        return;
      } finally {
        isSubmittingRsvp = false;
        if (rsvpSubmitBtn) {
          rsvpSubmitBtn.disabled = false;
          rsvpSubmitBtn.textContent = 'RSVP Now';
        }
      }

      entry.id = apiData.rsvpId || null;
      lastSubmittedRsvp = entry;

      try {
        const existing = JSON.parse(localStorage.getItem('mike_meg_rsvps') || '[]');
        existing.push(entry);
        localStorage.setItem('mike_meg_rsvps', JSON.stringify(existing));
      } catch (_) {
        // Ignore storage errors in private browsing
      }

      const isDeclining = entry.attendance === 'Regretfully Declines';

      if (rsvpSuccessTitle) {
        rsvpSuccessTitle.textContent = isDeclining ? 'Response Received' : 'RSVP Confirmed';
      }
      if (rsvpSuccessMsg) {
        rsvpSuccessMsg.textContent = isDeclining
          ? 'Thank you, ' + guestNames.join(' & ') + ', for letting us know. We will miss having you with us on 22 May 2027, and we are so grateful for your warm wishes.'
          : 'Thank you, ' + guestNames.join(' & ') + '! Your RSVP has been confirmed for 22 May 2027. We look forward to celebrating with you!';
      }
      if (rsvpReceiptNote) {
        if (guestEmailVal) {
          rsvpReceiptNote.textContent = '';
          const receiptPrefix = apiData.emailSent
            ? 'A confirmation receipt has been sent to '
            : 'Your confirmation email address has been saved: ';
          rsvpReceiptNote.appendChild(document.createTextNode(receiptPrefix));
          const emailStrong = document.createElement('strong');
          emailStrong.textContent = guestEmailVal;
          rsvpReceiptNote.appendChild(emailStrong);
          rsvpReceiptNote.appendChild(document.createTextNode('.'));
          rsvpReceiptNote.classList.remove('is-hidden');
        } else {
          rsvpReceiptNote.textContent = '';
          rsvpReceiptNote.classList.add('is-hidden');
        }
      }

      rsvpForm.reset();
      syncGuestOriginUI();

      // Reset dynamic guest rows back to 1
      if (guestList) {
        const rows = guestList.querySelectorAll('.guest-input-row');
        rows.forEach(function (r, idx) {
          if (idx > 0) r.remove();
        });
        const firstInput = guestList.querySelector('.guest-name-input');
        if (firstInput) {
          firstInput.value = '';
          const counter = guestList.querySelector('.char-count');
          if (counter) counter.textContent = '0/60';
        }
      }
      if (messengerInput) {
        messengerInput.classList.remove('is-valid', 'is-invalid');
      }
      if (messengerFeedback) {
        messengerFeedback.className = 'form-field-msg';
        messengerFeedback.textContent = 'Please enter your Facebook display name or Messenger link (2–60 characters).';
      }

      // Replace the form and deadline banner with the confirmation card (preventing duplicate RSVP entries)
      rsvpForm.classList.add('is-hidden');
      if (rsvpDeadlineBanner) {
        rsvpDeadlineBanner.classList.add('is-hidden');
      }
      if (rsvpSuccessCard) {
        rsvpSuccessCard.classList.remove('is-hidden');
        rsvpSuccessCard.scrollIntoView({ behavior: 'smooth', block: 'center' });
      }
    });
  }

  // Post-RSVP Concern / Change Request Handler
  if (rsvpConcernToggleBtn && rsvpConcernForm) {
    rsvpConcernToggleBtn.addEventListener('click', function () {
      rsvpConcernToggleBtn.classList.add('is-hidden');
      rsvpConcernForm.classList.remove('is-hidden');
      if (rsvpConcernSent) rsvpConcernSent.classList.add('is-hidden');
      showFormError(rsvpConcernError, '');
      if (rsvpConcernMessage) rsvpConcernMessage.focus();
    });
  }

  if (rsvpConcernCancelBtn && rsvpConcernForm && rsvpConcernToggleBtn) {
    rsvpConcernCancelBtn.addEventListener('click', function () {
      rsvpConcernForm.reset();
      showFormError(rsvpConcernError, '');
      rsvpConcernForm.classList.add('is-hidden');
      rsvpConcernToggleBtn.classList.remove('is-hidden');
    });
  }

  if (rsvpConcernForm) {
    rsvpConcernForm.addEventListener('submit', async function (e) {
      e.preventDefault();
      if (isSubmittingConcern) return;

      showFormError(rsvpConcernError, '');
      const message = rsvpConcernMessage ? rsvpConcernMessage.value.trim() : '';
      if (!message) {
        if (rsvpConcernMessage) rsvpConcernMessage.focus();
        return;
      }

      const concernEntry = {
        rsvpId: lastSubmittedRsvp ? lastSubmittedRsvp.id : null,
        primaryName: lastSubmittedRsvp ? lastSubmittedRsvp.primaryName : '',
        guestNames: lastSubmittedRsvp ? lastSubmittedRsvp.guestNames : [],
        messengerName: lastSubmittedRsvp ? lastSubmittedRsvp.messengerName : '',
        email: lastSubmittedRsvp ? lastSubmittedRsvp.email : '',
        message: message,
        submittedAt: new Date().toISOString()
      };

      isSubmittingConcern = true;
      if (rsvpConcernSendBtn) {
        rsvpConcernSendBtn.disabled = true;
        rsvpConcernSendBtn.textContent = 'Sending...';
      }

      try {
        const res = await fetch('/api/concerns', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(concernEntry)
        });
        const data = await res.json().catch(function () {
          return null;
        });

        if (!res.ok || !data || !data.ok) {
          showFormError(rsvpConcernError, (data && data.error) || 'Unable to send your message right now. Please try again.');
          return;
        }
      } catch (_) {
        showFormError(rsvpConcernError, 'Connection issue while sending your concern. Please try again.');
        return;
      } finally {
        isSubmittingConcern = false;
        if (rsvpConcernSendBtn) {
          rsvpConcernSendBtn.disabled = false;
          rsvpConcernSendBtn.textContent = 'Send Concern';
        }
      }

      try {
        const existingConcerns = JSON.parse(localStorage.getItem('mike_meg_rsvp_concerns') || '[]');
        existingConcerns.push(concernEntry);
        localStorage.setItem('mike_meg_rsvp_concerns', JSON.stringify(existingConcerns));
      } catch (_) {
        // Ignore storage errors in private browsing
      }

      rsvpConcernForm.reset();
      rsvpConcernForm.classList.add('is-hidden');
      if (rsvpConcernSent) {
        rsvpConcernSent.classList.remove('is-hidden');
      }
    });
  }
})();
