// Halaman latihan berpembahasan (practice) mengikuti references/pembahasan-soal.md:
// Kartu data soal di atas, tab langkah lengket, dan tiga kartu per langkah (Konsep, Lembar isian, Tutor Sokratik).
// Kunci jawaban TIDAK pernah muncul di DOM, atribut HTML, atau komentar sebelum langkah dijawab benar.
(() => {
'use strict';
const CORE = (window.PORTAL_CORE = window.PORTAL_CORE || {});
const {
  $, $$, esc, rich, parseNum, tolOf, player,
  isMultiTopic, getContent, topicBucket, save, award,
  topicBase, frame, show,
} = CORE;

function findPractice(pid) {
  const all = window.PORTAL_PRACTICE || {};
  if (all[pid]) return all[pid];
  const C = getContent();
  if (Array.isArray(C.practice)) {
    const hit = C.practice.find(p => p.id === pid);
    if (hit) return hit;
  }
  return Object.values(all)[0] || null;
}

function practiceState(pid) {
  const b = topicBucket();
  b.practice = b.practice || {};
  if (!b.practice[pid]) b.practice[pid] = { vals: {}, checked: {}, solved: {}, tutorLogs: {} };
  const s = b.practice[pid];
  s.vals = s.vals || {}; s.checked = s.checked || {}; s.solved = s.solved || {}; s.tutorLogs = s.tutorLogs || {};
  return s;
}

function evalItem(item, rawVal) {
  if (item.type === 'text') {
    const ok = String(rawVal || '').trim().length >= (item.minChars || 25);
    return { status: ok ? 'manual' : 'empty', ok };
  }
  const v = parseNum(rawVal);
  if (v == null) return { status: 'empty', ok: false };
  if (typeof item.check === 'function') {
    const ok = !!item.check(v, rawVal);
    return { status: ok ? 'ok' : 'wrong', ok };
  }
  const ans = typeof item.answer === 'function' ? item.answer() : item.answer;
  const ok = Number.isFinite(ans) && Math.abs(v - ans) <= tolOf({ answer: ans, tol: item.tol });
  return { status: ok ? 'ok' : 'wrong', ok };
}

function practicePage(pid) {
  const P = findPractice(pid);
  const C = getContent(), T = C.topic || {}, base = topicBase();
  if (!P) {
    frame(`${base}/practice`, [[T.short || 'Topik', base || '/'], ['Buku kerja']], null, 'topic');
    show(`<div class="page-head"><h1>Buku kerja tidak ditemukan</h1><p>Halaman latihan "${esc(pid)}" belum tersedia.</p></div>`);
    return;
  }

  frame(`${base}/practice/${P.id}`, [[T.short || `Topik ${P.topic || ''}`, base || '/'], ['Buku kerja'], [P.title]], null, 'topic');
  const st = practiceState(P.id);
  let activeStep = 0;

  const draw = () => {
    const step = P.steps[activeStep];
    const items = (step.worksheet && step.worksheet.items) || [];
    const checkedMap = st.checked[step.id] || {};
    const isSolved = !!st.solved[step.id];

    const stepTabs = `<nav class="pr-tabs" aria-label="Langkah latihan">${P.steps.map((s, idx) => {
      const done = !!st.solved[s.id];
      return `<button type="button" class="pr-tab ${idx === activeStep ? 'on' : ''} ${done ? 'done' : ''}" data-step="${idx}" ${idx === activeStep ? 'aria-current="step"' : ''}>
        <span class="n">${idx + 1}</span><span>${esc(s.label || s.title)}</span>${done ? '<i class="ph ph-check-circle" aria-hidden="true"></i>' : ''}
      </button>`;
    }).join('')}</nav>`;

    const dataCard = P.dataCard ? `<section class="card pr-data">
      <div class="pr-eyebrow">Data soal</div>
      <h2>${esc(P.dataCard.title || 'Data soal latihan')}</h2>
      <div class="pr-data-grid">
        <div>${P.dataCard.html || `<p>${rich(P.dataCard.body || '')}</p>`}
          ${P.dataCard.rules ? `<p class="muted pr-rules">${rich(P.dataCard.rules)}</p>` : ''}
        </div>
        ${P.dataCard.svg ? `<div class="pr-plot">${P.dataCard.svg}</div>` : ''}
      </div>
      ${P.analogy ? `<details class="reveal pr-analogy-map"><summary><i class="ph ph-caret-right" aria-hidden="true"></i>Dunia analogi: ${esc(P.analogy.world)}</summary><div class="inner"><ul class="pr-map">${(P.analogy.map || []).map(([a, b]) => `<li><span>${esc(a)}</span><i class="ph ph-arrow-right" aria-hidden="true"></i><b>${esc(b)}</b></li>`).join('')}</ul></div></details>` : ''}
    </section>` : '';

    const c = step.concept || {};
    const conceptCard = `<section class="card pr-card" id="pr-konsep">
      <div class="pr-eyebrow">Konsep · Bekal sebelum mengerjakan</div>
      <h2>${esc(step.title)} ${step.slideRef ? `<span class="pr-ref">${esc(step.slideRef)}</span>` : ''}</h2>
      ${c.intro ? `<p>${rich(c.intro)}</p>` : ''}
      ${c.notation && c.notation.length ? `<div class="unit-symbols"><span class="unit-label"><i class="ph ph-function" aria-hidden="true"></i>Cara membaca notasi</span><dl>${c.notation.map(([sym, read]) => `<div><dt>${rich(sym)}</dt><dd>${rich(read)}</dd></div>`).join('')}</dl></div>` : ''}
      ${c.exampleBody || c.exampleHtml ? `<div class="unit-example"><span class="unit-label"><i class="ph ph-lightbulb" aria-hidden="true"></i>${esc(c.exampleTitle || 'Contoh kecil (data berbeda dari soal latihan)')}</span>${c.exampleHtml || `<p>${rich(c.exampleBody)}</p>`}</div>` : ''}
      ${c.animMount ? `<div class="pr-anim" id="prAnimExample" data-anim="${esc(c.animMount)}"></div>` : ''}
      ${c.analogyNote ? `<div class="pr-note"><strong>Analogi</strong><p>${rich(c.analogyNote)}</p></div>` : ''}
      ${c.whyImportant ? `<div class="pr-note pr-why"><strong>Kenapa ini penting</strong><p>${rich(c.whyImportant)}</p></div>` : ''}
      ${c.pitfalls && c.pitfalls.length ? `<div class="unit-mistakes"><span class="unit-label"><i class="ph ph-warning-circle" aria-hidden="true"></i>Jebakan dan cek mandiri</span><ul>${c.pitfalls.map(x => `<li>${rich(x)}</li>`).join('')}</ul></div>` : ''}
    </section>`;

    const ws = step.worksheet || {};
    const fieldRows = items.map((it, idx) => {
      const key = `${step.id}:${it.id}`;
      const val = st.vals[key] || '';
      const chk = checkedMap[it.id];
      const cls = chk === 'ok' ? 'right' : chk === 'wrong' ? 'wrong' : '';
      if (it.type === 'text') {
        return `<div class="pr-field pr-field-wide">
          <label for="prf-${idx}"><span>${rich(it.label)}</span></label>
          <textarea id="prf-${idx}" data-pr-item="${esc(it.id)}" placeholder="Tulis penjelasanmu dengan kalimat sendiri, lalu minta masukan Tutor di bawah.">${esc(val)}</textarea>
        </div>`;
      }
      return `<label class="pr-field">
        <span>${rich(it.label)}${it.unit ? ` <small class="muted">(${esc(it.unit)})</small>` : ''}</span>
        <input class="${cls}" inputmode="decimal" autocomplete="off" data-pr-item="${esc(it.id)}" value="${esc(val)}" placeholder="${esc(it.placeholder || 'angka atau pecahan, mis. 4/3')}">
      </label>`;
    }).join('');

    const hintsHtml = (ws.hints || []).map((h, idx) =>
      `<details class="reveal"><summary><i class="ph ph-caret-right" aria-hidden="true"></i>Petunjuk ${idx + 1}${h.title ? ` · ${esc(h.title)}` : ''}</summary><div class="inner"><p>${rich(h.body)}</p></div></details>`
    ).join('');

    const statusLine = st._lastMsg && st._lastStep === step.id ? `<p class="pr-status ${isSolved ? 'ok' : ''}">${rich(st._lastMsg)}</p>` : '';

    const worksheetCard = `<section class="card pr-card" id="pr-lembar">
      <div class="pr-eyebrow">Lembar isian</div>
      <h2>Kerjakan langkah ${activeStep + 1}</h2>
      ${ws.intro ? `<p>${rich(ws.intro)}</p>` : ''}
      ${ws.htmlBefore || ''}
      <div class="pr-fields">${fieldRows}</div>
      <div class="actions">
        <button class="btn" type="button" id="prCheckBtn"><i class="ph ph-check-circle" aria-hidden="true"></i>Periksa isian</button>
        <button class="btn ghost small" type="button" id="prResetStep">Kosongkan langkah ini</button>
      </div>
      ${statusLine}
      ${isSolved && ws.postAnimMount ? `<div class="pr-anim pr-anim-solved" id="prAnimSolved" data-anim="${esc(ws.postAnimMount)}"></div>` : ''}
      ${isSolved && ws.nextLink ? `<p class="pr-next-note"><i class="ph ph-arrow-right" aria-hidden="true"></i>${rich(ws.nextLink)}</p>` : ''}
      ${hintsHtml ? `<div class="pr-hints">${hintsHtml}</div>` : ''}
    </section>`;

    const tLog = st.tutorLogs[step.id] || [];
    const tutorCard = `<section class="card pr-card" id="pr-tutor">
      <div class="pr-eyebrow">Tutor Sokratik</div>
      <h2>Butuh petunjuk tanpa bocoran kunci?</h2>
      <p class="muted">Tutor melihat status isianmu (benar, salah, atau kosong) dan memberi pertanyaan pancingan serta contoh dengan angka lain. Kunci jawaban tidak pernah dibocorkan.</p>
      <div class="ai-thread pr-tutor-thread" aria-live="polite">
        ${tLog.length ? tLog.map(m => `<div class="ai-msg ${m.role === 'user' ? 'ai-user' : ''}"><i class="ph ph-${m.role === 'user' ? 'user' : 'sparkle'}" aria-hidden="true"></i><div class="ai-text">${m.role === 'user' ? `<p>${esc(m.text)}</p>` : CORE.aiMd(m.text)}</div></div>`).join('') : '<p class="muted">Ceritakan bagian mana yang membuatmu ragu, atau klik "Periksa isian" dulu lalu tanya langkah merah pertama.</p>'}
      </div>
      <form class="ai-compose pr-tutor-form" id="prTutorForm">
        <label class="sr" for="prTutorIn">Tanya Tutor</label>
        <textarea id="prTutorIn" rows="2" placeholder="Contoh: Kenapa baris kedua saya masih salah?"></textarea>
        <div class="ai-compose-actions"><button class="btn small" type="submit" id="prTutorSend">Tanya Tutor</button></div>
      </form>
      <p class="muted pr-tutor-fallback">Jika AI sedang tidak tersambung, petunjuk bertahap di Lembar isian tetap bisa dipakai penuh.</p>
    </section>`;

    show(`<div class="pr-wrap">
      <div class="page-head">
        <h1>${esc(P.title)}</h1>
        <p>${rich(P.intro || '')}</p>
        <div class="actions"><button class="btn ghost small" type="button" id="prResetAll">Kosongkan seluruh buku kerja</button></div>
      </div>
      ${dataCard}
      ${stepTabs}
      ${conceptCard}
      ${worksheetCard}
      ${tutorCard}
    </div>`);

    // Bind tabs
    $$('.pr-tab').forEach(btn => btn.onclick = () => { activeStep = +btn.dataset.step; draw(); });

    // Bind inputs auto-save
    $$('[data-pr-item]').forEach(inp => {
      inp.oninput = () => {
        st.vals[`${step.id}:${inp.dataset.prItem}`] = inp.value;
        save();
      };
    });

    // Check answers without revealing keys
    $('#prCheckBtn').onclick = () => {
      const numericItems = items.filter(it => it.type !== 'text');
      const resMap = {};
      let okN = 0, wrongN = 0, emptyN = 0, firstWrong = null;
      numericItems.forEach(it => {
        const val = st.vals[`${step.id}:${it.id}`] || '';
        const r = evalItem(it, val);
        resMap[it.id] = r.status;
        if (r.status === 'ok') okN++;
        else if (r.status === 'wrong') { wrongN++; if (!firstWrong) firstWrong = it.label; }
        else emptyN++;
      });
      st.checked[step.id] = resMap;
      const allOk = numericItems.length > 0 && okN === numericItems.length;
      if (allOk) {
        st.solved[step.id] = true;
        st._lastMsg = `Semua ${okN} isian benar.${ws.postAnimMount ? ' Animasi data soal sudah terbuka di bawah.' : ''}`;
        award(`pr-${P.id}-${step.id}`, 15, `Langkah ${activeStep + 1} buku kerja tuntas`);
      } else {
        const parts = [`${okN} dari ${numericItems.length} benar`];
        if (wrongN) parts.push(`${wrongN} perlu diperbaiki`);
        if (emptyN) parts.push(`${emptyN} masih kosong`);
        const propNote = firstWrong ? ` Perbaiki sel merah pertama (${firstWrong}) lebih dulu karena kesalahan awal bisa menjalar ke langkah berikutnya.` : '';
        st._lastMsg = `${parts.join(', ')}.${propNote}`;
      }
      st._lastStep = step.id;
      save();
      draw();
    };

    $('#prResetStep').onclick = () => {
      items.forEach(it => delete st.vals[`${step.id}:${it.id}`]);
      delete st.checked[step.id];
      delete st.solved[step.id];
      st._lastMsg = '';
      save(); draw();
    };
    $('#prResetAll').onclick = () => {
      if (!confirm('Kosongkan semua isian di buku kerja ini?')) return;
      st.vals = {}; st.checked = {}; st.solved = {}; st._lastMsg = '';
      save(); draw();
    };

    // Mount SVG animations via PORTAL_SIMS (passing kit.player)
    const SIMS = window.PORTAL_SIMS || {};
    $$('[data-anim]').forEach(el => {
      const fn = SIMS[el.dataset.anim];
      if (fn && typeof fn.mount === 'function') fn.mount(el, CORE.simKit(el.dataset.anim));
      else if (typeof fn === 'function') fn(el, CORE.simKit(el.dataset.anim));
    });

    // Tutor Sokratik
    $('#prTutorForm').onsubmit = async e => {
      e.preventDefault();
      const q = $('#prTutorIn').value.trim();
      if (!q) return;
      $('#prTutorIn').value = '';
      const summary = items.map(it => {
        const val = st.vals[`${step.id}:${it.id}`] || '';
        const chk = (st.checked[step.id] || {})[it.id] || (val.trim() ? 'belum dicek' : 'kosong');
        const labelSt = chk === 'ok' ? 'BENAR' : chk === 'wrong' ? 'SALAH' : chk;
        return `- ${it.label}: isian="${val || '(kosong)'}", status=${labelSt}`;
      }).join('\n');
      const sys = [
        'Kamu Tutor Sokratik untuk buku kerja latihan mandiri.',
        'Aturan wajib:',
        '1. Dilarang menyebut nilai jawaban atau kunci secara langsung maupun tidak langsung.',
        '2. Benarkan isian yang sudah BENAR, tunjuk isian SALAH pertama, ajukan pertanyaan pancingan, dan beri contoh dengan angka lain.',
        '3. Jawab dalam Bahasa Indonesia yang hangat, jelas, tanpa em dash, maksimal sekitar 150 kata.',
        step.slideRef ? `Rujukan sumber: ${step.slideRef}.` : '',
        step.tutor?.systemContext || '',
        'Status lembar isian pembaca saat ini:',
        summary,
      ].filter(Boolean).join('\n');

      st.tutorLogs[step.id] = st.tutorLogs[step.id] || [];
      st.tutorLogs[step.id].push({ role: 'user', text: q });
      const ans = { role: 'assistant', text: 'Sedang menyusun petunjuk...' };
      st.tutorLogs[step.id].push(ans);
      draw();
      if (CORE.aiDirect) {
        ans.text = await CORE.aiDirect(sys, q);
      } else {
        ans.text = 'Jalur AI belum tersedia. Gunakan petunjuk bertahap di Lembar isian untuk memeriksa langkahmu.';
      }
      save(); draw();
    };
  };

  draw();
}

CORE.practicePage = practicePage;
})();
