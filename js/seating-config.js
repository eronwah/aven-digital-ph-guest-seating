/**
 * AVEN DIGITAL PH — Project 3: Guest & Table Seating Manager Configuration
 * Independent Demo Google Sheet:
 * https://docs.google.com/spreadsheets/d/1gcMyIsiap-BFhdqdeE6y4_W5g9uYfpPeYIcAVSx2pLo/edit
 */
(function () {
  const host = window.location.hostname || '';
  const isLocal =
    host === 'localhost' ||
    host === '127.0.0.1' ||
    host.startsWith('192.168.') ||
    window.location.protocol === 'file:';

  window.SEATING_CONFIG = {
    EVENT_TITLE: 'Juan & Maria — Reception Seating Plan',
    EVENT_SUBTITLE: 'The Glass Garden, Pasig · June 15, 2027',
    MAIN_WEBSITE_URL: isLocal
      ? '../Project-1-Main-Website/index.html'
      : 'https://aven-digital-ph-website.vercel.app/',
    WEDDING_DEMOS_URL: isLocal
      ? '../Project-2-Wedding-Invitations/index.html'
      : 'https://aven-digital-ph-wedding-demos.vercel.app/',
    DEMO_SHEET_URL:
      'https://docs.google.com/spreadsheets/d/1gcMyIsiap-BFhdqdeE6y4_W5g9uYfpPeYIcAVSx2pLo/edit',

    // Paste your deployed SeatingCode.gs Web App URL here for live 2-way Google Sheets sync.
    // Leave blank to run in instant Local Demo Mode (saved in browser localStorage).
    GAS_SEATING_URL: '',
    APP_KEY: 'aven-digital-ph-2026-key',

    SEED_TABLES: [
      { table_id: 'T-001', table_name: 'VIP Presidential', shape: 'LONG', capacity: 8, sort_order: 1 },
      { table_id: 'T-002', table_name: 'Table 1 — Principal Sponsors', shape: 'ROUND', capacity: 8, sort_order: 2 },
      { table_id: 'T-003', table_name: 'Table 2 — Wedding Party', shape: 'ROUND', capacity: 8, sort_order: 3 },
      { table_id: 'T-004', table_name: 'Table 3 — Friends & Guests', shape: 'ROUND', capacity: 8, sort_order: 4 },
    ],

    SEED_GUESTS: [
      { guest_id: 'G-001', full_name: 'Mr. Roberto Dela Cruz', group_side: "Groom's Family", rsvp_status: 'CONFIRMED', dietary_or_note: "Groom's Father", table_id: 'T-001' },
      { guest_id: 'G-002', full_name: 'Mrs. Elena Dela Cruz', group_side: "Groom's Family", rsvp_status: 'CONFIRMED', dietary_or_note: "Groom's Mother", table_id: 'T-001' },
      { guest_id: 'G-003', full_name: 'Mr. Antonio Santos', group_side: "Bride's Family", rsvp_status: 'CONFIRMED', dietary_or_note: "Bride's Father", table_id: 'T-001' },
      { guest_id: 'G-004', full_name: 'Mrs. Rosario Santos', group_side: "Bride's Family", rsvp_status: 'CONFIRMED', dietary_or_note: "Bride's Mother", table_id: 'T-001' },
      { guest_id: 'G-005', full_name: 'Atty. Rafael Mendoza', group_side: 'Principal Sponsors', rsvp_status: 'CONFIRMED', dietary_or_note: 'No seafood', table_id: 'T-002' },
      { guest_id: 'G-006', full_name: 'Dr. Clarissa Mendoza', group_side: 'Principal Sponsors', rsvp_status: 'CONFIRMED', dietary_or_note: 'Principal Sponsor', table_id: 'T-002' },
      { guest_id: 'G-007', full_name: 'Engr. Eduardo Villanueva', group_side: 'Principal Sponsors', rsvp_status: 'CONFIRMED', dietary_or_note: 'Principal Sponsor', table_id: 'T-002' },
      { guest_id: 'G-008', full_name: 'Mrs. Teresa Villanueva', group_side: 'Principal Sponsors', rsvp_status: 'CONFIRMED', dietary_or_note: 'Principal Sponsor', table_id: 'T-002' },
      { guest_id: 'G-009', full_name: 'Miguel Dela Cruz', group_side: 'Entourage', rsvp_status: 'CONFIRMED', dietary_or_note: 'Best Man', table_id: 'T-003' },
      { guest_id: 'G-010', full_name: 'Sofia Isabel Santos', group_side: 'Entourage', rsvp_status: 'CONFIRMED', dietary_or_note: 'Maid of Honor', table_id: 'T-003' },
      { guest_id: 'G-011', full_name: 'Daniel Cruz', group_side: 'Secondary Sponsors', rsvp_status: 'CONFIRMED', dietary_or_note: 'Candle Sponsor', table_id: 'T-003' },
      { guest_id: 'G-012', full_name: 'Paolo Reyes', group_side: 'Entourage', rsvp_status: 'CONFIRMED', dietary_or_note: 'Groomsman', table_id: '' },
      { guest_id: 'G-013', full_name: 'Camille Grace Tan', group_side: 'Entourage', rsvp_status: 'CONFIRMED', dietary_or_note: 'Bridesmaid', table_id: '' },
      { guest_id: 'G-014', full_name: 'Marco Antonio Lim', group_side: 'Friends', rsvp_status: 'CONFIRMED', dietary_or_note: 'College Friend', table_id: '' },
      { guest_id: 'G-015', full_name: 'Patricia Anne Aquino', group_side: 'Entourage', rsvp_status: 'CONFIRMED', dietary_or_note: 'Vegetarian', table_id: '' },
      { guest_id: 'G-016', full_name: 'Rafael Torres', group_side: 'Friends', rsvp_status: 'PENDING', dietary_or_note: 'Plus-one pending', table_id: '' },
    ],
  };
})();
