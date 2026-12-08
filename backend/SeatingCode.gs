/**
 * ============================================================================
 * AVEN DIGITAL PH — Project 3: Guest & Table Seating Manager (Apps Script)
 * ============================================================================
 * Independent Google Sheet: Demo_Guest_Table_Seating
 * Sheet URL: https://docs.google.com/spreadsheets/d/1gcMyIsiap-BFhdqdeE6y4_W5g9uYfpPeYIcAVSx2pLo/edit
 *
 * HOW TO DEPLOY (1 minute):
 * 1. Open script.google.com under eronwah0028@gmail.com -> New project
 * 2. Paste this entire file and Save
 * 3. Deploy -> New deployment -> Web app (Execute as: Me, Access: Anyone)
 * 4. Copy the Web App URL and paste it into js/seating-config.js (GAS_SEATING_URL)
 */

const SEATING_CONFIG = {
  SHEET_ID: '1gcMyIsiap-BFhdqdeE6y4_W5g9uYfpPeYIcAVSx2pLo',
  GUESTS_TAB: 'Guests',
  TABLES_TAB: 'Tables',
  APP_KEY: 'aven-digital-ph-2026-key',
};

function doGet(e) {
  try {
    const params = (e && e.parameter) || {};
    if (SEATING_CONFIG.APP_KEY && params.appKey !== SEATING_CONFIG.APP_KEY) {
      return jsonOut_({ ok: false, error: 'Unauthorized appKey.' });
    }
    const ss = SpreadsheetApp.openById(SEATING_CONFIG.SHEET_ID);
    return jsonOut_({
      ok: true,
      guests: readTab_(ss, SEATING_CONFIG.GUESTS_TAB),
      tables: readTab_(ss, SEATING_CONFIG.TABLES_TAB),
    });
  } catch (err) {
    return jsonOut_({ ok: false, error: err.message || 'Server error.' });
  }
}

function doPost(e) {
  const lock = LockService.getScriptLock();
  try {
    const body = JSON.parse((e && e.postData && e.postData.contents) || '{}');
    if (SEATING_CONFIG.APP_KEY && body.appKey !== SEATING_CONFIG.APP_KEY) {
      return jsonOut_({ ok: false, error: 'Unauthorized appKey.' });
    }

    lock.waitLock(20000);
    const ss = SpreadsheetApp.openById(SEATING_CONFIG.SHEET_ID);
    const action = String(body.action || '').trim();
    const p = body.payload || {};

    if (action === 'addGuest') {
      const sh = ss.getSheetByName(SEATING_CONFIG.GUESTS_TAB);
      const id = 'G-' + String(Date.now()).slice(-6);
      sh.appendRow([
        id,
        String(p.full_name || '').trim(),
        String(p.group_side || 'Friends').trim(),
        String(p.rsvp_status || 'CONFIRMED').trim().toUpperCase(),
        String(p.dietary_or_note || '').trim(),
        String(p.table_id || '').trim(),
      ]);
      return jsonOut_({ ok: true, guest_id: id });
    }

    if (action === 'updateGuest') {
      const sh = ss.getSheetByName(SEATING_CONFIG.GUESTS_TAB);
      const rowIdx = findRowById_(sh, p.guest_id);
      if (rowIdx === -1) return jsonOut_({ ok: false, error: 'Guest not found.' });
      sh.getRange(rowIdx, 2, 1, 5).setValues([[
        String(p.full_name || '').trim(),
        String(p.group_side || 'Friends').trim(),
        String(p.rsvp_status || 'CONFIRMED').trim().toUpperCase(),
        String(p.dietary_or_note || '').trim(),
        String(p.table_id || '').trim(),
      ]]);
      return jsonOut_({ ok: true });
    }

    if (action === 'deleteGuest') {
      const sh = ss.getSheetByName(SEATING_CONFIG.GUESTS_TAB);
      const rowIdx = findRowById_(sh, p.guest_id);
      if (rowIdx !== -1) sh.deleteRow(rowIdx);
      return jsonOut_({ ok: true });
    }

    if (action === 'assignGuest') {
      const sh = ss.getSheetByName(SEATING_CONFIG.GUESTS_TAB);
      const rowIdx = findRowById_(sh, p.guest_id);
      if (rowIdx === -1) return jsonOut_({ ok: false, error: 'Guest not found.' });
      sh.getRange(rowIdx, 6).setValue(String(p.table_id || '').trim());
      return jsonOut_({ ok: true });
    }

    if (action === 'addTable') {
      const sh = ss.getSheetByName(SEATING_CONFIG.TABLES_TAB);
      const id = 'T-' + String(Date.now()).slice(-6);
      const sortOrder = Math.max(1, sh.getLastRow());
      sh.appendRow([
        id,
        String(p.table_name || 'New Table').trim(),
        String(p.shape || 'ROUND').trim().toUpperCase(),
        String(Number(p.capacity) || 8),
        String(sortOrder),
      ]);
      return jsonOut_({ ok: true, table_id: id });
    }

    if (action === 'deleteTable') {
      const tSh = ss.getSheetByName(SEATING_CONFIG.TABLES_TAB);
      const gSh = ss.getSheetByName(SEATING_CONFIG.GUESTS_TAB);
      const tRow = findRowById_(tSh, p.table_id);
      if (tRow !== -1) tSh.deleteRow(tRow);
      // Unassign any guests seated at this deleted table
      const gVals = gSh.getDataRange().getValues();
      for (let i = 1; i < gVals.length; i++) {
        if (String(gVals[i][5] || '').trim() === String(p.table_id || '').trim()) {
          gSh.getRange(i + 1, 6).setValue('');
        }
      }
      return jsonOut_({ ok: true });
    }

    return jsonOut_({ ok: false, error: 'Unsupported action: ' + action });
  } catch (err) {
    return jsonOut_({ ok: false, error: err.message || 'Server error.' });
  } finally {
    try { lock.releaseLock(); } catch (_) {}
  }
}

function readTab_(ss, tabName) {
  const sh = ss.getSheetByName(tabName);
  if (!sh) return [];
  const vals = sh.getDataRange().getValues();
  if (vals.length < 2) return [];
  const headers = vals[0].map((h) => String(h).trim().toLowerCase());
  const out = [];
  for (let i = 1; i < vals.length; i++) {
    if (!vals[i].some((c) => String(c || '').trim() !== '')) continue;
    const obj = {};
    headers.forEach((h, idx) => { obj[h] = String(vals[i][idx] || '').trim(); });
    out.push(obj);
  }
  return out;
}

function findRowById_(sh, id) {
  const vals = sh.getDataRange().getValues();
  const target = String(id || '').trim();
  for (let i = 1; i < vals.length; i++) {
    if (String(vals[i][0] || '').trim() === target) return i + 1;
  }
  return -1;
}

function jsonOut_(data) {
  return ContentService.createTextOutput(JSON.stringify(data)).setMimeType(
    ContentService.MimeType.JSON
  );
}
