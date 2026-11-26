(function () {
  'use strict';

  var body = document.body;
  var cover = document.getElementById('cover');
  var envelope = document.getElementById('envelope');
  var nav = document.getElementById('nav');
  var reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  /* ---------- Cover envelope ---------- */
  function revealSite() {
    cover.classList.add('is-hidden');
    body.classList.remove('is-locked');
    nav.classList.add('is-visible');
  }

  if (window.location.hash && window.location.hash.length > 1) {
    // Deep link (e.g. /#rsvp) skips the envelope
    cover.classList.add('is-hidden');
    nav.classList.add('is-visible');
  } else {
    body.classList.add('is-locked');
  }

  envelope.addEventListener('click', function () {
    if (envelope.classList.contains('is-open')) return;
    envelope.classList.add('is-open');
    window.setTimeout(revealSite, reduceMotion ? 200 : 1700);
  });

  /* ---------- Scroll reveal ---------- */
  var revealEls = document.querySelectorAll('.reveal');
  if ('IntersectionObserver' in window) {
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (entry) {
        if (entry.isIntersecting) {
          entry.target.classList.add('is-in');
          io.unobserve(entry.target);
        }
      });
    }, { rootMargin: '0px 0px -8% 0px', threshold: 0.08 });
    revealEls.forEach(function (el) { io.observe(el); });
  } else {
    revealEls.forEach(function (el) { el.classList.add('is-in'); });
  }

  /* ---------- Countdown: 22 May 2027, 2:00 PM Singapore (UTC+8) ---------- */
  var target = new Date('2027-05-22T14:00:00+08:00').getTime();
  var els = {
    d: document.getElementById('cdDays'),
    h: document.getElementById('cdHours'),
    m: document.getElementById('cdMinutes'),
    s: document.getElementById('cdSeconds')
  };

  function pad(n) { return String(n).padStart(2, '0'); }

  function tick() {
    var diff = Math.max(0, target - Date.now());
    els.d.textContent = pad(Math.floor(diff / 86400000));
    els.h.textContent = pad(Math.floor(diff / 3600000) % 24);
    els.m.textContent = pad(Math.floor(diff / 60000) % 60);
    els.s.textContent = pad(Math.floor(diff / 1000) % 60);
  }
  tick();
  window.setInterval(tick, 1000);

  /* ---------- Lightbox for attire inspiration ---------- */
  var lightbox = document.getElementById('lightbox');
  var lightboxImg = document.getElementById('lightboxImg');

  function openLightbox(src) {
    lightboxImg.src = src;
    lightbox.classList.add('is-open');
    lightbox.setAttribute('aria-hidden', 'false');
  }
  function closeLightbox() {
    lightbox.classList.remove('is-open');
    lightbox.setAttribute('aria-hidden', 'true');
  }

  document.querySelectorAll('[data-lightbox]').forEach(function (btn) {
    btn.addEventListener('click', function () { openLightbox(btn.getAttribute('data-lightbox')); });
  });
  lightbox.addEventListener('click', function (e) {
    if (e.target !== lightboxImg) closeLightbox();
  });
  document.addEventListener('keydown', function (e) {
    if (e.key === 'Escape') closeLightbox();
  });

  /* ---------- RSVP (saved in this browser only for now) ---------- */
  var form = document.getElementById('rsvpForm');
  var success = document.getElementById('rsvpSuccess');

  form.addEventListener('submit', function (e) {
    e.preventDefault();
    var data = new FormData(form);
    var entry = {
      name: data.get('guestName'),
      contact: data.get('guestContact'),
      attendance: data.get('attendance'),
      dietary: data.get('dietary'),
      message: data.get('message'),
      submittedAt: new Date().toISOString()
    };
    try {
      var saved = JSON.parse(localStorage.getItem('mike_meg_rsvps') || '[]');
      saved.push(entry);
      localStorage.setItem('mike_meg_rsvps', JSON.stringify(saved));
    } catch (_) { /* storage unavailable */ }
    success.classList.add('is-visible');
    form.reset();
  });
})();
