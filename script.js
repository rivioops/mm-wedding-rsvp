(function () {
  'use strict';

  const splashOverlay = document.getElementById('splashOverlay');
  const openInvitationBtn = document.getElementById('openInvitationBtn');
  const reopenCoverBtn = document.getElementById('reopenCoverBtn');
  const floatingNav = document.getElementById('floatingNav');

  function openInvitation() {
    if (splashOverlay) {
      splashOverlay.classList.add('opened');
    }
    if (floatingNav) {
      floatingNav.classList.remove('hidden');
    }
    document.body.style.overflow = '';
  }

  function showCover() {
    if (splashOverlay) {
      splashOverlay.classList.remove('opened');
    }
    if (floatingNav) {
      floatingNav.classList.add('hidden');
    }
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  if (openInvitationBtn) {
    openInvitationBtn.addEventListener('click', openInvitation);
  }

  if (splashOverlay) {
    splashOverlay.addEventListener('click', function (e) {
      if (e.target === splashOverlay || e.target.classList.contains('splash-tap-hint')) {
        openInvitation();
      }
    });
  }

  if (reopenCoverBtn) {
    reopenCoverBtn.addEventListener('click', showCover);
  }

  // Auto-open if URL has a section hash
  if (window.location.hash && window.location.hash !== '#cover') {
    openInvitation();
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
  // Sample Attire Lookbook Modal
  // =========================================================================
  const attireModal = document.getElementById('attireModal');
  const openAttireGuideBtn = document.getElementById('openAttireGuideBtn');
  const closeAttireModalBtn = document.getElementById('closeAttireModalBtn');
  const backFromModalBtn = document.getElementById('backFromModalBtn');
  const lookbookCards = document.querySelectorAll('[data-open-lookbook]');

  function openModal() {
    if (!attireModal) return;
    attireModal.classList.add('open');
    attireModal.setAttribute('aria-hidden', 'false');
  }

  function closeModal() {
    if (!attireModal) return;
    attireModal.classList.remove('open');
    attireModal.setAttribute('aria-hidden', 'true');
  }

  if (openAttireGuideBtn) openAttireGuideBtn.addEventListener('click', openModal);
  if (closeAttireModalBtn) closeAttireModalBtn.addEventListener('click', closeModal);
  if (backFromModalBtn) backFromModalBtn.addEventListener('click', closeModal);

  lookbookCards.forEach(function (card) {
    card.addEventListener('click', openModal);
  });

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
  // RSVP Form Submission
  // =========================================================================
  const rsvpForm = document.getElementById('rsvpForm');
  const rsvpSuccessMsg = document.getElementById('rsvpSuccessMsg');

  if (rsvpForm) {
    rsvpForm.addEventListener('submit', function (e) {
      e.preventDefault();
      const formData = new FormData(rsvpForm);
      const entry = {
        name: formData.get('guestName'),
        contact: formData.get('guestEmail'),
        attendance: formData.get('attendance'),
        dietary: formData.get('dietary'),
        message: formData.get('message'),
        submittedAt: new Date().toISOString()
      };

      try {
        const existing = JSON.parse(localStorage.getItem('mike_meg_rsvps') || '[]');
        existing.push(entry);
        localStorage.setItem('mike_meg_rsvps', JSON.stringify(existing));
      } catch (_) {
        // Ignore storage errors in private browsing
      }

      if (rsvpSuccessMsg) {
        rsvpSuccessMsg.style.display = 'block';
      }
      rsvpForm.reset();
    });
  }
})();

