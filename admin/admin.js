(function () {
  const bootScreen = document.getElementById('bootScreen');
  const loginGate = document.getElementById('loginGate');
  const dashboardShell = document.getElementById('dashboardShell');

  const loginForm = document.getElementById('loginForm');
  const passcodeInput = document.getElementById('passcodeInput');
  const togglePassBtn = document.getElementById('togglePassBtn');
  const loginError = document.getElementById('loginError');
  const loginSubmitBtn = document.getElementById('loginSubmitBtn');

  const rsvpModeSelect = document.getElementById('rsvpModeSelect');
  const refreshBtn = document.getElementById('refreshBtn');
  const logoutBtn = document.getElementById('logoutBtn');
  const statusDot = document.getElementById('statusDot');
  const statusText = document.getElementById('statusText');

  const kpiAttending = document.getElementById('kpiAttending');
  const kpiParties = document.getElementById('kpiParties');
  const kpiCeremony = document.getElementById('kpiCeremony');
  const kpiReception = document.getElementById('kpiReception');
  const kpiOverseas = document.getElementById('kpiOverseas');
  const kpiOverseasParties = document.getElementById('kpiOverseasParties');
  const kpiDeclined = document.getElementById('kpiDeclined');
  const kpiDeclinedParties = document.getElementById('kpiDeclinedParties');
  const kpiConcerns = document.getElementById('kpiConcerns');
  const kpiConcernsBtn = document.getElementById('kpiConcernsBtn');

  const tabRsvpCount = document.getElementById('tabRsvpCount');
  const tabConcernCount = document.getElementById('tabConcernCount');
  const tabButtons = document.querySelectorAll('.tab-btn');
  const rsvpsPanel = document.getElementById('rsvpsPanel');
  const concernsPanel = document.getElementById('concernsPanel');
  const searchInput = document.getElementById('searchInput');

  const rsvpFilterPills = document.querySelectorAll('#rsvpFilterPills .filter-pill');
  const concernFilterPills = document.querySelectorAll('#concernFilterPills .filter-pill');
  const rsvpsList = document.getElementById('rsvpsList');
  const concernsList = document.getElementById('concernsList');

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
    pendingDelete: null
  };

  let toastTimer = null;

  function showToast(msg) {
    if (!toastEl) return;
    toastEl.textContent = msg;
    toastEl.classList.remove('is-hidden');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () {
      toastEl.classList.add('is-hidden');
    }, 2800);
  }

  function escapeHtml(str) {
    return String(str == null ? '' : str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function formatSgt(isoString) {
    if (!isoString) return '';
    try {
      return new Date(isoString).toLocaleString('en-SG', {
        timeZone: 'Asia/Singapore',
        year: 'numeric',
        month: 'short',
        day: 'numeric',
        hour: '2-digit',
        minute: '2-digit'
      }) + ' SGT';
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

  function attendanceBadgeClass(att) {
    if (att === 'Joyfully Accepts') return 'badge-accept';
    if (att === 'Regretfully Declines') return 'badge-decline';
    return 'badge-partial';
  }

  function renderDashboard() {
    const s = state.stats || {};
    kpiAttending.textContent = String(s.attendingGuests || 0);
    kpiParties.textContent = (s.attendingParties || 0) + ' attending parties (' + (s.totalParties || 0) + ' total)';
    kpiCeremony.textContent = String(s.ceremonyGuests || 0);
    kpiReception.textContent = String(s.receptionGuests || 0);
    kpiOverseas.textContent = String(s.overseasGuests || 0);
    kpiOverseasParties.textContent = (s.overseasParties || 0) + ' overseas parties';
    kpiDeclined.textContent = String(s.declinedGuests || 0);
    kpiDeclinedParties.textContent = (s.decliningParties || 0) + ' declined parties';
    kpiConcerns.textContent = String(s.openConcerns || 0);

    tabRsvpCount.textContent = String(state.rsvps.length);
    tabConcernCount.textContent = String(s.openConcerns || 0);
    tabConcernCount.classList.toggle('has-open', (s.openConcerns || 0) > 0);

    if (state.rsvpStatus) {
      rsvpModeSelect.value = state.rsvpStatus.mode || 'auto';
      const isOpen = Boolean(state.rsvpStatus.isOpen);
      statusDot.classList.toggle('is-closed', !isOpen);
      if (state.rsvpStatus.mode === 'force_open') {
        statusText.textContent = 'RSVP Form is Manually Open (override active)';
      } else if (state.rsvpStatus.mode === 'force_closed') {
        statusText.textContent = 'RSVP Form is Manually Closed (guests see closure notice)';
      } else {
        statusText.textContent = isOpen
          ? 'RSVP Form is Open (Auto-closes 28 February 2027, 11:59 PM SGT)'
          : 'RSVP Form is Closed (Deadline passed)';
      }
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
      if (filter === 'concerns') {
        const hasOpen = (r.concerns || []).some(function (c) { return c.status === 'open'; });
        if (!hasOpen) return false;
      }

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

    if (!filtered.length) {
      rsvpsList.innerHTML = '<div class="empty-state">No RSVP entries match your current filter.</div>';
      return;
    }

    rsvpsList.innerHTML = filtered.map(function (r) {
      const names = Array.isArray(r.guest_names) ? r.guest_names : [r.primary_name];
      const openConcernCount = (r.concerns || []).filter(function (c) { return c.status === 'open'; }).length;
      const messengerHref = parseMessengerHref(r.messenger_name);

      let emailBadge = '<span class="badge badge-email-none">No email provided</span>';
      if (r.email) {
        emailBadge = r.email_status === 'sent'
          ? '<span class="badge badge-email-sent">Receipt Sent</span>'
          : '<span class="badge badge-email-failed">Saved (Receipt Not Sent)</span>';
      }

      const travelSummary = r.origin === 'Outside Singapore'
        ? escapeHtml(r.country || 'Outside SG') + ' &bull; ' + escapeHtml(r.accommodation_type || '') +
          (r.accommodation_location ? ' (' + escapeHtml(r.accommodation_location) + ')' : '')
        : 'Singapore Resident';

      const chipsHtml = names.map(function (n) {
        return '<span class="guest-chip">' + escapeHtml(n) + '</span>';
      }).join('');

      const messengerHtml = messengerHref
        ? '<a class="contact-link" href="' + escapeHtml(messengerHref) + '" target="_blank" rel="noopener">' + escapeHtml(r.messenger_name) + ' &nearr;</a>'
        : '<span>' + escapeHtml(r.messenger_name) + '</span>' +
          '<button type="button" class="copy-inline-btn" data-copy="' + escapeHtml(r.messenger_name) + '">Copy</button>';

      const notesHtml = (r.accommodation_notes || r.admin_notes)
        ? '<div class="rsvp-notes-box">' +
            (r.accommodation_notes ? '<div><strong>Travel Notes:</strong> ' + escapeHtml(r.accommodation_notes) + '</div>' : '') +
            (r.admin_notes ? '<div><strong>Couple Note:</strong> ' + escapeHtml(r.admin_notes) + '</div>' : '') +
          '</div>'
        : '';

      return (
        '<article class="rsvp-card">' +
          '<div class="rsvp-card-top">' +
            '<div class="rsvp-party-title">' +
              '<h3 class="rsvp-primary-name">' + escapeHtml(r.primary_name) + '</h3>' +
              '<span class="party-count-badge">' + escapeHtml(r.guest_count) + ' ' + (r.guest_count === 1 ? 'Guest' : 'Guests') + '</span>' +
              (openConcernCount > 0 ? '<span class="badge badge-concern">' + openConcernCount + ' Open Concern</span>' : '') +
            '</div>' +
            '<span class="badge ' + attendanceBadgeClass(r.attendance) + '">' + escapeHtml(r.attendance) + '</span>' +
          '</div>' +
          '<div class="rsvp-guest-chips">' + chipsHtml + '</div>' +
          '<div class="rsvp-meta-grid">' +
            '<div><span class="meta-label">Facebook / Messenger</span>' + messengerHtml + '</div>' +
            '<div><span class="meta-label">Email &amp; Receipt</span>' +
              (r.email ? '<div>' + escapeHtml(r.email) + '</div>' : '') + emailBadge +
            '</div>' +
            '<div><span class="meta-label">Origin &amp; Stay</span><span>' + travelSummary + '</span></div>' +
          '</div>' +
          notesHtml +
          '<div class="rsvp-card-footer">' +
            '<span>Submitted ' + escapeHtml(formatSgt(r.created_at)) + '</span>' +
            '<div class="card-actions">' +
              '<button type="button" class="btn-secondary btn-xs" data-edit-rsvp="' + escapeHtml(r.id) + '">Edit / Notes</button>' +
              '<button type="button" class="btn-danger-outline btn-xs" data-delete-rsvp="' + escapeHtml(r.id) + '">Delete</button>' +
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
      concernsList.innerHTML = '<div class="empty-state">No concerns in this view.</div>';
      return;
    }

    concernsList.innerHTML = filtered.map(function (c) {
      const isResolved = c.status === 'resolved';
      const who = (Array.isArray(c.guest_names) && c.guest_names.length)
        ? c.guest_names.join(', ')
        : (c.primary_name || 'Guest');

      return (
        '<article class="concern-card ' + (isResolved ? 'is-resolved' : '') + '">' +
          '<div class="rsvp-card-top">' +
            '<div class="rsvp-party-title">' +
              '<h3 class="rsvp-primary-name">' + escapeHtml(who) + '</h3>' +
              '<span class="badge ' + (isResolved ? 'badge-accept' : 'badge-concern') + '">' +
                (isResolved ? 'Resolved' : 'Open Concern') +
              '</span>' +
            '</div>' +
            '<span class="party-count-badge">' + escapeHtml(formatSgt(c.created_at)) + '</span>' +
          '</div>' +
          '<div class="rsvp-meta-grid">' +
            '<div><span class="meta-label">Messenger</span>' + escapeHtml(c.messenger_name || 'Not specified') + '</div>' +
            '<div><span class="meta-label">Email</span>' + escapeHtml(c.email || 'Not specified') + '</div>' +
            '<div><span class="meta-label">Linked RSVP</span>' + (c.rsvp_id ? 'Matched' : 'Standalone') + '</div>' +
          '</div>' +
          '<p class="concern-msg">' + escapeHtml(c.message) + '</p>' +
          '<div class="concern-admin-row">' +
            '<input type="text" class="concern-note-input" data-concern-note="' + escapeHtml(c.id) + '" value="' + escapeHtml(c.admin_note || '') + '" placeholder="Add internal note (e.g. Updated table / Messaged on FB)..." />' +
            '<button type="button" class="btn-secondary btn-xs" data-toggle-concern="' + escapeHtml(c.id) + '" data-next-status="' + (isResolved ? 'open' : 'resolved') + '">' +
              (isResolved ? 'Reopen' : 'Mark Resolved') +
            '</button>' +
            '<button type="button" class="btn-danger-outline btn-xs" data-delete-concern="' + escapeHtml(c.id) + '">Delete</button>' +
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
      throw new Error(data.error || 'Failed to load dashboard data.');
    }

    state.stats = data.stats;
    state.rsvpStatus = data.rsvpStatus;
    state.rsvps = data.rsvps || [];
    state.concerns = data.concerns || [];
    setScreen('dashboard');
    renderDashboard();
    return true;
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

  function syncEditTravelUI() {
    const isOutside = editOrigin.value === 'Outside Singapore';
    const isStillPlanning = editAccommodationType.value === 'Still Planning';
    editTravelFields.classList.toggle('is-hidden', !isOutside);
    const locField = editAccommodationLocation.closest('.modal-field');
    if (locField) {
      locField.classList.toggle('is-hidden', !isOutside || isStillPlanning);
    }
  }

  function closeEditModal() {
    editModalBackdrop.classList.add('is-hidden');
  }

  function openConfirmModal(title, copy, pending) {
    state.pendingDelete = pending;
    confirmModalTitle.textContent = title;
    confirmModalCopy.textContent = copy;
    confirmModalBackdrop.classList.remove('is-hidden');
  }

  function closeConfirmModal() {
    state.pendingDelete = null;
    confirmModalBackdrop.classList.add('is-hidden');
  }

  // Event Bindings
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
      loginSubmitBtn.textContent = 'Signing In...';

      try {
        const res = await fetch('/api/admin/login', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          credentials: 'same-origin',
          body: JSON.stringify({ passcode: passcodeInput.value })
        });
        const data = await res.json().catch(function () { return {}; });
        if (!res.ok || !data.ok) {
          loginError.textContent = data.error || 'Incorrect passcode.';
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
        loginSubmitBtn.textContent = 'Unlock Dashboard';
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
        showToast('Ledger refreshed');
      } catch (err) {
        showToast(err.message || 'Refresh failed');
      }
    });
  }

  if (rsvpModeSelect) {
    rsvpModeSelect.addEventListener('change', async function () {
      const nextMode = rsvpModeSelect.value;
      try {
        const res = await fetch('/api/admin/rsvps', {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json' },
          credentials: 'same-origin',
          body: JSON.stringify({ action: 'set_rsvp_mode', mode: nextMode })
        });
        const data = await res.json();
        if (!res.ok || !data.ok) throw new Error(data.error || 'Failed to update mode');
        state.rsvpStatus = data.rsvpStatus;
        renderDashboard();
        showToast('RSVP availability updated');
      } catch (err) {
        showToast(err.message || 'Failed to update status');
      }
    });
  }

  if (kpiConcernsBtn) {
    kpiConcernsBtn.addEventListener('click', function () {
      switchTab('concerns');
    });
  }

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
      rsvpFilterPills.forEach(function (p) { p.classList.remove('is-active'); });
      pill.classList.add('is-active');
      state.rsvpFilter = pill.dataset.filter;
      renderRsvpList();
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

  // Delegated Actions on RSVP List
  rsvpsList.addEventListener('click', function (e) {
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
        'Delete RSVP Entry?',
        'Permanently remove the RSVP for ' + (r ? r.primary_name : 'this party') + '? This cannot be undone.',
        { type: 'rsvp', id: id }
      );
    }
  });

  // Delegated Actions on Concerns List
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
        if (!res.ok || !data.ok) throw new Error(data.error || 'Update failed');
        await loadDashboardData();
        showToast(nextStatus === 'resolved' ? 'Marked as resolved' : 'Reopened concern');
      } catch (err) {
        showToast(err.message || 'Unable to update concern');
      }
      return;
    }

    const delBtn = e.target.closest('[data-delete-concern]');
    if (delBtn) {
      const id = delBtn.getAttribute('data-delete-concern');
      openConfirmModal(
        'Delete Concern Message?',
        'Permanently delete this guest concern message? This cannot be undone.',
        { type: 'concern', id: id }
      );
    }
  });

  if (editOrigin) {
    editOrigin.addEventListener('change', syncEditTravelUI);
  }

  if (editAccommodationType) {
    editAccommodationType.addEventListener('change', syncEditTravelUI);
  }

  if (editModalCloseBtn) editModalCloseBtn.addEventListener('click', closeEditModal);
  if (editModalCancelBtn) editModalCancelBtn.addEventListener('click', closeEditModal);

  if (deleteFromModalBtn) {
    deleteFromModalBtn.addEventListener('click', function () {
      const id = editRsvpId.value;
      closeEditModal();
      openConfirmModal(
        'Delete RSVP Entry?',
        'Permanently delete this RSVP entry? This cannot be undone.',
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
        closeEditModal();
        await loadDashboardData();
        showToast('Changes saved');
      } catch (err) {
        editModalError.textContent = err.message || 'Network error while saving.';
        editModalError.classList.remove('is-hidden');
      } finally {
        editModalSaveBtn.disabled = false;
        editModalSaveBtn.textContent = 'Save Changes';
      }
    });
  }

  if (confirmCloseBtn) confirmCloseBtn.addEventListener('click', closeConfirmModal);
  if (confirmCancelBtn) confirmCancelBtn.addEventListener('click', closeConfirmModal);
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
        if (!res.ok || !data.ok) throw new Error(data.error || 'Delete failed');
        closeConfirmModal();
        await loadDashboardData();
        showToast('Entry deleted');
      } catch (err) {
        showToast(err.message || 'Failed to delete entry');
      } finally {
        confirmProceedBtn.disabled = false;
      }
    });
  }

  document.addEventListener('keydown', function (e) {
    if (e.key === 'Escape') {
      closeEditModal();
      closeConfirmModal();
    }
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
