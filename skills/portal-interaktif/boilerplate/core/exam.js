// Simulasi terpadu bertimer (menggantikan Mode Ujian & simulasi bank) dengan navigasi soal bergaya SCeLE,
// ringkasan sebelum mengumpulkan, parser pecahan/desimal, serta halaman Rapor per topik dan level.
(() => {
'use strict';
const CORE = (window.PORTAL_CORE = window.PORTAL_CORE || {});
const {
  $, $$, esc, pad, rich, shuffle, optionOrder, parseNum, fmtNum, tolOf,
  isMultiTopic, getCourse, getContent, mod, shortOf, save, award, badge,
  frame, show, qnav, mountCalcWidget,
} = CORE;

let EXAM = null;
let examTick = null;

function collectPools() {
  const C = getContent();
  const quizPool = (C.modules || []).flatMap((m, i) => (m.quiz || []).map((q, k) => ({
    type: 'pg', source: 'quiz', topic: CORE.activeTopicId || 0, i, k,
    stem: q.text, options: q.options, answer: q.key, explain: q.why,
    order: optionOrder(i, k, q.options.length, C.quizSeed),
  })));
  const bankPool = ((window.PORTAL_BANK && window.PORTAL_BANK.items) || []).map(q => ({
    type: 'pg', source: 'bank', id: q.id, topic: Number(q.topic), level: q.level || '',
    stem: q.stem, options: q.options, answer: q.answer, explain: q.explain, distractors: q.distractors, srcRef: q.source,
    order: q.options.map((_, idx) => idx), // Bank soal meniru urutan tetap ujian asli
  }));
  const gens = (window.PORTAL_EXAM && window.PORTAL_EXAM.generators) || [];
  const essays = (window.PORTAL_COURSE && window.PORTAL_COURSE.essays) || C.essays || [];
  return { quizPool, bankPool, gens, essays };
}

function makeCalcItem(g) {
  return { type: 'isian', topic: g.topic || CORE.activeTopicId || 0, module: g.module, title: g.title, ...g.make(Math.random) };
}

function buildPacks() {
  const { quizPool, bankPool, gens, essays } = collectPools();
  const C = getContent(), COURSE = getCourse();
  const fmt = { pg: 15, isian: 10, essay: 5, minutes: 150, ...(COURSE?.examFormat || C.examFormat || {}) };
  const primaryPg = bankPool.length ? bankPool : quizPool;
  const packs = [];

  if (COURSE && Array.isArray(COURSE.examPresets) && COURSE.examPresets.length) {
    COURSE.examPresets.forEach(pr => {
      const topicsSet = pr.topics ? new Set(pr.topics.map(Number)) : null;
      const filtPg = topicsSet ? primaryPg.filter(x => topicsSet.has(Number(x.topic))) : primaryPg;
      const filtGen = topicsSet ? gens.filter(g => !g.topic || topicsSet.has(Number(g.topic))) : gens;
      const filtEs = topicsSet ? essays.filter(e => !e.topic || topicsSet.has(Number(e.topic))) : essays;
      const nPg = Math.min(pr.pg || 0, filtPg.length);
      const nIs = filtGen.length ? (pr.isian || 0) : 0;
      const nEs = Math.min(pr.essay || 0, filtEs.length);
      packs.push({
        id: pr.id, title: pr.title, minutes: pr.minutes || fmt.minutes,
        desc: pr.desc || `${nPg} pilihan ganda${nIs ? `, ${nIs} isian` : ''}${nEs ? `, ${nEs} esai` : ''}`,
        count: nPg + nIs + nEs,
        build: () => [
          ...shuffle(filtPg).slice(0, nPg),
          ...(nIs ? Array.from({ length: nIs }, (_, j) => makeCalcItem(filtGen[j % filtGen.length])) : []),
          ...shuffle(filtEs).slice(0, nEs).map(e => ({ type: 'essay', ...e })),
        ],
      });
    });
  }

  if (primaryPg.length) {
    packs.push(
      { id: 'cepat', title: 'Paket cepat', desc: `${Math.min(12, primaryPg.length)} soal pilihan ganda`, count: Math.min(12, primaryPg.length), build: () => shuffle(primaryPg).slice(0, 12) },
      { id: 'menengah', title: 'Paket menengah', desc: `${Math.min(24, primaryPg.length)} soal pilihan ganda`, count: Math.min(24, primaryPg.length), build: () => shuffle(primaryPg).slice(0, 24) },
      { id: 'semua', title: 'Semua pilihan ganda', desc: `${primaryPg.length} soal pilihan ganda`, count: primaryPg.length, build: () => shuffle(primaryPg) }
    );
  }
  if ((gens.length || essays.length) && !packs.some(p => p.id === 'penuh')) {
    const nPg = Math.min(fmt.pg, primaryPg.length);
    const nIs = gens.length ? fmt.isian : 0;
    const nEs = Math.min(fmt.essay, essays.length);
    packs.push({
      id: 'penuh', title: 'Simulasi ujian penuh', minutes: fmt.minutes,
      desc: `${nPg} pilihan ganda, ${nIs} isian, ${nEs} esai`,
      count: nPg + nIs + nEs,
      build: () => [
        ...shuffle(primaryPg).slice(0, nPg),
        ...(nIs ? Array.from({ length: nIs }, (_, j) => makeCalcItem(gens[j % gens.length])) : []),
        ...shuffle(essays).slice(0, nEs).map(e => ({ type: 'essay', ...e })),
      ],
    });
  }
  return { packs, fmt, gens };
}

function examFrame(extraCrumb) {
  const multi = isMultiTopic(), T = getContent().topic || {};
  const route = multi ? '/simulasi' : '/ujian';
  const label = multi ? 'Simulasi' : 'Mode Ujian';
  const crumbs = multi ? [[label, route]] : [[T.short, '/'], [label, route]];
  if (extraCrumb) crumbs.push([extraCrumb]);
  else crumbs[crumbs.length - 1] = [label];
  frame(route, crumbs, null, multi ? 'course' : 'topic');
}

function ujian() {
  examFrame();
  if (EXAM && EXAM.summary) examSummary();
  else if (EXAM && !EXAM.result) examRun();
  else if (EXAM && EXAM.result) examResult();
  else examSetup();
}

function examSetup() {
  qnav.clearKeyboard();
  const { packs, fmt, gens } = buildPacks();
  const times = [['none', 'Tanpa batas waktu'], ['q1', '1 menit per soal'], ['q2', '2 menit per soal'], ['q3', '3 menit per soal'], ['m15', '15 menit'], ['m30', '30 menit'], ['format', `Format ujian, ${fmt.minutes} menit`]];
  const timeMinutes = (t, n, pMin) => ({ none: 0, q1: n, q2: n * 2, q3: n * 3, m15: 15, m30: 30, format: pMin || fmt.minutes }[t] || 0);
  const best = id => (CORE.state.exam[id] != null ? `Skor terbaik ${CORE.state.exam[id]}%` : 'Belum dicoba');

  show(`<div class="page-head"><h1>${isMultiTopic() ? 'Simulasi ujian' : 'Mode Ujian'}</h1><p>Kerjakan dalam batas waktu tanpa membuka materi. Dilengkapi navigasi soal bergaya SCeLE dan penanda ragu. Setelah dikumpulkan, hasil langsung masuk ke Rapor.</p></div>
  <div class="card exam-setup">
    <fieldset><legend>Paket soal</legend><div class="pack-grid">${packs.map((p, j) => `<label class="pack"><input type="radio" name="pack" value="${esc(p.id)}" ${j === 0 ? 'checked' : ''}><span><strong>${esc(p.title)}</strong><small>${esc(p.desc)}</small><small class="muted">${best(p.id)}</small></span></label>`).join('')}</div></fieldset>
    <fieldset><legend>Waktu</legend><div class="time-grid">${times.map(([v, l], j) => `<label class="pill"><input type="radio" name="time" value="${v}" ${j === 2 ? 'checked' : ''}><span>${esc(l)}</span></label>`).join('')}</div>
      <p class="muted" id="timeNote"></p></fieldset>
    <button class="btn" id="examStart" type="button"><i class="ph ph-play" aria-hidden="true"></i>Mulai simulasi</button>
  </div>
  ${gens.length ? `<div class="section-head"><h2>Latihan hitung acak</h2></div><p class="muted">Setiap set berisi angka baru. Desimal boleh memakai koma, titik, atau pecahan (misalnya 4/3).</p><div id="calcMount"></div>` : ''}`);

  const note = () => {
    const p = packs.find(x => x.id === $('input[name=pack]:checked')?.value);
    if (!p) return;
    const m = timeMinutes($('input[name=time]:checked').value, p.count, p.minutes);
    $('#timeNote').textContent = m ? `${p.count} soal, waktu ${m} menit. Jawaban dikumpulkan otomatis saat waktu habis.` : `${p.count} soal tanpa batas waktu.`;
  };
  $$('input[name=pack], input[name=time]').forEach(r => r.onchange = note);
  note();

  $('#examStart').onclick = () => {
    const pack = packs.find(x => x.id === $('input[name=pack]:checked')?.value);
    if (!pack) return;
    const items = pack.build();
    const mins = timeMinutes($('input[name=time]:checked').value, items.length, pack.minutes);
    EXAM = { pack, items, answers: {}, flags: {}, pos: 0, summary: false, start: Date.now(), ends: mins ? Date.now() + mins * 60000 : null, result: null };
    examRun();
  };
  if (gens.length) mountCalcWidget($('#calcMount'), gens);
}

function isAnswered(it, a) {
  if (it.type === 'isian') return Array.isArray(a) && a.some(v => String(v || '').trim() !== '');
  return a != null && String(a).trim() !== '';
}

function startClock() {
  clearInterval(examTick);
  const tick = () => {
    if (!EXAM || EXAM.result) { clearInterval(examTick); return; }
    const el = $('#examClock');
    if (!EXAM.ends) { if (el) el.textContent = 'Tanpa batas waktu'; return; }
    const left = Math.max(0, EXAM.ends - Date.now());
    if (el) {
      const mm = Math.floor(left / 60000), ss = Math.floor(left / 1000) % 60;
      el.textContent = `Sisa ${mm}:${String(ss).padStart(2, '0')}`;
      el.classList.toggle('low', left < 10 * 60000);
    }
    if (left <= 0) examSubmit(true);
  };
  tick();
  examTick = setInterval(tick, 1000);
}

function examRun() {
  const E = EXAM;
  const idx = E.pos;
  const it = E.items[idx];
  const a = E.answers[idx];
  const isFlagged = !!E.flags[idx];

  const navParts = qnav.renderQNavHTML({
    items: E.items,
    current: idx,
    title: 'Navigasi ujian',
    showSubmit: true,
    submitLabel: 'Ringkasan & kumpulkan',
    groupOf: x => x.type === 'pg' ? (x.topic ? `Pilihan ganda · Topik ${x.topic}` : 'Pilihan ganda') : x.type === 'isian' ? 'Isian hitungan' : 'Esai',
    statusOf: (x, j) => ({ answered: isAnswered(x, E.answers[j]), flagged: !!E.flags[j], state: isAnswered(x, E.answers[j]) ? 'answered' : 'empty' }),
  });

  let itemBody = '';
  if (it.type === 'pg') {
    const order = it.order || it.options.map((_, j) => j);
    itemBody = `<p class="q">${rich(it.stem)}</p>
      <div class="options" role="group" aria-label="Pilihan jawaban">${order.map((j, pos) => `<button class="option ${a === j ? 'picked' : ''}" type="button" data-k="${j}" aria-pressed="${a === j}"><span class="k">${'ABCDE'[pos]}</span><span>${rich(it.options[j])}</span></button>`).join('')}</div>`;
  } else if (it.type === 'isian') {
    itemBody = `<p class="q">${rich(it.text)}</p>
      <div class="calc-fields">${it.fields.map((f, j) => `<label class="field"><span>${rich(f.label)}</span><input inputmode="decimal" autocomplete="off" data-f="${j}" value="${esc((a || [])[j] || '')}" placeholder="angka atau pecahan, mis. 4/3"></label>`).join('')}</div>`;
  } else {
    itemBody = `<p class="q">${rich(it.prompt)}</p><textarea data-essay placeholder="Tulis jawabanmu. Untuk penurunan, tulis langkahnya satu per satu.">${esc(a || '')}</textarea>`;
  }

  show(`<div class="exam-bar">
    <strong>${esc(E.pack.title)}</strong>
    <span class="clock" id="examClock"></span>
    <span class="muted">${navParts.answeredCount}/${E.items.length} dijawab${navParts.flagCount ? ` · ${navParts.flagCount} ditandai` : ''}</span>
    <button class="btn small" type="button" data-qsummary>Kumpulkan</button>
  </div>
  <div class="qnav-layout">
    <div class="qnav-main">
      <div class="card exam-item">
        <div class="bank-meta">
          <span>Soal ${idx + 1} dari ${E.items.length} · ${it.type === 'pg' ? 'Pilihan ganda' : it.type === 'isian' ? 'Isian hitungan' : 'Esai'}${it.topic ? ` · Topik ${it.topic}` : ''}${it.level ? ` · ${it.level}` : ''}</span>
          <button type="button" class="btn ghost small ${isFlagged ? 'is-flagged' : ''}" id="examFlag" aria-pressed="${isFlagged}"><i class="ph ph-flag-banner" aria-hidden="true"></i>${isFlagged ? 'Ditandai' : 'Tandai'}</button>
        </div>
        ${itemBody}
        <div class="qfoot">
          <button class="btn ghost small" type="button" id="exPrev" ${idx <= 0 ? 'disabled' : ''}><i class="ph ph-arrow-left" aria-hidden="true"></i>Sebelumnya</button>
          ${idx < E.items.length - 1
            ? `<button class="btn small" type="button" id="exNext">Berikutnya<i class="ph ph-arrow-right" aria-hidden="true"></i></button>`
            : `<button class="btn small" type="button" data-qsummary>Tinjau &amp; kumpulkan<i class="ph ph-check" aria-hidden="true"></i></button>`}
        </div>
      </div>
    </div>
    ${navParts.desk}
  </div>${navParts.mobile}`);

  $$('.exam-item .option').forEach(btn => btn.onclick = () => { E.answers[idx] = +btn.dataset.k; examRun(); });
  $$('.exam-item [data-f]').forEach(inp => inp.oninput = () => { E.answers[idx] = E.answers[idx] || []; E.answers[idx][+inp.dataset.f] = inp.value; });
  const ta = $('.exam-item [data-essay]'); if (ta) ta.oninput = () => { E.answers[idx] = ta.value; };
  $('#examFlag').onclick = () => { if (E.flags[idx]) delete E.flags[idx]; else E.flags[idx] = true; examRun(); };
  if ($('#exPrev')) $('#exPrev').onclick = () => { E.pos = Math.max(0, E.pos - 1); examRun(); };
  if ($('#exNext')) $('#exNext').onclick = () => { E.pos = Math.min(E.items.length - 1, E.pos + 1); examRun(); };

  qnav.bindQNav($('#main'), {
    onJump: j => { E.pos = j; examRun(); },
    onSummary: () => { E.summary = true; examSummary(); },
    onKey: e => {
      if (e.key === 'ArrowRight' && E.pos < E.items.length - 1) { E.pos++; examRun(); }
      else if (e.key === 'ArrowLeft' && E.pos > 0) { E.pos--; examRun(); }
      else if (e.key.toLowerCase() === 'f') { $('#examFlag').click(); }
      else if (it.type === 'pg') {
        const order = it.order || it.options.map((_, j) => j);
        const k = 'abcde'.indexOf(e.key.toLowerCase());
        if (k >= 0 && k < order.length) { E.answers[idx] = order[k]; examRun(); }
      }
    },
  });
  startClock();
}

function examSummary() {
  qnav.clearKeyboard();
  const E = EXAM;
  const emptyList = [], flagList = [];
  E.items.forEach((it, j) => {
    if (!isAnswered(it, E.answers[j])) emptyList.push(j);
    if (E.flags[j]) flagList.push(j);
  });
  show(`<div class="exam-bar"><strong>Ringkasan sebelum mengumpulkan</strong><span class="clock" id="examClock"></span><button class="btn ghost small" type="button" id="backToExam">Kembali ke soal</button></div>
  <div class="card">
    <p>Kamu sudah menjawab <b>${E.items.length - emptyList.length} dari ${E.items.length}</b> soal. Klik nomor di bawah bila ingin memeriksa ulang sebelum mengumpulkan.</p>
    <div class="sum-section">
      <h3>Belum dijawab (${emptyList.length})</h3>
      ${emptyList.length ? `<div class="chips">${emptyList.map(j => `<button type="button" class="chip" data-jump="${j}">Soal ${j + 1}</button>`).join('')}</div>` : '<p class="muted">Semua soal sudah dijawab.</p>'}
    </div>
    <div class="sum-section">
      <h3>Ditandai ragu (${flagList.length})</h3>
      ${flagList.length ? `<div class="chips">${flagList.map(j => `<button type="button" class="chip" data-jump="${j}">Soal ${j + 1}</button>`).join('')}</div>` : '<p class="muted">Tidak ada soal yang ditandai ragu.</p>'}
    </div>
    <div class="actions" style="margin-top:20px">
      <button class="btn" type="button" id="confirmSubmit"><i class="ph ph-check-circle" aria-hidden="true"></i>Kumpulkan semua jawaban</button>
      <button class="btn ghost" type="button" id="backToExam2">Kembali mengerjakan</button>
    </div>
  </div>`);
  $$('[data-jump]').forEach(b => b.onclick = () => { E.summary = false; E.pos = +b.dataset.jump; examRun(); });
  $('#backToExam').onclick = $('#backToExam2').onclick = () => { E.summary = false; examRun(); };
  $('#confirmSubmit').onclick = () => examSubmit(false);
  startClock();
}

function examSubmit(auto) {
  const E = EXAM;
  clearInterval(examTick);
  qnav.clearKeyboard();
  let got = 0, max = 0;
  const weakMods = new Set();
  const byTopic = {}, byLevel = {};
  const wrongBankIds = [], flaggedRightIds = [];

  E.items.forEach((it, idx) => {
    const a = E.answers[idx];
    const tKey = String(it.topic || 0);
    const lKey = it.level || 'Lainnya';
    if (!byTopic[tKey]) byTopic[tKey] = { got: 0, max: 0 };
    if (!byLevel[lKey]) byLevel[lKey] = { got: 0, max: 0 };

    if (it.type === 'pg') {
      max++; byTopic[tKey].max++; byLevel[lKey].max++;
      const ok = a === it.answer;
      if (ok) {
        got++; byTopic[tKey].got++; byLevel[lKey].got++;
        if (E.flags[idx] && it.id) flaggedRightIds.push(it.id);
      } else {
        if (it.i != null) weakMods.add(it.i);
        if (it.id) wrongBankIds.push(it.id);
      }
      // Catat juga ke state bank bila soal berasal dari bank agar Rapor terpadu.
      if (it.source === 'bank' && it.id && a != null) {
        CORE.state.bank.answers[it.id] = a;
        if (E.flags[idx]) CORE.state.bank.flags[it.id] = true;
      }
    } else if (it.type === 'isian') {
      max++; byTopic[tKey].max++; byLevel[lKey].max++;
      const okArr = it.fields.map((f, j) => {
        const v = parseNum((a || [])[j]);
        return v != null && Math.abs(v - f.answer) <= tolOf(f);
      });
      it.ok = okArr;
      const frac = okArr.filter(Boolean).length / okArr.length;
      got += frac; byTopic[tKey].got += frac; byLevel[lKey].got += frac;
      if (okArr.some(x => !x) && it.module) weakMods.add(it.module - 1);
    }
  });

  const score = max ? Math.round(got / max * 100) : 0;
  E.summary = false;
  E.result = { score, got, max, weak: [...weakMods].sort((x, y) => x - y), byTopic, byLevel, auto: !!auto, used: Math.round((Date.now() - E.start) / 60000), wrongBankIds, flaggedRightIds };
  CORE.state.exam[E.pack.id] = Math.max(CORE.state.exam[E.pack.id] || 0, score);
  CORE.state.simHistory.unshift({ at: Date.now(), packId: E.pack.id, title: E.pack.title, score, got, max, byTopic, byLevel });
  CORE.state.simHistory = CORE.state.simHistory.slice(0, 20);
  save();
  if (score >= 80) { award(`exam-${E.pack.id}`, 50, `Lulus ${E.pack.title}`); badge('siap-ujian'); }
  if (score === 100 && max >= 12) badge('sempurna');
  examResult();
}

function examResult() {
  const E = EXAM, R = E.result;
  examFrame('Hasil');
  let filterMode = 'all';

  const draw = () => {
    const visible = E.items.map((it, idx) => ({ it, idx })).filter(({ it, idx }) => {
      if (filterMode === 'flagged') return !!E.flags[idx];
      if (filterMode === 'wrong') {
        if (it.type === 'pg') return E.answers[idx] !== it.answer;
        if (it.type === 'isian') return !(it.ok && it.ok.every(Boolean));
        return false;
      }
      return true;
    });

    const navParts = qnav.renderQNavHTML({
      items: E.items,
      current: -1,
      title: 'Hasil per nomor',
      groupOf: x => x.type === 'pg' ? (x.topic ? `Topik ${x.topic}` : 'Pilihan ganda') : x.type === 'isian' ? 'Isian' : 'Esai',
      statusOf: (it, j) => {
        const right = it.type === 'pg' ? E.answers[j] === it.answer : it.type === 'isian' ? (it.ok && it.ok.every(Boolean)) : false;
        return { answered: isAnswered(it, E.answers[j]), flagged: !!E.flags[j], state: it.type === 'essay' ? 'answered' : (right ? 'right' : 'wrong') };
      },
    });

    const listHtml = visible.map(({ it, idx }) => {
      const a = E.answers[idx];
      const flagBadge = E.flags[idx] ? ' · <span class="badge">Ditandai ragu</span>' : '';
      if (it.type === 'pg') {
        const ok = a === it.answer;
        return `<li class="exam-item ${ok ? 'is-right' : 'is-wrong'}" id="rev-${idx}"><div class="ex-meta">Soal ${idx + 1} · Pilihan ganda${it.topic ? ` · Topik ${it.topic}` : ''}${it.level ? ` · ${it.level}` : ''}${flagBadge}</div>
          <p class="q">${rich(it.stem)}</p>
          <p><b>${ok ? 'Benar' : 'Salah'}.</b> Jawabanmu: ${a != null ? rich(it.options[a]) : '<i>kosong</i>'}. Kunci: ${rich(it.options[it.answer])}.</p>
          <p class="muted">${rich(it.explain || '')}</p>
          ${it.srcRef ? `<p class="muted bank-src">Rujukan: ${esc(it.srcRef)}</p>` : ''}</li>`;
      }
      if (it.type === 'isian') {
        return `<li class="exam-item ${it.ok && it.ok.every(Boolean) ? 'is-right' : 'is-wrong'}" id="rev-${idx}"><div class="ex-meta">Soal ${idx + 1} · Isian${it.topic ? ` · Topik ${it.topic}` : ''}${flagBadge}</div>
          <p class="q">${rich(it.text)}</p>
          <ul class="calc-review">${it.fields.map((f, j) => `<li class="${it.ok && it.ok[j] ? 'ok' : 'no'}">${rich(f.label)}: jawabanmu <b>${esc((a || [])[j] || 'kosong')}</b>, kunci <b>${fmtNum(f.answer)}</b></li>`).join('')}</ul>
          ${it.solution ? `<details class="reveal"><summary><i class="ph ph-caret-right" aria-hidden="true"></i>Pembahasan</summary><div class="inner"><p>${rich(it.solution)}</p></div></details>` : ''}</li>`;
      }
      return `<li class="exam-item" id="rev-${idx}"><div class="ex-meta">Soal ${idx + 1} · Esai${it.topic ? ` · Topik ${it.topic}` : ''}${flagBadge}</div>
        <p class="q">${rich(it.prompt)}</p><p class="muted">Jawabanmu:</p><p class="essay-mine">${esc(a || 'kosong')}</p>
        <div class="rubric"><strong>Rubrik penilaian sendiri</strong><ul>${(it.rubric || []).map(r => `<li><label><input type="checkbox"> ${rich(r)}</label></li>`).join('')}</ul></div>
        <details class="reveal"><summary><i class="ph ph-caret-right" aria-hidden="true"></i>Contoh jawaban</summary><div class="inner"><p>${rich(it.answer)}</p></div></details></li>`;
    }).join('');

    show(`<div class="page-head"><h1>Hasil ${esc(E.pack.title)}</h1><p>${R.auto ? 'Waktu habis, jawaban dikumpulkan otomatis. ' : ''}Waktu terpakai sekitar ${R.used} menit.</p></div>
    <div class="card exam-score">
      <strong class="qscore">${R.score}<small>%</small></strong>
      <p>Pilihan ganda dan isian: ${fmtNum(R.got)} dari ${R.max} poin. ${E.items.some(it => it.type === 'essay') ? 'Esai dinilai sendiri dengan rubrik di bawah.' : ''}</p>
      <div class="actions">
        <button class="btn" type="button" id="examAgain">Simulasi baru</button>
        <a class="btn ghost" href="#/rapor">Buka Rapor lengkap</a>
      </div>
    </div>
    <div class="calc-tabs" style="margin-bottom:14px">
      <button type="button" class="pill-btn ${filterMode === 'all' ? 'on' : ''}" data-rf="all">Semua (${E.items.length})</button>
      <button type="button" class="pill-btn ${filterMode === 'wrong' ? 'on' : ''}" data-rf="wrong">Hanya yang salah</button>
      <button type="button" class="pill-btn ${filterMode === 'flagged' ? 'on' : ''}" data-rf="flagged">Hanya yang ditandai</button>
    </div>
    <div class="qnav-layout">
      <div class="qnav-main"><ol class="exam-list review">${listHtml || '<li class="exam-item">Tidak ada soal pada saringan ini.</li>'}</ol></div>
      ${navParts.desk}
    </div>${navParts.mobile}`);

    $('#examAgain').onclick = () => { EXAM = null; ujian(); window.scrollTo(0, 0); };
    $$('[data-rf]').forEach(b => b.onclick = () => { filterMode = b.dataset.rf; draw(); });
    qnav.bindQNav($('#main'), {
      onJump: j => {
        filterMode = 'all'; draw();
        requestAnimationFrame(() => CORE.scrollToId(`rev-${j}`));
      },
    });
  };
  draw();
}

// Halaman Rapor: ringkasan performa lintas Bank soal dan Simulasi per topik serta level Bloom.
function raporPage() {
  qnav.clearKeyboard();
  const multi = isMultiTopic(), COURSE = getCourse(), T = getContent().topic || {};
  frame('/rapor', multi ? [['Rapor']] : [[T.short, '/'], ['Rapor']], null, multi ? 'course' : 'topic');

  const items = (window.PORTAL_BANK && window.PORTAL_BANK.items) || [];
  const ans = CORE.state.bank.answers || {};
  const flags = CORE.state.bank.flags || {};
  const byTopic = {}, byLevel = {};
  const wrongList = [], flaggedRight = [];

  items.forEach(q => {
    const tk = String(q.topic), lk = q.level || 'Umum';
    if (!byTopic[tk]) byTopic[tk] = { total: 0, answered: 0, right: 0 };
    if (!byLevel[lk]) byLevel[lk] = { total: 0, answered: 0, right: 0 };
    byTopic[tk].total++; byLevel[lk].total++;
    if (ans[q.id] != null) {
      byTopic[tk].answered++; byLevel[lk].answered++;
      if (ans[q.id] === q.answer) {
        byTopic[tk].right++; byLevel[lk].right++;
        if (flags[q.id]) flaggedRight.push(q);
      } else {
        wrongList.push(q);
      }
    }
  });

  const barRow = (label, d, href) => {
    const pct = d.answered ? Math.round(d.right / d.answered * 100) : 0;
    return `<div class="rapor-row">
      <div class="rapor-row-head">${href ? `<a href="${href}"><strong>${esc(label)}</strong></a>` : `<strong>${esc(label)}</strong>`}<span>${d.right}/${d.answered} benar (${d.answered}/${d.total} dijawab · ${pct}%)</span></div>
      <div class="xp-bar"><span style="width:${pct}%"></span></div>
    </div>`;
  };

  const hist = CORE.state.simHistory || [];
  show(`<div class="page-head"><h1>Rapor belajar</h1><p>Peta penguasaan per topik dan level Bloom berdasarkan jawaban Bank soal dan riwayat Simulasi. Soal yang salah dan soal benar yang ditandai ragu dikumpulkan di bawah untuk segera diulang.</p></div>
  <div class="actions" style="margin:18px 0">
    ${wrongList.length ? `<a class="btn" href="#/bank?status=wrong">Ulangi yang salah (${wrongList.length})</a>` : ''}
    ${flaggedRight.length ? `<a class="btn ghost" href="#/bank?status=flagged">Tinjau yang ditandai ragu (${flaggedRight.length})</a>` : ''}
    <a class="btn ghost" href="#/${multi ? 'simulasi' : 'ujian'}">Mulai Simulasi baru</a>
  </div>
  <div class="section-head"><h2>Penguasaan per topik</h2></div>
  <div class="card rapor-list">${Object.keys(byTopic).sort((a, b) => Number(a) - Number(b)).map(tk => {
    const name = COURSE?.topics?.[tk]?.title || (window.PORTAL_BANK?.topics?.[tk]) || `Topik ${tk}`;
    return barRow(`Topik ${tk} · ${name}`, byTopic[tk], `#/bank?topic=${tk}`);
  }).join('') || '<p class="muted">Belum ada data bank soal.</p>'}</div>

  <div class="section-head"><h2>Penguasaan per level (C2 sampai C4)</h2></div>
  <div class="card rapor-list">${Object.keys(byLevel).sort().map(lk => barRow(`Level ${lk}`, byLevel[lk], `#/bank?level=${encodeURIComponent(lk)}`)).join('') || '<p class="muted">Belum ada data level.</p>'}</div>

  <div class="section-head"><h2>Riwayat simulasi (${hist.length})</h2></div>
  ${hist.length ? `<div class="table-wrap"><table class="xp-rules"><thead><tr><th>Waktu</th><th>Paket</th><th>Skor</th><th>Poin</th></tr></thead><tbody>${hist.map(h => `<tr><td>${esc(new Date(h.at).toLocaleString('id-ID'))}</td><td>${esc(h.title)}</td><td><b>${h.score}%</b></td><td>${fmtNum(h.got)} / ${h.max}</td></tr>`).join('')}</tbody></table></div>` : '<p class="muted">Belum ada simulasi yang dikumpulkan.</p>'}`);
}

Object.assign(CORE, { ujian, raporPage });
})();
