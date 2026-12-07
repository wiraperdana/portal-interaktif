// Komponen Navigasi Soal bergaya SCeLE (Moodle), dipakai bersama oleh Bank soal, Simulasi, dan Rapor.
// Desktop: panel nomor menempel di kanan (~240 px). HP: bilah ringkas di bawah yang membuka lembar nomor.
// Status selalu memakai bentuk/ikon dan warna (kosong, dijawab, ditandai ragu, aktif, benar, salah).
(() => {
'use strict';
const CORE = (window.PORTAL_CORE = window.PORTAL_CORE || {});
const { esc } = CORE;

let activeKbHandler = null;

function setKeyboardHandler(fn) {
  if (activeKbHandler) document.removeEventListener('keydown', activeKbHandler);
  activeKbHandler = fn || null;
  if (activeKbHandler) document.addEventListener('keydown', activeKbHandler);
}

// statusOf(item, idx) mengembalikan { answered, flagged, state: 'empty'|'answered'|'right'|'wrong' }
// groupOf(item, idx) mengembalikan judul grup, misalnya "Topik 11" atau "Bagian A · Pilihan Ganda"
function renderQNavHTML({ items, current, statusOf, groupOf, title = 'Navigasi soal', submitLabel = '', showSubmit = false }) {
  const groups = [];
  const gMap = new Map();
  let answeredCount = 0, flagCount = 0;
  items.forEach((it, idx) => {
    const st = statusOf(it, idx);
    if (st.answered) answeredCount++;
    if (st.flagged) flagCount++;
    const gName = groupOf ? groupOf(it, idx) : '';
    if (!gMap.has(gName)) { const g = { name: gName, list: [] }; gMap.set(gName, g); groups.push(g); }
    gMap.get(gName).list.push({ idx, st });
  });

  const gridHtml = groups.map(g => `<div class="qn-group">
    ${g.name ? `<small class="qn-gtitle">${esc(g.name)}</small>` : ''}
    <div class="qn-grid">${g.list.map(({ idx, st }) => {
      const cls = [
        'qn-btn',
        st.state === 'right' ? 'is-right' : st.state === 'wrong' ? 'is-wrong' : st.answered ? 'is-ans' : '',
        st.flagged ? 'is-flag' : '',
        idx === current ? 'is-cur' : '',
      ].filter(Boolean).join(' ');
      const shape = st.state === 'right' ? '<i class="ph ph-check qn-mark" aria-hidden="true"></i>'
        : st.state === 'wrong' ? '<i class="ph ph-x qn-mark" aria-hidden="true"></i>'
        : st.flagged ? '<i class="ph ph-flag-banner qn-mark" aria-hidden="true"></i>'
        : st.answered ? '<span class="qn-dot" aria-hidden="true"></span>' : '';
      const aria = `Soal ${idx + 1}${st.state === 'right' ? ', benar' : st.state === 'wrong' ? ', salah' : st.answered ? ', dijawab' : ', belum dijawab'}${st.flagged ? ', ditandai ragu' : ''}`;
      return `<button type="button" class="${cls}" data-qjump="${idx}" ${idx === current ? 'aria-current="step"' : ''} aria-label="${esc(aria)}"><span>${idx + 1}</span>${shape}</button>`;
    }).join('')}</div>
  </div>`).join('');

  const legend = `<div class="qn-legend">
    <span><i class="qn-sw sw-ans"></i>Dijawab</span>
    <span><i class="ph ph-flag-banner"></i>Ditandai</span>
    <span><i class="ph ph-check qn-ok"></i>Benar</span>
    <span><i class="ph ph-x qn-no"></i>Salah</span>
  </div>`;

  const desk = `<aside class="qn-aside" aria-label="${esc(title)}">
    <div class="qn-head"><strong>${esc(title)}</strong><small>${answeredCount}/${items.length} dijawab${flagCount ? ` · ${flagCount} ditandai` : ''}</small></div>
    <div class="qn-scroll">${gridHtml}</div>
    ${legend}
    ${showSubmit ? `<button type="button" class="btn small qn-submit" data-qsummary>${esc(submitLabel || 'Ringkasan & kumpulkan')}</button>` : ''}
  </aside>`;

  const mobile = `<div class="qn-mobile-bar">
    <button type="button" class="qn-sheet-toggle" data-qsheet>
      <span><strong>Soal ${Math.min(current + 1, items.length)}/${items.length}</strong> · ${answeredCount} dijawab${flagCount ? ` · ${flagCount} ditandai` : ''}</span>
      <i class="ph ph-caret-up" aria-hidden="true"></i>
    </button>
    ${showSubmit ? `<button type="button" class="btn small" data-qsummary>${esc(submitLabel || 'Kumpulkan')}</button>` : ''}
  </div>
  <div class="qn-sheet" id="qnSheet" hidden>
    <div class="qn-sheet-head"><strong>${esc(title)}</strong><button type="button" class="icon-btn" data-qsheet-close aria-label="Tutup daftar nomor"><i class="ph ph-x" aria-hidden="true"></i></button></div>
    <div class="qn-scroll">${gridHtml}</div>
    ${legend}
  </div>`;

  return { desk, mobile, answeredCount, flagCount };
}

function bindQNav(root, { onJump, onSummary, onKey }) {
  root.querySelectorAll('[data-qjump]').forEach(btn => {
    btn.onclick = () => {
      const sh = root.querySelector('#qnSheet');
      if (sh) sh.hidden = true;
      onJump(+btn.dataset.qjump);
    };
  });
  root.querySelectorAll('[data-qsummary]').forEach(btn => {
    btn.onclick = () => { if (onSummary) onSummary(); };
  });
  const tog = root.querySelector('[data-qsheet]');
  const sh = root.querySelector('#qnSheet');
  const cls = root.querySelector('[data-qsheet-close]');
  if (tog && sh) tog.onclick = () => { sh.hidden = !sh.hidden; };
  if (cls && sh) cls.onclick = () => { sh.hidden = true; };

  if (onKey) {
    setKeyboardHandler(e => {
      if (e.target.closest('input, textarea, select, [contenteditable]')) return;
      if (document.querySelector('dialog[open]')) return;
      onKey(e);
    });
  } else {
    setKeyboardHandler(null);
  }
}

CORE.qnav = { renderQNavHTML, bindQNav, clearKeyboard: () => setKeyboardHandler(null) };
})();
