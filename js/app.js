/**
 * AVEN DIGITAL PH — Project 3: Guest & Table Seating Manager Runtime
 * Supports:
 *   - Tab 1: Guest List CRUD + Search & Filter
 *   - Tab 2: Visual Round & Long Tables + Drag-and-Drop + Mobile Tap-to-Assign
 *   - Live KPI Metrics Strip
 *   - Reception Guest Check-In Finder
 *   - Independent Google Sheet Sync (SeatingCode.gs) + Local Demo Mode
 */
(function () {
  'use strict';

  const cfg = window.SEATING_CONFIG || {};
  const STORE_KEY = 'aven_project3_seating_demo_v1';
  const $ = (id) => document.getElementById(id);

  let state = {
    guests: [],
    tables: [],
    activeTab: 'tables',
    finderMode: false,
    draggedGuestId: null,
    tapGuestId: null,
  };

  /* ---------------- UTILITIES ---------------- */
  function escapeHtml(str) {
    return String(str || '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  function getInitials(name) {
    const clean = String(name || '')
      .replace(/^(Mr\.|Mrs\.|Ms\.|Dr\.|Atty\.|Engr\.)\s+/i, '')
      .trim();
    const parts = clean.split(/\s+/).filter(Boolean);
    if (!parts.length) return '?';
    if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
    return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
  }

  let toastTimer = null;
  function showToast(msg) {
    const el = $('toast');
    if (!el) return;
    el.textContent = msg;
    el.hidden = false;
    if (toastTimer) clearTimeout(toastTimer);
    toastTimer = setTimeout(() => { el.hidden = true; }, 2600);
  }

  /* ---------------- PERSISTENCE (LOCAL DEMO + OPTIONAL LIVE GAS) ---------------- */
  function saveLocal() {
    try {
      localStorage.setItem(STORE_KEY, JSON.stringify({
        guests: state.guests,
        tables: state.tables,
      }));
    } catch (_) {}
  }

  function loadLocal() {
    try {
      const raw = localStorage.getItem(STORE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed.guests) && Array.isArray(parsed.tables)) {
          return parsed;
        }
      }
    } catch (_) {}
    return {
      guests: JSON.parse(JSON.stringify(cfg.SEED_GUESTS || [])),
      tables: JSON.parse(JSON.stringify(cfg.SEED_TABLES || [])),
    };
  }

  let activeSyncCount = 0;
  function setSyncLoading(active) {
    activeSyncCount = Math.max(0, activeSyncCount + (active ? 1 : -1));
    const loader = $('seatingSyncLoader');
    if (loader) loader.hidden = activeSyncCount === 0;
  }

  async function postToGas(action, payload) {
    const url = (cfg.GAS_SEATING_URL || '').trim();
    if (!url) return null;
    setSyncLoading(true);
    try {
      const res = await fetch(url, {
        method: 'POST',
        headers: { 'Content-Type': 'text/plain;charset=utf-8' },
        body: JSON.stringify({ action, appKey: cfg.APP_KEY || '', payload }),
      });
      return await res.json();
    } catch (err) {
      showToast('Sync warning: saved locally, check Google Sheet connection.');
      return null;
    } finally {
      setSyncLoading(false);
    }
  }

  /* ---------------- KPI METRICS ---------------- */
  function renderKPIs() {
    const totalGuests = state.guests.length;
    const seatedGuests = state.guests.filter((g) => Boolean(g.table_id)).length;
    const unassignedGuests = totalGuests - seatedGuests;
    const totalTables = state.tables.length;
    const totalCapacity = state.tables.reduce((sum, t) => sum + (Number(t.capacity) || 0), 0);
    const fillPct = totalCapacity > 0 ? Math.round((seatedGuests / totalCapacity) * 100) : 0;

    if ($('kpiTotalGuests')) $('kpiTotalGuests').textContent = String(totalGuests);
    if ($('kpiSeated')) $('kpiSeated').textContent = String(seatedGuests);
    if ($('kpiUnassigned')) $('kpiUnassigned').textContent = String(unassignedGuests);
    if ($('kpiTables')) $('kpiTables').textContent = String(totalTables);
    if ($('kpiFillRate')) $('kpiFillRate').textContent = `${fillPct}%`;
    if ($('kpiCapacityText')) $('kpiCapacityText').textContent = `${seatedGuests} / ${totalCapacity} seats`;
  }

  /* ---------------- TAB 1: GUEST LIST ---------------- */
  function renderGuestList() {
    const tbody = $('guestTableBody');
    if (!tbody) return;

    const q = ($('guestSearchInput')?.value || '').trim().toLowerCase();
    const filter = $('guestFilterSelect')?.value || 'ALL';
    const tableMap = Object.fromEntries(state.tables.map((t) => [t.table_id, t.table_name]));

    const filtered = state.guests.filter((g) => {
      if (filter === 'SEATED' && !g.table_id) return false;
      if (filter === 'UNASSIGNED' && g.table_id) return false;
      if (filter === 'CONFIRMED' && g.rsvp_status !== 'CONFIRMED') return false;
      if (filter === 'PENDING' && g.rsvp_status !== 'PENDING') return false;
      if (q) {
        const hay = `${g.full_name} ${g.group_side} ${g.dietary_or_note} ${tableMap[g.table_id] || ''}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });

    if (!filtered.length) {
      tbody.innerHTML = `<tr><td colspan="6" style="text-align:center;color:var(--muted);padding:2rem;">No matching guests found.</td></tr>`;
      return;
    }

    tbody.innerHTML = filtered
      .map((g) => {
        const tName = g.table_id ? tableMap[g.table_id] || g.table_id : '';
        const stClass =
          g.rsvp_status === 'CONFIRMED'
            ? 'status-badge--confirmed'
            : g.rsvp_status === 'DECLINED'
            ? 'status-badge--declined'
            : 'status-badge--pending';

        const mobileSub = [g.group_side, g.dietary_or_note].filter(Boolean).join(' · ');

        return `
          <tr>
            <td class="cell-name">
              <strong class="guest-name-text">${escapeHtml(g.full_name)}</strong>
              ${mobileSub ? `<span class="guest-mobile-sub">${escapeHtml(mobileSub)}</span>` : ''}
            </td>
            <td class="cell-group">${escapeHtml(g.group_side || '—')}</td>
            <td class="cell-rsvp"><span class="status-badge ${stClass}">${escapeHtml(g.rsvp_status || 'PENDING')}</span></td>
            <td class="cell-table">
              ${
                tName
                  ? `<span class="table-pill">${escapeHtml(tName)}</span>`
                  : `<span class="table-pill table-pill--empty">Unassigned</span>`
              }
            </td>
            <td class="cell-note" style="color:var(--muted)">${escapeHtml(g.dietary_or_note || '—')}</td>
            <td class="cell-actions" style="text-align:right">
              <div class="row-actions">
                <button type="button" class="btn btn--ghost btn--xs" data-edit-guest="${escapeHtml(g.guest_id)}">Edit</button>
                <button type="button" class="btn btn--ghost btn--xs" data-delete-guest="${escapeHtml(g.guest_id)}" style="color:var(--danger)">Delete</button>
              </div>
            </td>
          </tr>
        `;
      })
      .join('');

    tbody.querySelectorAll('[data-edit-guest]').forEach((btn) => {
      btn.addEventListener('click', () => openGuestModal(btn.dataset.editGuest));
    });
    tbody.querySelectorAll('[data-delete-guest]').forEach((btn) => {
      btn.addEventListener('click', () => deleteGuest(btn.dataset.deleteGuest));
    });
  }

  /* ---------------- TAB 2: TABLE ARRANGEMENT (VISUAL ROUND & LONG) ---------------- */
  function buildRoundVisualHtml(table, seated) {
    const cap = Math.max(4, Math.min(16, Number(table.capacity) || 8));
    const radius = 68;
    const cx = 84;
    const cy = 84;

    const chairs = Array.from({ length: cap }, (_, i) => {
      const angle = (2 * Math.PI * i) / cap - Math.PI / 2;
      const x = Math.round(cx + radius * Math.cos(angle) - 14);
      const y = Math.round(cy + radius * Math.sin(angle) - 14);
      const g = seated[i];
      const title = g ? `${g.full_name} (${g.group_side})` : `Seat ${i + 1} — Open`;
      return `<div class="chair-dot ${g ? 'is-filled' : ''}" style="left:${x}px;top:${y}px" title="${escapeHtml(title)}">${g ? escapeHtml(getInitials(g.full_name)) : i + 1}</div>`;
    }).join('');

    const shortCode = table.table_name.split('—')[0].trim().slice(0, 10);
    return `
      <div class="round-visual">
        <div class="round-table-top">
          <strong>${escapeHtml(shortCode)}</strong>
          <span>Round</span>
        </div>
        ${chairs}
      </div>
    `;
  }

  function buildLongVisualHtml(table, seated) {
    const cap = Math.max(4, Math.min(16, Number(table.capacity) || 8));
    const topCount = Math.ceil(cap / 2);
    const botCount = cap - topCount;

    const renderRow = (startIdx, count) =>
      Array.from({ length: count }, (_, offset) => {
        const idx = startIdx + offset;
        const g = seated[idx];
        const title = g ? `${g.full_name} (${g.group_side})` : `Seat ${idx + 1} — Open`;
        return `<div class="chair-dot ${g ? 'is-filled' : ''}" title="${escapeHtml(title)}">${g ? escapeHtml(getInitials(g.full_name)) : idx + 1}</div>`;
      }).join('');

    const shortCode = table.table_name.split('—')[0].trim().slice(0, 16);
    return `
      <div class="long-visual">
        <div class="long-chair-row">${renderRow(0, topCount)}</div>
        <div class="long-table-top">${escapeHtml(shortCode)}</div>
        <div class="long-chair-row">${renderRow(topCount, botCount)}</div>
      </div>
    `;
  }

  function renderTableArrangement() {
    const dockEl = $('unassignedGuestList');
    const gridEl = $('tablesVisualGrid');
    const q = ($('dockSearchInput')?.value || '').trim().toLowerCase();

    const unassigned = state.guests.filter((g) => !g.table_id);
    if ($('unassignedBadge')) $('unassignedBadge').textContent = String(unassigned.length);

    const visibleUnassigned = unassigned.filter((g) => {
      if (!q) return true;
      return `${g.full_name} ${g.group_side}`.toLowerCase().includes(q);
    });

    if (dockEl) {
      if (!visibleUnassigned.length) {
        dockEl.innerHTML = `<div class="empty-dock">${unassigned.length === 0 ? 'All guests are seated!' : 'No matching unassigned guests.'}</div>`;
      } else {
        dockEl.innerHTML = visibleUnassigned
          .map(
            (g) => `
            <div class="drag-guest-pill ${state.tapGuestId === g.guest_id ? 'is-selected' : ''}"
                 draggable="true" data-guest-id="${escapeHtml(g.guest_id)}">
              <div>
                <div class="drag-guest-pill__name">${escapeHtml(g.full_name)}</div>
                <small>${escapeHtml(g.group_side || 'Guest')}</small>
              </div>
              <span class="drag-grip" aria-hidden="true">&#8942;&#8942;</span>
            </div>`
          )
          .join('');

        dockEl.querySelectorAll('.drag-guest-pill').forEach((pill) => {
          const gid = pill.dataset.guestId;
          pill.addEventListener('dragstart', (e) => {
            state.draggedGuestId = gid;
            e.dataTransfer.setData('text/plain', gid);
            e.dataTransfer.effectAllowed = 'move';
          });
          pill.addEventListener('dragend', () => { state.draggedGuestId = null; });
          pill.addEventListener('click', () => selectGuestForTapAssign(gid));
        });
      }
    }

    // Update Tap-to-Assign banner
    const tapBanner = $('tapAssignBanner');
    if (tapBanner) {
      const selGuest = state.guests.find((g) => g.guest_id === state.tapGuestId);
      if (selGuest) {
        $('tapAssignName').textContent = selGuest.full_name;
        tapBanner.hidden = false;
      } else {
        tapBanner.hidden = true;
      }
    }

    // Render Visual Tables
    if (!gridEl) return;
    if (!state.tables.length) {
      gridEl.innerHTML = `<div class="empty-dock" style="grid-column:1/-1">No tables yet. Click "+ Add Table" to create your first Round or Long table.</div>`;
      return;
    }

    gridEl.innerHTML = state.tables
      .map((table) => {
        const seated = state.guests.filter((g) => g.table_id === table.table_id);
        const cap = Number(table.capacity) || 8;
        const isFull = seated.length >= cap;
        const visualHtml =
          String(table.shape).toUpperCase() === 'LONG'
            ? buildLongVisualHtml(table, seated)
            : buildRoundVisualHtml(table, seated);

        const chipsHtml = seated.length
          ? seated
              .map(
                (g) => `
                <span class="seated-chip" draggable="true" data-seated-guest="${escapeHtml(g.guest_id)}">
                  <span>${escapeHtml(g.full_name)}</span>
                  <button type="button" class="seated-chip__remove" data-unassign-guest="${escapeHtml(g.guest_id)}" aria-label="Remove ${escapeHtml(g.full_name)}">&times;</button>
                </span>`
              )
              .join('')
          : `<div class="drop-hint-text">Drop guest here${state.tapGuestId ? ' or tap table' : ''}</div>`;

        return `
          <article class="table-card ${state.tapGuestId && !isFull ? 'is-tap-ready' : ''}" data-table-id="${escapeHtml(table.table_id)}">
            <div class="table-card__head">
              <div class="table-card__name">${escapeHtml(table.table_name)}</div>
              <div class="table-card__meta">
                <span class="cap-pill ${isFull ? 'is-full' : ''}">${seated.length} / ${cap}</span>
                <button type="button" class="table-delete-btn" data-delete-table="${escapeHtml(table.table_id)}" aria-label="Delete table" title="Delete table">
                  <svg width="13" height="13" viewBox="0 0 16 16" fill="none" aria-hidden="true">
                    <path d="M3 3L13 13M13 3L3 13" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"/>
                  </svg>
                </button>
              </div>
            </div>
            ${visualHtml}
            <div class="seated-chips">${chipsHtml}</div>
          </article>
        `;
      })
      .join('');

    // Wire Drag-and-Drop, Tap-to-Assign, Unassign & Delete Table
    gridEl.querySelectorAll('.table-card').forEach((card) => {
      const tid = card.dataset.tableId;
      card.addEventListener('dragover', (e) => {
        e.preventDefault();
        card.classList.add('is-drag-over');
      });
      card.addEventListener('dragleave', () => card.classList.remove('is-drag-over'));
      card.addEventListener('drop', (e) => {
        e.preventDefault();
        card.classList.remove('is-drag-over');
        const gid = e.dataTransfer.getData('text/plain') || state.draggedGuestId;
        if (gid) assignGuestToTable(gid, tid);
      });
      card.addEventListener('click', (e) => {
        if (e.target.closest('button')) return;
        if (state.tapGuestId) {
          assignGuestToTable(state.tapGuestId, tid);
        }
      });
    });

    gridEl.querySelectorAll('[data-seated-guest]').forEach((chip) => {
      const gid = chip.dataset.seatedGuest;
      chip.addEventListener('dragstart', (e) => {
        state.draggedGuestId = gid;
        e.dataTransfer.setData('text/plain', gid);
      });
    });

    gridEl.querySelectorAll('[data-unassign-guest]').forEach((btn) => {
      btn.addEventListener('click', (e) => {
        e.stopPropagation();
        assignGuestToTable(btn.dataset.unassignGuest, '');
      });
    });

    gridEl.querySelectorAll('[data-delete-table]').forEach((btn) => {
      btn.addEventListener('click', (e) => {
        e.stopPropagation();
        deleteTable(btn.dataset.deleteTable);
      });
    });
  }

  /* ---------------- ACTIONS ---------------- */
  function selectGuestForTapAssign(guestId) {
    state.tapGuestId = state.tapGuestId === guestId ? null : guestId;
    renderTableArrangement();
  }

  function assignGuestToTable(guestId, tableId) {
    const guest = state.guests.find((g) => g.guest_id === guestId);
    if (!guest) return;

    if (tableId) {
      const table = state.tables.find((t) => t.table_id === tableId);
      if (!table) return;
      const currentCount = state.guests.filter((g) => g.table_id === tableId && g.guest_id !== guestId).length;
      if (currentCount >= Number(table.capacity)) {
        showToast(`${table.table_name} is already full (${table.capacity} seats).`);
        return;
      }
      guest.table_id = tableId;
      showToast(`Seated ${guest.full_name} at ${table.table_name}`);
    } else {
      guest.table_id = '';
      showToast(`Moved ${guest.full_name} back to Unassigned`);
    }

    state.tapGuestId = null;
    saveLocal();
    renderAll();
    postToGas('assignGuest', { guest_id: guestId, table_id: tableId });
  }

  function deleteGuest(guestId) {
    const g = state.guests.find((x) => x.guest_id === guestId);
    state.guests = state.guests.filter((x) => x.guest_id !== guestId);
    saveLocal();
    renderAll();
    if (g) showToast(`Removed ${g.full_name}`);
    postToGas('deleteGuest', { guest_id: guestId });
  }

  function deleteTable(tableId) {
    const t = state.tables.find((x) => x.table_id === tableId);
    state.tables = state.tables.filter((x) => x.table_id !== tableId);
    state.guests.forEach((g) => {
      if (g.table_id === tableId) g.table_id = '';
    });
    saveLocal();
    renderAll();
    if (t) showToast(`Deleted ${t.table_name} (guests moved to Unassigned)`);
    postToGas('deleteTable', { table_id: tableId });
  }

  /* ---------------- MODALS ---------------- */
  function openModal(id) { $(id).hidden = false; }
  function closeModal(id) { $(id).hidden = true; }

  document.querySelectorAll('[data-close-modal]').forEach((btn) => {
    btn.addEventListener('click', () => closeModal(btn.dataset.closeModal));
  });

  ['guestModal', 'tableModal'].forEach((id) => {
    $(id)?.addEventListener('click', (e) => {
      if (e.target === $(id)) closeModal(id);
    });
  });

  function openGuestModal(editId) {
    const sel = $('guestTableSelect');
    if (sel) {
      sel.innerHTML =
        `<option value="">Unassigned</option>` +
        state.tables
          .map((t) => `<option value="${escapeHtml(t.table_id)}">${escapeHtml(t.table_name)} (${t.shape})</option>`)
          .join('');
    }

    const existing = editId ? state.guests.find((g) => g.guest_id === editId) : null;
    $('guestModalTitle').textContent = existing ? 'Edit Guest' : 'Add Guest';
    $('editGuestId').value = existing ? existing.guest_id : '';
    $('guestNameInput').value = existing ? existing.full_name : '';
    $('guestGroupInput').value = existing ? existing.group_side : 'Friends';
    $('guestRsvpInput').value = existing ? existing.rsvp_status : 'CONFIRMED';
    $('guestTableSelect').value = existing ? existing.table_id || '' : '';
    $('guestNoteInput').value = existing ? existing.dietary_or_note || '' : '';
    openModal('guestModal');
    setTimeout(() => $('guestNameInput')?.focus(), 60);
  }

  $('openAddGuestBtn')?.addEventListener('click', () => openGuestModal(null));
  $('dockAddGuestBtn')?.addEventListener('click', () => openGuestModal(null));

  $('guestForm')?.addEventListener('submit', (e) => {
    e.preventDefault();
    const editId = $('editGuestId').value.trim();
    const payload = {
      full_name: $('guestNameInput').value.trim(),
      group_side: $('guestGroupInput').value,
      rsvp_status: $('guestRsvpInput').value,
      table_id: $('guestTableSelect').value,
      dietary_or_note: $('guestNoteInput').value.trim(),
    };
    if (payload.full_name.length < 2) return;

    if (editId) {
      const target = state.guests.find((g) => g.guest_id === editId);
      if (target) Object.assign(target, payload);
      showToast(`Updated ${payload.full_name}`);
      postToGas('updateGuest', { guest_id: editId, ...payload });
    } else {
      const newId = 'G-' + String(Date.now()).slice(-5);
      state.guests.push({ guest_id: newId, ...payload });
      showToast(`Added ${payload.full_name}`);
      postToGas('addGuest', payload);
    }

    saveLocal();
    closeModal('guestModal');
    renderAll();
  });

  // Add Table Modal
  $('openAddTableBtn')?.addEventListener('click', () => {
    $('tableNameInput').value = `Table ${state.tables.length + 1}`;
    openModal('tableModal');
    setTimeout(() => $('tableNameInput')?.select(), 60);
  });

  document.querySelectorAll('.shape-option').forEach((btn) => {
    btn.addEventListener('click', () => {
      document.querySelectorAll('.shape-option').forEach((b) => b.classList.remove('is-selected'));
      btn.classList.add('is-selected');
      $('tableShapeInput').value = btn.dataset.shape;
    });
  });

  $('tableForm')?.addEventListener('submit', (e) => {
    e.preventDefault();
    const payload = {
      table_name: $('tableNameInput').value.trim() || `Table ${state.tables.length + 1}`,
      shape: $('tableShapeInput').value || 'ROUND',
      capacity: Number($('tableCapacityInput').value) || 8,
      sort_order: state.tables.length + 1,
    };
    const newId = 'T-' + String(Date.now()).slice(-5);
    state.tables.push({ table_id: newId, ...payload });
    saveLocal();
    closeModal('tableModal');
    renderAll();
    showToast(`Added ${payload.table_name} (${payload.shape}, ${payload.capacity} seats)`);
    postToGas('addTable', payload);
  });

  /* ---------------- RECEPTION GUEST FINDER ---------------- */
  function renderFinderResults() {
    const box = $('finderResults');
    if (!box) return;
    const q = ($('finderSearchInput')?.value || '').trim().toLowerCase();
    if (q.length < 2) {
      box.innerHTML = `<p style="text-align:center;font-size:0.82rem;color:var(--muted)">Type at least 2 letters of your name (e.g., <em>Roberto</em>, <em>Rafael</em>, or <em>Miguel</em>).</p>`;
      return;
    }

    const matches = state.guests.filter((g) => g.full_name.toLowerCase().includes(q));
    if (!matches.length) {
      box.innerHTML = `<p style="text-align:center;font-size:0.85rem;color:var(--muted)">No guest found matching "${escapeHtml(q)}". Please check with our reception coordinator.</p>`;
      return;
    }

    box.innerHTML = matches
      .slice(0, 6)
      .map((g) => {
        const tbl = state.tables.find((t) => t.table_id === g.table_id);
        const mates = tbl
          ? state.guests
              .filter((other) => other.table_id === tbl.table_id && other.guest_id !== g.guest_id)
              .map((o) => o.full_name)
          : [];
        return `
          <article class="escort-card">
            <div class="escort-card__top">
              <div class="escort-card__name">${escapeHtml(g.full_name)}</div>
              <span class="escort-card__table">${tbl ? escapeHtml(tbl.table_name) : 'See Reception Desk'}</span>
            </div>
            <div class="escort-card__meta">
              ${escapeHtml(g.group_side || 'Guest')}${tbl ? ` · ${tbl.shape === 'LONG' ? 'Long Banquet Table' : 'Round Table'}` : ''}
            </div>
            ${
              mates.length
                ? `<div class="escort-card__mates"><strong>Seated with:</strong> ${escapeHtml(mates.join(' · '))}</div>`
                : ''
            }
          </article>
        `;
      })
      .join('');
  }

  function setFinderMode(enabled) {
    state.finderMode = enabled;
    $('plannerWorkspace').hidden = enabled;
    $('receptionFinderView').hidden = !enabled;
    $('toggleFinderBtn').textContent = enabled ? 'Back to Planner' : 'Reception Guest Finder';
    if (enabled) {
      $('finderSearchInput').value = '';
      renderFinderResults();
      setTimeout(() => $('finderSearchInput')?.focus(), 80);
    }
  }

  $('toggleFinderBtn')?.addEventListener('click', () => setFinderMode(!state.finderMode));
  $('exitFinderBtn')?.addEventListener('click', () => setFinderMode(false));
  $('finderSearchInput')?.addEventListener('input', renderFinderResults);

  /* ---------------- TAB SWITCHING & FILTERS ---------------- */
  function setActiveTab(tab) {
    state.activeTab = tab;
    if (state.finderMode) setFinderMode(false);
    $('tabPanelGuests').hidden = tab !== 'guests';
    $('tabPanelTables').hidden = tab !== 'tables';
    document.querySelectorAll('[data-tab]').forEach((btn) => {
      const active = btn.dataset.tab === tab;
      btn.classList.toggle('is-active', active);
      btn.setAttribute('aria-selected', String(active));
    });
  }

  document.querySelectorAll('[data-tab]').forEach((btn) => {
    btn.addEventListener('click', () => setActiveTab(btn.dataset.tab));
  });

  $('guestSearchInput')?.addEventListener('input', renderGuestList);
  $('guestFilterSelect')?.addEventListener('change', renderGuestList);
  $('dockSearchInput')?.addEventListener('input', renderTableArrangement);
  $('cancelTapAssignBtn')?.addEventListener('click', () => {
    state.tapGuestId = null;
    renderTableArrangement();
  });

  $('resetDemoBtn')?.addEventListener('click', () => {
    localStorage.removeItem(STORE_KEY);
    const fresh = loadLocal();
    state.guests = fresh.guests;
    state.tables = fresh.tables;
    state.tapGuestId = null;
    renderAll();
    showToast('Reset demo data to initial sample.');
  });

  function renderAll() {
    renderKPIs();
    renderGuestList();
    renderTableArrangement();
  }

  /* ---------------- BOOT ---------------- */
  async function init() {
    if ($('mainWebsiteLink') && cfg.MAIN_WEBSITE_URL) $('mainWebsiteLink').href = cfg.MAIN_WEBSITE_URL;
    if ($('bannerMainWebsiteLink') && cfg.MAIN_WEBSITE_URL) $('bannerMainWebsiteLink').href = cfg.MAIN_WEBSITE_URL;
    if ($('bannerOtherDemosLink') && cfg.WEDDING_DEMOS_URL) $('bannerOtherDemosLink').href = cfg.WEDDING_DEMOS_URL;
    if ($('openSheetLink') && cfg.DEMO_SHEET_URL) $('openSheetLink').href = cfg.DEMO_SHEET_URL;
    if ($('eventTitle') && cfg.EVENT_TITLE) $('eventTitle').textContent = cfg.EVENT_TITLE;
    if ($('eventSubtitle') && cfg.EVENT_SUBTITLE) $('eventSubtitle').textContent = cfg.EVENT_SUBTITLE;

    const gasUrl = (cfg.GAS_SEATING_URL || '').trim();
    if (gasUrl) {
      setSyncLoading(true);
      try {
        const u = new URL(gasUrl);
        u.searchParams.set('appKey', cfg.APP_KEY || '');
        const res = await fetch(u.toString());
        const json = await res.json();
        if (json.ok && Array.isArray(json.guests) && Array.isArray(json.tables)) {
          state.guests = json.guests;
          state.tables = json.tables;
          const pill = $('syncStatusPill');
          if (pill) {
            pill.textContent = 'Google Sheets Live';
            pill.classList.add('is-live');
          }
          renderAll();
          return;
        }
      } catch (_) {
      } finally {
        setSyncLoading(false);
      }
    }

    const local = loadLocal();
    state.guests = local.guests;
    state.tables = local.tables;
    renderAll();
  }

  init();
})();
