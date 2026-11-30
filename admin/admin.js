(function () {
  const bootScreen = document.getElementById('bootScreen');
  const loginGate = document.getElementById('loginGate');
  const dashboardShell = document.getElementById('dashboardShell');

  const loginForm = document.getElementById('loginForm');
  const passcodeInput = document.getElementById('passcodeInput');
  const togglePassBtn = document.getElementById('togglePassBtn');
  const loginError = document.getElementById('loginError');
  const loginSubmitBtn = document.getElementById('loginSubmitBtn');

  const openSettingsBtn = document.getElementById('openSettingsBtn');
  const statusDot = document.getElementById('statusDot');
  const statusShortLabel = document.getElementById('statusShortLabel');
  const refreshBtn = document.getElementById('refreshBtn');
  const logoutBtn = document.getElementById('logoutBtn');

  const kpiAttending = document.getElementById('kpiAttending');
  const kpiVenueSplit = document.getElementById('kpiVenueSplit');
  const kpiDeclined = document.getElementById('kpiDeclined');
  const kpiDeclinedParties = document.getElementById('kpiDeclinedParties');
  const kpiOverseas = document.getElementById('kpiOverseas');
  const kpiOverseasParties = document.getElementById('kpiOverseasParties');
  const kpiConcerns = document.getElementById('kpiConcerns');
  const kpiConcernsSub = document.getElementById('kpiConcernsSub');
  const summaryMessageDot = document.getElementById('summaryMessageDot');

  const summaryComingBtn = document.getElementById('summaryComingBtn');
  const summaryDeclinedBtn = document.getElementById('summaryDeclinedBtn');
  const summaryOverseasBtn = document.getElementById('summaryOverseasBtn');
  const summaryMessagesBtn = document.getElementById('summaryMessagesBtn');

  const tabRsvpCount = document.getElementById('tabRsvpCount');
  const tabConcernCount = document.getElementById('tabConcernCount');
  const tabButtons = document.querySelectorAll('.seg-tab');
  const rsvpsPanel = document.getElementById('rsvpsPanel');
  const concernsPanel = document.getElementById('concernsPanel');
  const searchInput = document.getElementById('searchInput');

  const rsvpFilterPills = document.querySelectorAll('#rsvpFilterPills .filter-chip');
  const duplicatesFilterChip = document.getElementById('duplicatesFilterChip');
  const concernFilterPills = document.querySelectorAll('#concernFilterPills .filter-chip');
  const rsvpListCaption = document.getElementById('rsvpListCaption');
  const rsvpsList = document.getElementById('rsvpsList');
  const concernsList = document.getElementById('concernsList');

  // RSVP Settings Modal
  const settingsModalBackdrop = document.getElementById('settingsModalBackdrop');
  const settingsCloseBtn = document.getElementById('settingsCloseBtn');
  const modeOptionCards = document.querySelectorAll('#modeOptions .mode-option-card');

  // Edit Modal
  const editModalBackdrop = document.getElementById('editModalBackdrop');
  const editModalCloseBtn = document.getElementById('editModalCloseBtn');
  const editModalCancelBtn = document.getElementById('editModalCancelBtn');
  const editRsvpForm = document.getElementById('editRsvpForm');
  const editRsvpId = document.getElementById('editRsvpId');
  const editGuestNames = document.getElementById('editGuestNames');
  const editAttendance = document.getElementById('editAttendance');
  const editMessenger = document.getElementById('editMessenger');
  const editEmail = document.getElementById('editEmail');
  const editOrigin = document.getElementById('editOrigin');
  const editTravelFields = document.getElementById('editTravelFields');
  const editCountry = document.getElementById('editCountry');
  const editAccommodationType = document.getElementById('editAccommodationType');
  const editAccommodationLocation = document.getElementById('editAccommodationLocation');
  const editAccommodationNotes = document.getElementById('editAccommodationNotes');
  const editAdminNotes = document.getElementById('editAdminNotes');
  const editModalError = document.getElementById('editModalError');
  const editModalSaveBtn = document.getElementById('editModalSaveBtn');
  const deleteFromModalBtn = document.getElementById('deleteFromModalBtn');

  // Confirm Modal
  const confirmModalBackdrop = document.getElementById('confirmModalBackdrop');
  const confirmModalTitle = document.getElementById('confirmModalTitle');
  const confirmModalCopy = document.getElementById('confirmModalCopy');
  const confirmCloseBtn = document.getElementById('confirmCloseBtn');
  const confirmCancelBtn = document.getElementById('confirmCancelBtn');
  const confirmProceedBtn = document.getElementById('confirmProceedBtn');

  const toastEl = document.getElementById('toast');

  const state = {
    stats: null,
    rsvpStatus: null,
    rsvps: [],
    concerns: [],
    activeTab: 'rsvps',
    rsvpFilter: 'all',
    concernFilter: 'open',
    searchQuery: '',
    duplicateMap: new Map(),
    pendingDelete: null
  };

  function normalizeGuestName(raw) {
    return String(raw || '')
      .toLowerCase()
      .replace(/\./g, ' ')
      .replace(/^(?:mr|mrs|ms|miss|dr|engr|atty|arch|prof|rev|fr|sr|bro|sis)\s+/i, '')
      .replace(/\s+/g, ' ')
      .trim();
  }

  function computeDuplicateMap(rsvps) {
    const nameToRsvpIds = new Map();
    rsvps.forEach(function (r) {
      const names = Array.isArray(r.guest_names) && r.guest_names.length ? r.guest_names : [r.primary_name];
      names.forEach(function (name) {
        const key = normalizeGuestName(name);
        if (!key) return;
        if (!nameToRsvpIds.has(key)) {
          nameToRsvpIds.set(key, new Set());
        }
        nameToRsvpIds.get(key).add(r.id);
      });
    });

    const dupMap = new Map();
    rsvps.forEach(function (r) {
      const names = Array.isArray(r.guest_names) && r.guest_names.length ? r.guest_names : [r.primary_name];
      const matchedNames = [];
      names.forEach(function (name) {
        const key = normalizeGuestName(name);
        const ids = key ? nameToRsvpIds.get(key) : null;
        if (ids && ids.size > 1 && matchedNames.indexOf(name) === -1) {
          matchedNames.push(name);
        }
      });
      if (matchedNames.length) {
        dupMap.set(r.id, matchedNames);
      }
    });
    return dupMap;
  }

  let toastTimer = null;

  function showToast(msg) {
    if (!toastEl) return;
    toastEl.textContent = msg;
    toastEl.classList.remove('is-hidden');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () {
      toastEl.classList.add('is-hidden');
    }, 2600);
  }

  function escapeHtml(str) {
    return String(str == null ? '' : str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function formatFriendlyDate(isoString) {
    if (!isoString) return '';
    try {
      return new Date(isoString).toLocaleString('en-SG', {
        timeZone: 'Asia/Singapore',
        month: 'short',
        day: 'numeric',
        year: 'numeric',
        hour: 'numeric',
        minute: '2-digit'
      });
    } catch (_) {
      return isoString;
    }
  }

  function parseMessengerHref(value) {
    const trimmed = (value || '').trim();
    if (/^(?:https?:\/\/)?(?:www\.)?(?:facebook\.com|fb\.com|m\.me)\//i.test(trimmed)) {
      return /^https?:\/\//i.test(trimmed) ? trimmed : 'https://' + trimmed;
    }
    if (/^@[a-zA-Z0-9._]{3,60}$/.test(trimmed)) {
      return 'https://m.me/' + trimmed.slice(1);
    }
    return null;
  }

  function setScreen(view) {
    bootScreen.classList.toggle('is-hidden', view !== 'boot');
    loginGate.classList.toggle('is-hidden', view !== 'login');
    dashboardShell.classList.toggle('is-hidden', view !== 'dashboard');
  }

  function friendlyAttendanceLabel(attendance, guestCount) {
    const people = guestCount === 1 ? '1 guest' : guestCount + ' guests';
    if (attendance === 'Joyfully Accepts') return 'Coming · ' + people;
    if (attendance === 'Ceremony Only') return 'Ceremony Only · ' + people;
    if (attendance === 'Reception Only') return 'Reception Only · ' + people;
    return 'Can’t Make It';
  }

  function attendancePillClass(attendance) {
    if (attendance === 'Joyfully Accepts') return 'pill-coming';
    if (attendance === 'Regretfully Declines') return 'pill-decline';
    return 'pill-partial';
  }

  function setRsvpFilter(nextFilter) {
    state.rsvpFilter = nextFilter;
    rsvpFilterPills.forEach(function (pill) {
      pill.classList.toggle('is-active', pill.dataset.filter === nextFilter);
    });
    renderRsvpList();
  }

  function switchTab(tabName) {
    state.activeTab = tabName;
    tabButtons.forEach(function (btn) {
      const active = btn.dataset.tab === tabName;
      btn.classList.toggle('is-active', active);
      btn.setAttribute('aria-selected', active ? 'true' : 'false');
    });
    rsvpsPanel.classList.toggle('is-hidden', tabName !== 'rsvps');
    concernsPanel.classList.toggle('is-hidden', tabName !== 'concerns');
  }

  function renderDashboard() {
    const s = state.stats || {};
    kpiAttending.textContent = String(s.attendingGuests || 0);
    kpiVenueSplit.textContent =
      (s.ceremonyGuests || 0) + ' Ceremony · ' + (s.receptionGuests || 0) + ' Reception';

    kpiDeclined.textContent = String(s.declinedGuests || 0);
    const declParties = s.decliningParties || 0;
    kpiDeclinedParties.textContent = declParties === 1 ? '1 reply' : declParties + ' replies';

    kpiOverseas.textContent = String(s.overseasGuests || 0);
    const ovParties = s.overseasParties || 0;
    kpiOverseasParties.textContent = ovParties === 1 ? '1 travelling group' : ovParties + ' travelling groups';

    const openMsg = s.openConcerns || 0;
    kpiConcerns.textContent = String(openMsg);
    kpiConcernsSub.textContent = openMsg > 0
      ? (openMsg === 1 ? '1 needs attention' : openMsg + ' need attention')
      : 'All caught up';
    summaryMessageDot.classList.toggle('is-hidden', openMsg === 0);

    tabRsvpCount.textContent = String(state.rsvps.length);
    tabConcernCount.textContent = String(openMsg);
    tabConcernCount.classList.toggle('has-open', openMsg > 0);

    if (state.rsvpStatus) {
      const isOpen = Boolean(state.rsvpStatus.isOpen);
      const mode = state.rsvpStatus.mode || 'auto';
      statusDot.classList.toggle('is-closed', !isOpen);
      statusShortLabel.textContent = isOpen ? 'RSVP Open' : 'RSVP Closed';

      modeOptionCards.forEach(function (card) {
        card.classList.toggle('is-selected', card.dataset.mode === mode);
      });
    }

    state.duplicateMap = computeDuplicateMap(state.rsvps);
    const dupCount = state.duplicateMap.size;
    if (duplicatesFilterChip) {
      duplicatesFilterChip.classList.toggle('is-hidden', dupCount === 0);
      duplicatesFilterChip.textContent = dupCount > 0 ? 'Possible Duplicates (' + dupCount + ')' : 'Possible Duplicates';
    }
    if (state.rsvpFilter === 'duplicates' && dupCount === 0) {
      state.rsvpFilter = 'all';
      rsvpFilterPills.forEach(function (pill) {
        pill.classList.toggle('is-active', pill.dataset.filter === 'all');
      });
    }

    renderRsvpList();
    renderConcernList();
  }

  function renderRsvpList() {
    const q = state.searchQuery.trim().toLowerCase();
    const filter = state.rsvpFilter;

    const filtered = state.rsvps.filter(function (r) {
      if (filter === 'attending' && r.attendance === 'Regretfully Declines') return false;
      if (filter === 'Ceremony Only' && r.attendance !== 'Ceremony Only') return false;
      if (filter === 'Reception Only' && r.attendance !== 'Reception Only') return false;
      if (filter === 'Regretfully Declines' && r.attendance !== 'Regretfully Declines') return false;
      if (filter === 'overseas' && r.origin !== 'Outside Singapore') return false;
      if (filter === 'duplicates' && !state.duplicateMap.has(r.id)) return false;

      if (!q) return true;
      const haystack = [
        r.primary_name,
        Array.isArray(r.guest_names) ? r.guest_names.join(' ') : '',
        r.messenger_name,
        r.email,
        r.country,
        r.accommodation_location,
        r.accommodation_notes,
        r.admin_notes
      ].join(' ').toLowerCase();

      return haystack.includes(q);
    });

    const totalPeopleShown = filtered.reduce(function (sum, r) {
      return sum + (Number(r.guest_count) || 1);
    }, 0);

    if (rsvpListCaption) {
      if (!state.rsvps.length) {
        rsvpListCaption.textContent = '';
      } else {
        rsvpListCaption.textContent =
          'Showing ' + filtered.length + (filtered.length === 1 ? ' reply' : ' replies') +
          ' (' + totalPeopleShown + (totalPeopleShown === 1 ? ' person' : ' people') + ')';
      }
    }

    if (!filtered.length) {
      rsvpsList.innerHTML =
        '<div class="empty-state">' +
          '<p class="empty-state-title">' + (state.rsvps.length ? 'No matching guests found' : 'No replies yet') + '</p>' +
          '<p class="empty-state-sub">' +
            (state.rsvps.length
              ? 'Try clearing your search or switching to “Everyone”.'
              : 'As soon as guests reply on your invitation, they will appear right here.') +
          '</p>' +
        '</div>';
      return;
    }

    const pinIcon = '<svg class="detail-icon" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M21 10c0 7-9 13-9 13s-9-6-9-13a9 9 0 0 1 18 0z"/><circle cx="12" cy="10" r="3"/></svg>';
    const chatIcon = '<svg class="detail-icon" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M21 11.5a8.38 8.38 0 0 1-.9 3.8 8.5 8.5 0 0 1-7.6 4.7 8.38 8.38 0 0 1-3.8-.9L3 21l1.9-5.7a8.38 8.38 0 0 1-.9-3.8 8.5 8.5 0 0 1 4.7-7.6 8.38 8.38 0 0 1 3.8-.9h.5a8.48 8.48 0 0 1 8 8v.5z"/></svg>';
    const mailIcon = '<svg class="detail-icon" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><rect x="2" y="4" width="20" height="16" rx="2"/><polyline points="22,6 12,13 2,6"/></svg>';

    rsvpsList.innerHTML = filtered.map(function (r) {
      const names = Array.isArray(r.guest_names) ? r.guest_names : [r.primary_name];
      const companions = names.slice(1);
      const openConcernCount = (r.concerns || []).filter(function (c) { return c.status === 'open'; }).length;
      const duplicateNames = state.duplicateMap.get(r.id) || [];
      const isDuplicate = duplicateNames.length > 0;
      const messengerHref = parseMessengerHref(r.messenger_name);

      let travelText = 'From Singapore';
      if (r.origin === 'Outside Singapore') {
        travelText = 'Flying from ' + (r.country || 'Abroad');
        if (r.accommodation_location) {
          travelText += ' · ' + r.accommodation_location;
        } else if (r.accommodation_type) {
          travelText += ' · ' + r.accommodation_type;
        }
      }

      const messengerHtml = messengerHref
        ? '<a class="detail-link" href="' + escapeHtml(messengerHref) + '" target="_blank" rel="noopener">' + escapeHtml(r.messenger_name) + ' &nearr;</a>'
        : '<span>' + escapeHtml(r.messenger_name) + '</span>' +
          '<button type="button" class="copy-mini" data-copy="' + escapeHtml(r.messenger_name) + '">Copy</button>';

      const emailHtml = r.email
        ? '<span class="detail-item">' + mailIcon + '<span>' + escapeHtml(r.email) + '</span>' +
            (r.email_status === 'sent' ? '<span class="receipt-tag">· Receipt sent</span>' : '') +
          '</span>'
        : '';

      const notesHtml = (r.accommodation_notes || r.admin_notes)
        ? '<div class="guest-note-strip">' +
            (r.admin_notes ? '<div><strong>Your Note:</strong> ' + escapeHtml(r.admin_notes) + '</div>' : '') +
            (r.accommodation_notes ? '<div><strong>Travel Note:</strong> ' + escapeHtml(r.accommodation_notes) + '</div>' : '') +
          '</div>'
        : '';

      const duplicateNoteHtml = isDuplicate
        ? '<p class="duplicate-flag-note">Possible duplicate name: <strong>' +
            escapeHtml(duplicateNames.join(', ')) +
            '</strong> (also listed in another reply)</p>'
        : '';

      return (
        '<article class="guest-card' + (isDuplicate ? ' is-duplicate' : '') + '">' +
          '<div class="guest-card-head">' +
            '<div class="guest-name-block">' +
              '<h3 class="guest-primary-name">' + escapeHtml(r.primary_name) + '</h3>' +
              (companions.length
                ? '<p class="guest-companions">With ' + escapeHtml(companions.join(', ')) + '</p>'
                : '') +
            '</div>' +
            '<div class="guest-badges">' +
              (isDuplicate
                ? '<button type="button" class="status-pill pill-duplicate" data-filter-duplicates="true" title="Same guest name appears in another reply">Possible Duplicate</button>'
                : '') +
              (openConcernCount > 0
                ? '<button type="button" class="status-pill pill-message" data-jump-messages="true">' + openConcernCount + (openConcernCount === 1 ? ' Message' : ' Messages') + '</button>'
                : '') +
              '<span class="status-pill ' + attendancePillClass(r.attendance) + '">' +
                escapeHtml(friendlyAttendanceLabel(r.attendance, r.guest_count || names.length)) +
              '</span>' +
            '</div>' +
          '</div>' +

          '<div class="guest-details-row">' +
            '<span class="detail-item">' + pinIcon + '<span>' + escapeHtml(travelText) + '</span></span>' +
            '<span class="detail-item">' + chatIcon + messengerHtml + '</span>' +
            emailHtml +
          '</div>' +

          duplicateNoteHtml +
          notesHtml +

          '<div class="guest-card-foot">' +
            '<span>Replied ' + escapeHtml(formatFriendlyDate(r.created_at)) + '</span>' +
            '<div class="foot-actions">' +
              '<button type="button" class="btn-text-action" data-edit-rsvp="' + escapeHtml(r.id) + '">Edit / Add Note</button>' +
              '<button type="button" class="btn-text-danger" data-delete-rsvp="' + escapeHtml(r.id) + '">Remove</button>' +
            '</div>' +
          '</div>' +
        '</article>'
      );
    }).join('');
  }

  function renderConcernList() {
    const q = state.searchQuery.trim().toLowerCase();
    const filter = state.concernFilter;

    const filtered = state.concerns.filter(function (c) {
      if (filter !== 'all' && c.status !== filter) return false;
      if (!q) return true;
      const hay = [
        c.primary_name,
        Array.isArray(c.guest_names) ? c.guest_names.join(' ') : '',
        c.messenger_name,
        c.email,
        c.message,
        c.admin_note
      ].join(' ').toLowerCase();
      return hay.includes(q);
    });

    if (!filtered.length) {
      concernsList.innerHTML =
        '<div class="empty-state">' +
          '<p class="empty-state-title">' + (filter === 'open' ? 'You’re all caught up!' : 'No messages yet') + '</p>' +
          '<p class="empty-state-sub">When guests send a question or update after submitting their RSVP, it will appear here.</p>' +
        '</div>';
      return;
    }

    concernsList.innerHTML = filtered.map(function (c) {
      const isDone = c.status === 'resolved';
      const who = (Array.isArray(c.guest_names) && c.guest_names.length)
        ? c.guest_names.join(', ')
        : (c.primary_name || 'Wedding Guest');

      const contactParts = [];
      if (c.messenger_name) contactParts.push('FB: ' + c.messenger_name);
      if (c.email) contactParts.push(c.email);

      return (
        '<article class="message-card ' + (isDone ? 'is-done' : '') + '">' +
          '<div class="guest-card-head">' +
            '<div class="guest-name-block">' +
              '<h3 class="guest-primary-name">' + escapeHtml(who) + '</h3>' +
              (contactParts.length ? '<p class="guest-companions">' + escapeHtml(contactParts.join(' · ')) + '</p>' : '') +
            '</div>' +
            '<span class="status-pill ' + (isDone ? 'pill-coming' : 'pill-message') + '">' +
              (isDone ? 'Done' : 'Needs Attention') +
            '</span>' +
          '</div>' +

          '<p class="message-quote">' + escapeHtml(c.message) + '</p>' +

          '<div class="message-reply-bar">' +
            '<input type="text" class="message-note-input" data-concern-note="' + escapeHtml(c.id) + '" value="' + escapeHtml(c.admin_note || '') + '" placeholder="Add a quick note for yourself (optional)..." />' +
            '<button type="button" class="btn-stationery" data-toggle-concern="' + escapeHtml(c.id) + '" data-next-status="' + (isDone ? 'open' : 'resolved') + '">' +
              (isDone ? 'Mark Unread' : 'Mark as Done') +
            '</button>' +
            '<button type="button" class="btn-text-danger" data-delete-concern="' + escapeHtml(c.id) + '">Remove</button>' +
          '</div>' +

          '<div class="guest-card-foot">' +
            '<span>Sent ' + escapeHtml(formatFriendlyDate(c.created_at)) + '</span>' +
          '</div>' +
        '</article>'
      );
    }).join('');
  }

  async function loadDashboardData() {
    const res = await fetch('/api/admin/rsvps', { credentials: 'same-origin' });
    if (res.status === 401) {
      setScreen('login');
      return false;
    }
    const data = await res.json();
    if (!res.ok || !data.ok) {
      throw new Error(data.error || 'Could not load guestbook.');
    }

    state.stats = data.stats;
    state.rsvpStatus = data.rsvpStatus;
    state.rsvps = data.rsvps || [];
    state.concerns = data.concerns || [];
    setScreen('dashboard');
    renderDashboard();
    return true;
  }

  function syncEditTravelUI() {
    const isOutside = editOrigin.value === 'Outside Singapore';
    const isStillPlanning = editAccommodationType.value === 'Still Planning';
    editTravelFields.classList.toggle('is-hidden', !isOutside);
    const locField = editAccommodationLocation.closest('.modal-field');
    if (locField) {
      locField.classList.toggle('is-hidden', !isOutside || isStillPlanning);
    }
  }

  function openEditModal(rsvpId) {
    const r = state.rsvps.find(function (item) { return item.id === rsvpId; });
    if (!r) return;

    editRsvpId.value = r.id;
    editGuestNames.value = (Array.isArray(r.guest_names) ? r.guest_names : [r.primary_name]).join('\n');
    editAttendance.value = r.attendance || 'Joyfully Accepts';
    editMessenger.value = r.messenger_name || '';
    editEmail.value = r.email || '';
    editOrigin.value = r.origin || 'From Singapore';
    editCountry.value = r.country === 'Singapore' ? '' : (r.country || '');
    editAccommodationType.value = r.accommodation_type && r.accommodation_type !== 'N/A (Local Resident)'
      ? r.accommodation_type
      : 'Hotel';
    editAccommodationLocation.value = r.accommodation_location || '';
    editAccommodationNotes.value = r.accommodation_notes || '';
    editAdminNotes.value = r.admin_notes || '';
    syncEditTravelUI();
    editModalError.classList.add('is-hidden');
    editModalBackdrop.classList.remove('is-hidden');
  }

  function closeAllModals() {
    editModalBackdrop.classList.add('is-hidden');
    confirmModalBackdrop.classList.add('is-hidden');
    settingsModalBackdrop.classList.add('is-hidden');
    state.pendingDelete = null;
  }

  function openConfirmModal(title, copy, pending) {
    state.pendingDelete = pending;
    confirmModalTitle.textContent = title;
    confirmModalCopy.textContent = copy;
    confirmModalBackdrop.classList.remove('is-hidden');
  }

  // Clickable Summary Sheet Shortcuts
  if (summaryComingBtn) {
    summaryComingBtn.addEventListener('click', function () {
      switchTab('rsvps');
      setRsvpFilter('attending');
    });
  }
  if (summaryDeclinedBtn) {
    summaryDeclinedBtn.addEventListener('click', function () {
      switchTab('rsvps');
      setRsvpFilter('Regretfully Declines');
    });
  }
  if (summaryOverseasBtn) {
    summaryOverseasBtn.addEventListener('click', function () {
      switchTab('rsvps');
      setRsvpFilter('overseas');
    });
  }
  if (summaryMessagesBtn) {
    summaryMessagesBtn.addEventListener('click', function () {
      switchTab('concerns');
    });
  }

  // Login Gate Events
  if (togglePassBtn && passcodeInput) {
    togglePassBtn.addEventListener('click', function () {
      const showing = passcodeInput.type === 'text';
      passcodeInput.type = showing ? 'password' : 'text';
      togglePassBtn.textContent = showing ? 'Show' : 'Hide';
    });
  }

  if (loginForm) {
    loginForm.addEventListener('submit', async function (e) {
      e.preventDefault();
      loginError.classList.add('is-hidden');
      loginSubmitBtn.disabled = true;
      loginSubmitBtn.textContent = 'Opening...';

      try {
        const res = await fetch('/api/admin/login', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          credentials: 'same-origin',
          body: JSON.stringify({ passcode: passcodeInput.value })
        });
        const data = await res.json().catch(function () { return {}; });
        if (!res.ok || !data.ok) {
          loginError.textContent = data.error || 'That passcode did not match. Please try again.';
          loginError.classList.remove('is-hidden');
          return;
        }
        passcodeInput.value = '';
        await loadDashboardData();
      } catch (err) {
        loginError.textContent = err.message || 'Unable to sign in right now.';
        loginError.classList.remove('is-hidden');
      } finally {
        loginSubmitBtn.disabled = false;
        loginSubmitBtn.textContent = 'Open Guestbook';
      }
    });
  }

  if (logoutBtn) {
    logoutBtn.addEventListener('click', async function () {
      await fetch('/api/admin/logout', { method: 'POST', credentials: 'same-origin' });
      setScreen('login');
      showToast('Signed out');
    });
  }

  if (refreshBtn) {
    refreshBtn.addEventListener('click', async function () {
      try {
        await loadDashboardData();
        showToast('Guestbook refreshed');
      } catch (err) {
        showToast(err.message || 'Could not refresh');
      }
    });
  }

  // RSVP Settings Modal
  if (openSettingsBtn) {
    openSettingsBtn.addEventListener('click', function () {
      settingsModalBackdrop.classList.remove('is-hidden');
    });
  }
  if (settingsCloseBtn) {
    settingsCloseBtn.addEventListener('click', function () {
      settingsModalBackdrop.classList.add('is-hidden');
    });
  }
  modeOptionCards.forEach(function (card) {
    card.addEventListener('click', async function () {
      const nextMode = card.dataset.mode;
      try {
        const res = await fetch('/api/admin/rsvps', {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json' },
          credentials: 'same-origin',
          body: JSON.stringify({ action: 'set_rsvp_mode', mode: nextMode })
        });
        const data = await res.json();
        if (!res.ok || !data.ok) throw new Error(data.error || 'Update failed');
        state.rsvpStatus = data.rsvpStatus;
        renderDashboard();
        settingsModalBackdrop.classList.add('is-hidden');
        showToast('RSVP availability saved');
      } catch (err) {
        showToast(err.message || 'Could not update setting');
      }
    });
  });

  tabButtons.forEach(function (btn) {
    btn.addEventListener('click', function () {
      switchTab(btn.dataset.tab);
    });
  });

  if (searchInput) {
    searchInput.addEventListener('input', function () {
      state.searchQuery = searchInput.value;
      renderRsvpList();
      renderConcernList();
    });
  }

  rsvpFilterPills.forEach(function (pill) {
    pill.addEventListener('click', function () {
      setRsvpFilter(pill.dataset.filter);
    });
  });

  concernFilterPills.forEach(function (pill) {
    pill.addEventListener('click', function () {
      concernFilterPills.forEach(function (p) { p.classList.remove('is-active'); });
      pill.classList.add('is-active');
      state.concernFilter = pill.dataset.concernFilter;
      renderConcernList();
    });
  });

  // Delegated Actions on Guest List
  rsvpsList.addEventListener('click', function (e) {
    const dupPill = e.target.closest('[data-filter-duplicates]');
    if (dupPill) {
      setRsvpFilter('duplicates');
      return;
    }

    const jumpMsg = e.target.closest('[data-jump-messages]');
    if (jumpMsg) {
      switchTab('concerns');
      return;
    }

    const copyBtn = e.target.closest('[data-copy]');
    if (copyBtn) {
      const val = copyBtn.getAttribute('data-copy');
      if (navigator.clipboard) {
        navigator.clipboard.writeText(val).then(function () {
          showToast('Copied "' + val + '"');
        });
      }
      return;
    }

    const editBtn = e.target.closest('[data-edit-rsvp]');
    if (editBtn) {
      openEditModal(editBtn.getAttribute('data-edit-rsvp'));
      return;
    }

    const delBtn = e.target.closest('[data-delete-rsvp]');
    if (delBtn) {
      const id = delBtn.getAttribute('data-delete-rsvp');
      const r = state.rsvps.find(function (item) { return item.id === id; });
      openConfirmModal(
        'Remove Guest?',
        'This will permanently remove the reply from ' + (r ? r.primary_name : 'this guest') + '.',
        { type: 'rsvp', id: id }
      );
    }
  });

  // Delegated Actions on Guest Messages
  concernsList.addEventListener('click', async function (e) {
    const toggleBtn = e.target.closest('[data-toggle-concern]');
    if (toggleBtn) {
      const id = toggleBtn.getAttribute('data-toggle-concern');
      const nextStatus = toggleBtn.getAttribute('data-next-status');
      const noteInput = concernsList.querySelector('[data-concern-note="' + id + '"]');
      const adminNote = noteInput ? noteInput.value.trim() : '';

      try {
        const res = await fetch('/api/admin/rsvps', {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json' },
          credentials: 'same-origin',
          body: JSON.stringify({
            action: 'update_concern',
            id: id,
            status: nextStatus,
            adminNote: adminNote
          })
        });
        const data = await res.json();
        if (!res.ok || !data.ok) throw new Error(data.error || 'Could not update message');
        await loadDashboardData();
        showToast(nextStatus === 'resolved' ? 'Marked as done' : 'Marked as unread');
      } catch (err) {
        showToast(err.message || 'Unable to update message');
      }
      return;
    }

    const delBtn = e.target.closest('[data-delete-concern]');
    if (delBtn) {
      const id = delBtn.getAttribute('data-delete-concern');
      openConfirmModal(
        'Remove Message?',
        'Are you sure you want to permanently remove this guest message?',
        { type: 'concern', id: id }
      );
    }
  });

  if (editOrigin) editOrigin.addEventListener('change', syncEditTravelUI);
  if (editAccommodationType) editAccommodationType.addEventListener('change', syncEditTravelUI);
  if (editModalCloseBtn) editModalCloseBtn.addEventListener('click', closeAllModals);
  if (editModalCancelBtn) editModalCancelBtn.addEventListener('click', closeAllModals);

  if (deleteFromModalBtn) {
    deleteFromModalBtn.addEventListener('click', function () {
      const id = editRsvpId.value;
      editModalBackdrop.classList.add('is-hidden');
      openConfirmModal(
        'Remove Guest?',
        'This will permanently remove this RSVP from your guestbook.',
        { type: 'rsvp', id: id }
      );
    });
  }

  if (editRsvpForm) {
    editRsvpForm.addEventListener('submit', async function (e) {
      e.preventDefault();
      editModalError.classList.add('is-hidden');
      editModalSaveBtn.disabled = true;
      editModalSaveBtn.textContent = 'Saving...';

      const guestNames = editGuestNames.value
        .split('\n')
        .map(function (line) { return line.trim().slice(0, 60); })
        .filter(Boolean)
        .slice(0, 4);

      try {
        const res = await fetch('/api/admin/rsvps', {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json' },
          credentials: 'same-origin',
          body: JSON.stringify({
            action: 'update_rsvp',
            fullEdit: true,
            id: editRsvpId.value,
            guestNames: guestNames,
            attendance: editAttendance.value,
            messengerName: editMessenger.value.trim(),
            email: editEmail.value.trim(),
            origin: editOrigin.value,
            country: editOrigin.value === 'Outside Singapore' ? editCountry.value.trim() : 'Singapore',
            accommodationType: editOrigin.value === 'Outside Singapore' ? editAccommodationType.value : 'N/A (Local Resident)',
            accommodationLocation: editAccommodationLocation.value.trim(),
            accommodationNotes: editAccommodationNotes.value.trim(),
            adminNotes: editAdminNotes.value.trim()
          })
        });
        const data = await res.json();
        if (!res.ok || !data.ok) {
          editModalError.textContent = data.error || 'Could not save changes.';
          editModalError.classList.remove('is-hidden');
          return;
        }
        closeAllModals();
        await loadDashboardData();
        showToast('Changes saved');
      } catch (err) {
        editModalError.textContent = err.message || 'Connection issue while saving.';
        editModalError.classList.remove('is-hidden');
      } finally {
        editModalSaveBtn.disabled = false;
        editModalSaveBtn.textContent = 'Save Changes';
      }
    });
  }

  if (confirmCloseBtn) confirmCloseBtn.addEventListener('click', closeAllModals);
  if (confirmCancelBtn) confirmCancelBtn.addEventListener('click', closeAllModals);
  if (confirmProceedBtn) {
    confirmProceedBtn.addEventListener('click', async function () {
      if (!state.pendingDelete) return;
      const target = state.pendingDelete;
      confirmProceedBtn.disabled = true;
      try {
        const res = await fetch('/api/admin/rsvps', {
          method: 'DELETE',
          headers: { 'Content-Type': 'application/json' },
          credentials: 'same-origin',
          body: JSON.stringify(target)
        });
        const data = await res.json();
        if (!res.ok || !data.ok) throw new Error(data.error || 'Could not remove entry');
        closeAllModals();
        await loadDashboardData();
        showToast('Entry removed');
      } catch (err) {
        showToast(err.message || 'Could not remove entry');
      } finally {
        confirmProceedBtn.disabled = false;
      }
    });
  }

  // Close modals when clicking backdrop or pressing Escape
  [settingsModalBackdrop, editModalBackdrop, confirmModalBackdrop].forEach(function (backdrop) {
    if (!backdrop) return;
    backdrop.addEventListener('click', function (e) {
      if (e.target === backdrop) closeAllModals();
    });
  });

  document.addEventListener('keydown', function (e) {
    if (e.key === 'Escape') closeAllModals();
  });

  // Boot: Check active admin session
  (async function init() {
    try {
      const res = await fetch('/api/admin/login', { credentials: 'same-origin' });
      const data = await res.json();
      if (data && data.authenticated) {
        await loadDashboardData();
      } else {
        setScreen('login');
      }
    } catch (_) {
      setScreen('login');
    }
  })();
})();
