// Halaman Bank soal (lantai mata kuliah): saringan ringkas HP, navigasi soal bergaya SCeLE,
// pembahasan kunci + alasan pengecoh + rujukan sumber, dan tab Latihan Hitung Acak.
(() => {
'use strict';
const CORE = (window.PORTAL_CORE = window.PORTAL_CORE || {});
const {
  $, $$, esc, rich, parseNum, fmtNum, tolOf,
  isMultiTopic, getCourse, getContent, save, award, checkBadges,
  frame, show, qnav,
} = CORE;

function bankItems() {
  return (window.PORTAL_BANK && Array.isArray(window.PORTAL_BANK.items)) ? window.PORTAL_BANK.items : [];
}

function bankTopics() {
  const fromBank = (window.PORTAL_BANK && window.PORTAL_BANK.topics) || {};
  const course = getCourse();
  const out = { ...fromBank };
  if (course && course.topics) {
    Object.entries(course.topics).forEach(([k, v]) => { if (!out[k]) out[k] = v.title; });
  }
  return out;
}

function mountCalcWidget(host, gens) {
  if (!host || !gens.length) return;
  let g = 0;
  const makeCalc = gen => ({ type: 'isian', topic: gen.topic, module: gen.module, title: gen.title, ...gen.make(Math.random) });
  let set = makeCalc(gens[0]), checked = false;
  const draw = () => {
    host.innerHTML = `<div class="calc-tabs" role="tablist">${gens.map((x, j) => `<button type="button" role="tab" class="pill-btn ${j === g ? 'on' : ''}" aria-selected="${j === g}" data-g="${j}">${esc(x.title)}</button>`).join('')}</div>
    <div class="card calc-card"><p class="q">${rich(set.text)}</p>
      <div class="calc-fields">${set.fields.map((f, j) => `<label class="field"><span>${rich(f.label)}</span><input inputmode="decimal" autocomplete="off" data-f="${j}" placeholder="angka atau pecahan, mis. 4/3"></label>`).join('')}</div>
      <div class="actions"><button class="btn small" type="button" id="calcCheck">Periksa</button><button class="btn ghost small" type="button" id="calcNew">Soal baru</button></div>
      <div id="calcOut" aria-live="polite"></div></div>`;
    host.querySelectorAll('[data-g]').forEach(b => b.onclick = () => { g = +b.dataset.g; set = makeCalc(gens[g]); checked = false; draw(); });
    host.querySelector('#calcNew').onclick = () => { set = makeCalc(gens[g]); checked = false; draw(); };
    host.querySelector('#calcCheck').onclick = () => {
      const ok = set.fields.map((f, j) => {
        const inp = host.querySelector(`[data-f="${j}"]`);
        const v = parseNum(inp.value);
        const r = v != null && Math.abs(v - f.answer) <= tolOf(f);
        inp.classList.toggle('right', r);
        inp.classList.toggle('wrong', !r);
        return r;
      });
      const all = ok.every(Boolean);
      if (all && !checked) {
        checked = true;
        CORE.state.calc = (CORE.state.calc || 0) + 1;
        save();
        award(`calc-${CORE.state.calc}`, 20, 'Set hitungan benar');
        checkBadges();
      }
      host.querySelector('#calcOut').innerHTML = `<p><b>${all ? 'Semua benar.' : `${ok.filter(Boolean).length} dari ${ok.length} kolom benar.`}</b></p>${set.solution ? `<details class="reveal"><summary><i class="ph ph-caret-right" aria-hidden="true"></i>Pembahasan</summary><div class="inner"><p>${rich(set.solution)}</p></div></details>` : ''}`;
    };
  };
  draw();
}

function bankPage(qs) {
  const params = new URLSearchParams(qs || '');
  const all = bankItems();
  const gens = (window.PORTAL_EXAM && window.PORTAL_EXAM.generators) || [];
  const topicsMap = bankTopics();
  const multi = isMultiTopic();
  const T = getContent().topic || {};

  frame('/bank', multi ? [['Bank soal']] : [[T.short, '/'], ['Bank soal']], null, multi ? 'course' : 'topic');

  let fTopic = params.get('topic') || 'all';
  let fLevel = params.get('level') || 'all';
  let fOrigin = params.get('origin') || 'all';
  let fStatus = params.get('status') || 'all';
  let filterOpen = false;
  let pos = 0;

  const targetId = params.get('id');
  const topicIds = [...new Set(all.map(q => String(q.topic)))].sort((a, b) => Number(a) - Number(b));
  const levels = [...new Set(all.map(q => q.level).filter(Boolean))];
  const hasOrigin = all.some(q => q.origin);

  const getFiltered = () => {
    const ans = CORE.state.bank.answers || {};
    const flags = CORE.state.bank.flags || {};
    return all.filter(q => {
      if (fTopic !== 'all' && String(q.topic) !== fTopic) return false;
      if (fLevel !== 'all' && q.level !== fLevel) return false;
      if (fOrigin === 'source' && !q.origin) return false;
      if (fOrigin === 'new' && q.origin) return false;
      if (fStatus === 'unanswered' && ans[q.id] != null) return false;
      if (fStatus === 'wrong' && !(ans[q.id] != null && ans[q.id] !== q.answer)) return false;
      if (fStatus === 'flagged' && !flags[q.id]) return false;
      return true;
    });
  };

  if (targetId) {
    const idx = getFiltered().findIndex(q => q.id === targetId);
    if (idx >= 0) pos = idx;
  }

  const draw = () => {
    const list = getFiltered();
    if (pos >= list.length) pos = Math.max(0, list.length - 1);
    const ans = CORE.state.bank.answers || {};
    const flags = CORE.state.bank.flags || {};
    const rightTot = list.filter(q => ans[q.id] === q.answer).length;
    const ansTot = list.filter(q => ans[q.id] != null).length;

    const filterSummary = [
      fTopic === 'all' ? 'Semua topik' : `Topik ${fTopic}`,
      fLevel === 'all' ? 'Semua level' : fLevel,
      fStatus === 'all' ? 'Semua status' : ({ unanswered: 'Belum dijawab', wrong: 'Yang salah', flagged: 'Ditandai ragu' }[fStatus] || fStatus),
    ].join(' · ');

    const filterControls = `<div class="bank-filters ${filterOpen ? 'is-open' : ''}">
      <button type="button" class="bank-filter-toggle" id="bfToggle" aria-expanded="${filterOpen}">
        <span>${esc(filterSummary)}</span>
        <strong><i class="ph ph-funnel" aria-hidden="true"></i>Saring</strong>
      </button>
      <div class="bf-panel">
        <div class="bf-row">
          <label>Topik<select id="bfTopic"><option value="all">Semua topik (${all.length})</option>${topicIds.map(t => `<option value="${esc(t)}" ${fTopic === t ? 'selected' : ''}>Topik ${esc(t)} · ${esc(topicsMap[t] || '')}</option>`).join('')}</select></label>
          ${levels.length ? `<label>Level<select id="bfLevel"><option value="all">Semua level</option>${levels.map(l => `<option value="${esc(l)}" ${fLevel === l ? 'selected' : ''}>${esc(l)}</option>`).join('')}</select></label>` : ''}
          ${hasOrigin ? `<label>Asal soal<select id="bfOrigin"><option value="all">Semua asal</option><option value="source" ${fOrigin === 'source' ? 'selected' : ''}>Soal sumber</option><option value="new" ${fOrigin === 'new' ? 'selected' : ''}>Soal baru</option></select></label>` : ''}
          <label>Status<select id="bfStatus"><option value="all">Semua status</option><option value="unanswered" ${fStatus === 'unanswered' ? 'selected' : ''}>Belum dijawab</option><option value="wrong" ${fStatus === 'wrong' ? 'selected' : ''}>Yang salah</option><option value="flagged" ${fStatus === 'flagged' ? 'selected' : ''}>Ditandai ragu</option></select></label>
        </div>
      </div>
    </div>`;

    let bodyHtml = '';
    let navParts = { desk: '', mobile: '' };

    if (!all.length && !gens.length) {
      bodyHtml = `<div class="card"><p>Bank soal belum diisi untuk portal ini.</p></div>`;
    } else if (!list.length) {
      bodyHtml = `<div class="card"><p>Tidak ada soal yang cocok dengan saringan aktif. Ubah saringan di atas untuk melihat soal lain.</p></div>`;
    } else {
      const q = list[pos];
      const picked = ans[q.id];
      const done = picked != null;
      const ok = done && picked === q.answer;
      const isFlagged = !!flags[q.id];

      navParts = qnav.renderQNavHTML({
        items: list,
        current: pos,
        title: `Daftar soal (${rightTot}/${list.length} benar)`,
        groupOf: it => `Topik ${it.topic}`,
        statusOf: it => {
          const a = ans[it.id];
          const d = a != null;
          return {
            answered: d,
            flagged: !!flags[it.id],
            state: d ? (a === it.answer ? 'right' : 'wrong') : 'empty',
          };
        },
      });

      const distractorsHtml = Array.isArray(q.distractors)
        ? `<ul>${q.distractors.map(d => `<li>${rich(d)}</li>`).join('')}</ul>`
        : (q.distractors ? `<p>${rich(q.distractors)}</p>` : '');

      bodyHtml = `<div class="qnav-layout">
        <div class="qnav-main">
          <div class="card bank-card">
            <div class="bank-meta">
              <span>Soal ${pos + 1} dari ${list.length} · Topik ${esc(q.topic)}${q.level ? ` · <b>${esc(q.level)}</b>` : ''}${q.origin ? ` · <span class="badge">${esc(q.origin)}</span>` : ''}</span>
              <button type="button" class="btn ghost small ${isFlagged ? 'is-flagged' : ''}" id="bankFlag" aria-pressed="${isFlagged}"><i class="ph ph-flag-banner" aria-hidden="true"></i>${isFlagged ? 'Ditandai' : 'Tandai'}</button>
            </div>
            <p class="q">${rich(q.stem)}</p>
            <div class="options" role="group" aria-label="Pilihan jawaban">${q.options.map((opt, idx) => {
              const cls = done ? (idx === q.answer ? 'right' : idx === picked ? 'wrong' : '') : '';
              return `<button class="option ${cls}" type="button" data-opt="${idx}" ${done ? 'disabled' : ''} aria-pressed="${done && idx === picked}"><span class="k">${'ABCDE'[idx]}</span><span>${rich(opt)}</span></button>`;
            }).join('')}</div>
            ${done ? `<div class="feedback">
              <strong class="${ok ? 'ok' : 'no'}">${ok ? 'Tepat.' : 'Belum tepat.'}</strong>
              <p>${rich(q.explain || '')}</p>
              ${distractorsHtml ? `<div class="bank-dist"><strong>Kenapa pengecoh lain keliru</strong>${distractorsHtml}</div>` : ''}
              ${q.note ? `<p class="muted"><em>Catatan kunci:</em> ${esc(q.note)}</p>` : ''}
              ${q.source ? `<p class="muted bank-src">Rujukan: ${esc(q.source)}</p>` : ''}
            </div>` : ''}
            <div class="qfoot">
              <button class="btn ghost small" type="button" id="bankPrev" ${pos <= 0 ? 'disabled' : ''}><i class="ph ph-arrow-left" aria-hidden="true"></i>Sebelumnya</button>
              <button class="btn small" type="button" id="bankNext" ${pos >= list.length - 1 ? 'disabled' : ''}>Berikutnya<i class="ph ph-arrow-right" aria-hidden="true"></i></button>
            </div>
          </div>
          <div class="bank-danger">
            <span class="muted">Progres saringan ini: ${rightTot}/${list.length} benar (${ansTot} dijawab).</span>
            <button type="button" class="btn-link-muted" id="bankClear">Hapus jawaban saringan ini</button>
          </div>
        </div>
        ${navParts.desk}
      </div>${navParts.mobile}`;
    }

    const genFiltered = gens.filter(g => fTopic === 'all' || !g.topic || String(g.topic) === fTopic);
    const calcSec = genFiltered.length
      ? `<div class="section-head"><h2>Latihan hitung acak (generator angka)</h2></div>
         <p class="muted">Setiap set membuat angka baru lengkap dengan pembahasan. Desimal boleh memakai koma, titik, atau pecahan seperti 4/3.</p>
         <div id="bankCalcMount"></div>`
      : '';

    show(`<div class="page-head">
      <h1>Bank soal</h1>
      <p>Latihan bertahap dari pemahaman (C2) sampai analisis (C4) dengan umpan balik langsung. Untuk latihan bertimer, buka <a href="#/${multi ? 'simulasi' : 'ujian'}">${multi ? 'Simulasi' : 'Mode Ujian'}</a>.</p>
    </div>
    ${all.length ? filterControls : ''}
    ${bodyHtml}
    ${calcSec}`);

    if ($('#bfToggle')) $('#bfToggle').onclick = () => { filterOpen = !filterOpen; draw(); };
    if ($('#bfTopic')) $('#bfTopic').onchange = e => { fTopic = e.target.value; pos = 0; draw(); };
    if ($('#bfLevel')) $('#bfLevel').onchange = e => { fLevel = e.target.value; pos = 0; draw(); };
    if ($('#bfOrigin')) $('#bfOrigin').onchange = e => { fOrigin = e.target.value; pos = 0; draw(); };
    if ($('#bfStatus')) $('#bfStatus').onchange = e => { fStatus = e.target.value; pos = 0; draw(); };

    if (list.length) {
      const q = list[pos];
      $$('.bank-card .option').forEach(btn => btn.onclick = () => {
        if (CORE.state.bank.answers[q.id] != null) return;
        const idx = +btn.dataset.opt;
        CORE.state.bank.answers[q.id] = idx;
        if (idx === q.answer) award(`bank-${q.id}`, 10, 'Jawaban bank soal benar');
        save(); draw();
      });
      const fl = $('#bankFlag');
      if (fl) fl.onclick = () => {
        if (CORE.state.bank.flags[q.id]) delete CORE.state.bank.flags[q.id];
        else CORE.state.bank.flags[q.id] = true;
        save(); draw();
      };
      if ($('#bankPrev')) $('#bankPrev').onclick = () => { if (pos > 0) { pos--; draw(); } };
      if ($('#bankNext')) $('#bankNext').onclick = () => { if (pos < list.length - 1) { pos++; draw(); } };
      if ($('#bankClear')) $('#bankClear').onclick = () => {
        if (!confirm(`Hapus jawaban untuk ${list.length} soal dalam saringan aktif?`)) return;
        list.forEach(item => { delete CORE.state.bank.answers[item.id]; delete CORE.state.bank.flags[item.id]; });
        save(); draw();
      };

      qnav.bindQNav($('#main'), {
        onJump: j => { pos = j; draw(); },
        onKey: e => {
          if (e.key === 'ArrowRight' && pos < list.length - 1) { pos++; draw(); }
          else if (e.key === 'ArrowLeft' && pos > 0) { pos--; draw(); }
          else if (e.key.toLowerCase() === 'f') { fl && fl.click(); }
          else {
            const idx = 'abcde'.indexOf(e.key.toLowerCase());
            if (idx >= 0 && idx < q.options.length && CORE.state.bank.answers[q.id] == null) {
              const btn = $(`.bank-card .option[data-opt="${idx}"]`);
              if (btn) btn.click();
            }
          }
        },
      });
    } else {
      qnav.clearKeyboard();
    }

    if (genFiltered.length) mountCalcWidget($('#bankCalcMount'), genFiltered);
  };

  draw();
}

Object.assign(CORE, { bankPage, mountCalcWidget });
})();
