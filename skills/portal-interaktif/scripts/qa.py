#!/usr/bin/env python3
"""QA otomatis portal belajar hasil boilerplate /portal-interaktif.

Pakai:
  python3 qa.py <folder-portal>                              # periksa satu portal (satu-topik atau multi-topik)
  python3 qa.py <folder-portal> --compare <folder-b>         # bandingkan struktur dua portal, halaman demi halaman
  python3 qa.py <folder-portal> --screenshots <folder-out>   # simpan tangkapan layar desktop (1360) dan HP (390)
  python3 qa.py <folder-portal> --static-only                # hanya pemeriksaan statis (em dash, bank, JS) tanpa Playwright

Yang diperiksa:
  1. Error JavaScript di setiap rute (lantai mata kuliah dan lantai topik).
  2. Rasio gambar dan keutuhan notasi matematika KaTeX ($...$ tidak tertinggal mentah).
  3. Scroll horizontal di lebar HP 390 px.
  4. Node mindmap (otomatis dan XMind) yang saling tumpuk.
  5. Alur selesai modul: lima soal benar + penjelasan 40 karakter menandai modul selesai.
  6. Isi wajib modul, penurunan interaktif, generator soal ujian (termasuk parser pecahan).
  7. Bank soal (window.PORTAL_BANK): id kembar, stem kembar, opsi/kunci valid, sebaran kunci, field explain/source.
  8. Larangan em dash (\\u2014) di content.js, content/*.js, sims.js, bank.js, practice.js.
  9. Keamanan halaman practice: kunci jawaban tidak tampil di DOM sebelum langkah diselesaikan.
Kode keluar 0 berarti semua pemeriksaan gagal = 0.
"""
import collections, json, pathlib, re, sys

SIG_JS = """() => {
  const q = s => document.querySelectorAll(s).length;
  const m = document.querySelector('#main');
  return { units: q('#main .unit'), figures: q('#main .figure'), art: q('#main .art'), slides: q('#main .unit-slide'),
    sims: q('#main .sim'), mm: q('#main .mmx-node'), parts: q('#main .part'), chips: q('#main .chip'),
    beats: q('#main .beat'), mapping: q('#main .mapping-table li'), qdots: q('#main .qdot'),
    text: (m ? m.innerText : '').replace(/\\s+/g, ' ').trim().length };
}"""
RATIO_JS = """() => [...document.querySelectorAll('#main img')].filter(i => i.complete && i.naturalWidth && i.clientWidth && getComputedStyle(i).objectFit !== 'cover')
  .map(i => ({ src: i.getAttribute('src'), want: i.naturalWidth / i.naturalHeight, got: i.clientWidth / i.clientHeight }))
  .filter(r => Math.abs(r.want - r.got) / r.want > 0.02)"""
MATH_JS = r"""() => { const w = document.createTreeWalker(document.querySelector('#main') || document.body, NodeFilter.SHOW_TEXT);
  let raw = 0, sample = ''; for (let n; (n = w.nextNode());) { const p = n.parentElement;
    if (!p || p.closest('textarea, script, style, code, pre, .katex')) continue;
    if (/\$[^$\s][^$]*\$/.test(n.data)) { raw++; sample = sample || n.data.slice(0, 60); } }
  return { errors: document.querySelectorAll('#main .katex-error').length, raw, sample }; }"""
OVERLAP_JS = """() => { let n = 0; document.querySelectorAll('.mmx:not(.is-outline)').forEach(map => {
  const r = [...map.querySelectorAll('.mmx-node')].filter(e => e.offsetParent).map(e => e.getBoundingClientRect());
  for (let a = 0; a < r.length; a++) for (let b = a + 1; b < r.length; b++) {
    const x = Math.min(r[a].right, r[b].right) - Math.max(r[a].left, r[b].left), y = Math.min(r[a].bottom, r[b].bottom) - Math.max(r[a].top, r[b].top);
    if (x > 2 && y > 2) n++; } }); return n; }"""


def check_static(folder):
    folder = pathlib.Path(folder).resolve()
    fails, warns = [], []
    # 8. Cek em dash di berkas isi (mengabaikan komentar yang memang menyebut aturan em dash? tidak: isi tidak boleh memuat em dash sama sekali)
    targets = [folder / f for f in ('content.js', 'course.js', 'bank.js', 'sims.js', 'practice.js', 'mindmaps.js')]
    cdir = folder / 'content'
    if cdir.is_dir():
        targets.extend(sorted(cdir.glob('*.js')))
    for fp in targets:
        if not fp.is_file():
            continue
        txt = fp.read_text(encoding='utf-8', errors='ignore')
        cnt = txt.count('\u2014')
        if cnt:
            fails.append(f'{fp.relative_to(folder)}: ditemukan {cnt} karakter em dash (\\u2014)')

    # 7. Pemeriksaan statis bank.js (JSON setelah window.PORTAL_BANK = ...)
    bp = folder / 'bank.js'
    if bp.is_file():
        raw = bp.read_text(encoding='utf-8', errors='ignore')
        m = re.search(r'window\.PORTAL_BANK\s*=\s*(\{[\s\S]*\})\s*;?', raw)
        if m:
            try:
                bank = json.loads(m.group(1))
                items = bank.get('items', [])
                if items:
                    ids = collections.Counter(q.get('id') for q in items)
                    dups = [k for k, v in ids.items() if v > 1]
                    if dups:
                        fails.append(f'bank.js: {len(dups)} id soal kembar, contoh {dups[:3]}')
                    stems = collections.Counter(re.sub(r'\s+', ' ', str(q.get('stem', '')).strip().lower()) for q in items)
                    dup_s = [k[:40] for k, v in stems.items() if v > 1]
                    if dup_s:
                        fails.append(f'bank.js: {len(dup_s)} teks soal kembar, contoh "{dup_s[0]}"')
                    ans_dist = collections.Counter()
                    for q in items:
                        qid = q.get('id', '?')
                        opts = q.get('options', [])
                        ans = q.get('answer', -1)
                        if len(opts) not in (4, 5):
                            fails.append(f'bank.js {qid}: jumlah opsi {len(opts)}, harus 4 atau 5')
                        if not (isinstance(ans, int) and 0 <= ans < len(opts)):
                            fails.append(f'bank.js {qid}: kunci jawaban {ans} di luar rentang opsi')
                        else:
                            ans_dist[ans] += 1
                        if not q.get('explain'):
                            fails.append(f'bank.js {qid}: field explain kosong')
                        if not q.get('source'):
                            warns.append(f'bank.js {qid}: field source kosong')
                    if len(items) >= 20 and ans_dist:
                        top_k, top_n = ans_dist.most_common(1)[0]
                        if top_n / len(items) > 0.42:
                            warns.append(f'bank.js: sebaran kunci timpang, opsi indeks {top_k} muncul {top_n}/{len(items)} ({top_n*100//len(items)}%)')
            except Exception as exc:
                fails.append(f'bank.js: gagal memparse JSON ({exc})')
    return fails, warns


def discover_routes(page):
    multi = page.evaluate("!!window.PORTAL_COURSE")
    has_bank = page.evaluate("!!(window.PORTAL_BANK && window.PORTAL_BANK.items && window.PORTAL_BANK.items.length)")
    if multi:
        rts = ['#/kursus', '#/simulasi', '#/rapor', '#/pencapaian', '#/tanya']
        if has_bank:
            rts.insert(1, '#/bank')
        topics = page.evaluate("Object.keys(window.PORTAL_COURSE.topics || {})")
        for t in topics:
            rts.append(f'#/topik/{t}')
        practs = page.evaluate("Object.values(window.PORTAL_PRACTICE || {}).map(p => [p.topic, p.id])")
        for t, pid in practs:
            rts.append(f'#/topik/{t}/practice/{pid}')
        return rts, True
    n = page.evaluate("(window.CONTENT || window.PORTAL || {modules:[]}).modules.length")
    extra = ['#/persiapan'] if page.evaluate("!!(window.CONTENT && window.CONTENT.prep)") else []
    if has_bank:
        extra += ['#/bank', '#/rapor']
    practs = page.evaluate("Object.keys(window.PORTAL_PRACTICE || {})")
    for pid in practs:
        extra.append(f'#/practice/{pid}')
    return ['#/', '#/kursus', '#/latihan', '#/ujian', '#/pencapaian', '#/tanya'] + extra + [f'#/modul/{i}' for i in range(1, n + 1)], False


def visit(page, url, route):
    page.goto(f'{url}{route}')
    page.wait_for_timeout(380)
    for _ in range(2):
        page.evaluate("document.querySelectorAll('.mmx-all').forEach(b => { if (!/Buka/.test(b.getAttribute('aria-label') || '')) b.click(); })")
        page.evaluate("document.querySelectorAll('.mmx-all').forEach(b => { if (/Buka/.test(b.getAttribute('aria-label') || '')) b.click(); })")
        page.wait_for_timeout(120)


def check_modules(C, fails, warns, prefix=''):
    glossary = {k.lower() for k in (C.get('glossary') or {}).keys()}
    for i, m in enumerate(C.get('modules', [])):
        tag = f'{prefix}Modul {i + 1:02d}'
        if len(m.get('quiz', [])) != 5:
            fails.append(f'{tag}: kuis {len(m.get("quiz", []))} soal, harus 5')
        for k, q in enumerate(m.get('quiz', [])):
            if len(q.get('options', [])) != 5:
                fails.append(f'{tag} soal {k + 1}: {len(q.get("options", []))} opsi, harus 5')
        for key in ('beats', 'concept', 'mapping', 'recall', 'answer'):
            if not (m.get('inti') or {}).get(key):
                fails.append(f'{tag}: inti.{key} kosong')
        for t in m.get('terms', []):
            tl = t.lower()
            short = re.sub(r'\s*\(.*\)$', '', tl)
            if tl not in glossary and short not in glossary:
                warns.append(f'{tag}: istilah "{t}" di terms belum punya definisi di glossary')
        for k, u in enumerate(m.get('sections', [])):
            for key in ('title', 'brief', 'question', 'example', 'define', 'check'):
                if not u.get(key):
                    fails.append(f'{tag} unit {k + 1}: {key} kosong')
            for j, st in enumerate((u.get('derive') or {}).get('steps', [])):
                if not (0 <= st.get('key', -1) < len(st.get('options', []))):
                    fails.append(f'{tag} unit {k + 1}: derive langkah {j + 1} kunci di luar opsi')


def check(folder, screenshots_dir=None, static_only=False):
    folder = pathlib.Path(folder).resolve()
    fails, warns = check_static(folder)
    sigs = {}
    if static_only:
        return fails, warns, sigs
    from playwright.sync_api import sync_playwright
    url = folder.joinpath('index.html').as_uri()
    shot_dir = pathlib.Path(screenshots_dir).resolve() if screenshots_dir else None
    if shot_dir:
        shot_dir.mkdir(parents=True, exist_ok=True)

    with sync_playwright() as p:
        b = p.chromium.launch()
        page = b.new_page(viewport={'width': 1360, 'height': 900})
        errs = []
        page.on('pageerror', lambda e: errs.append(str(e)))
        page.goto(url); page.wait_for_timeout(350)
        page.evaluate("localStorage.clear()")

        # Uji parser pecahan bila tersedia di PORTAL_CORE
        frac_ok = page.evaluate("""() => {
          if (!window.PORTAL_CORE || !window.PORTAL_CORE.parseNum) return true;
          const p = window.PORTAL_CORE.parseNum;
          return Math.abs(p('4/3') - 4/3) < 1e-9 && Math.abs(p('1,25') - 1.25) < 1e-9 && Math.abs(p('-5/2') + 2.5) < 1e-9 && p('abc') === null;
        }""")
        if not frac_ok:
            fails.append('Parser angka PORTAL_CORE.parseNum gagal membaca pecahan atau desimal koma')

        rts, multi = discover_routes(page)
        if not multi:
            C = page.evaluate("window.CONTENT || null")
            if C:
                check_modules(C, fails, warns)
        else:
            # Kunjungi tiap topik untuk memeriksa modul yang tersedia
            for t in page.evaluate("Object.keys(window.PORTAL_COURSE.topics || {})"):
                visit(page, url, f'#/topik/{t}')
                C = page.evaluate("window.PORTAL_CORE ? window.PORTAL_CORE.getContent() : null")
                if C and C.get('modules'):
                    check_modules(C, fails, warns, prefix=f'Topik {t} ')
                    for mi in range(1, len(C['modules']) + 1):
                        rts.append(f'#/topik/{t}/modul/{mi}')

        gens = page.evaluate("""() => (window.PORTAL_EXAM && window.PORTAL_EXAM.generators || []).map(g => {
          let bad = 0; for (let t = 0; t < 30; t++) { const s = g.make(Math.random); if (!s.text || !s.fields.length || s.fields.some(f => !Number.isFinite(f.answer))) bad++; }
          return [g.title, bad]; })""")
        for title, bad in gens:
            if bad:
                fails.append(f'Generator ujian "{title}": {bad} dari 30 soal punya jawaban bukan angka')

        for r in rts:
            errs.clear(); visit(page, url, r)
            sigs[r] = page.evaluate(SIG_JS)
            if errs:
                fails.append(f'{r}: error JS {errs[0]}')
            bad = page.evaluate(RATIO_JS)
            if bad:
                fails.append(f'{r}: {len(bad)} gambar rasionya berubah, contoh {bad[0]["src"]}')
            broken = page.evaluate("""async () => {
                const imgs = [...document.querySelectorAll('#main img')];
                imgs.forEach(i => { if (i.loading === 'lazy') i.loading = 'eager'; });
                await Promise.all(imgs.map(i => i.complete ? Promise.resolve() : new Promise(res => { i.onload = res; i.onerror = res; setTimeout(res, 1500); })));
                return imgs.filter(i => !i.complete || !i.naturalWidth).map(i => i.getAttribute('src'));
            }""")
            if broken:
                fails.append(f'{r}: {len(broken)} gambar gagal dimuat (broken), contoh {broken[0]}')
            ov = page.evaluate(OVERLAP_JS)
            if ov:
                fails.append(f'{r}: {ov} pasang node mindmap bertumpuk')
            left = page.evaluate("document.querySelectorAll('.sim-mount').length")
            if left:
                fails.append(f'{r}: {left} simulasi tidak terpasang (nama tidak ada di PORTAL_SIMS atau sims.js error)')
            mx = page.evaluate(MATH_JS)
            if mx['errors']:
                fails.append(f'{r}: {mx["errors"]} rumus KaTeX gagal dirender')
            if mx['raw']:
                fails.append(f'{r}: {mx["raw"]} teks $...$ tidak dirender, contoh "{mx["sample"]}"')
            # 9. Keamanan kunci halaman practice
            if '/practice/' in r:
                leaked = page.evaluate("""() => {
                  const html = document.querySelector('#pr-lembar')?.innerHTML || '';
                  return /data-answer|data-key|kunci=/i.test(html);
                }""")
                if leaked:
                    fails.append(f'{r}: atribut kunci jawaban bocor di DOM lembar isian practice')
            if shot_dir:
                slug = re.sub(r'[^a-zA-Z0-9]+', '_', r).strip('_') or 'root'
                page.screenshot(path=str(shot_dir / f'desktop_{slug}.png'), full_page=False)

        # 3. Lebar HP 390 px
        page.set_viewport_size({'width': 390, 'height': 844})
        for r in rts:
            visit(page, url, r)
            w = page.evaluate("document.documentElement.scrollWidth")
            if w > 391:
                fails.append(f'{r}: scroll horizontal di 390 px (lebar {w})')
            if shot_dir:
                slug = re.sub(r'[^a-zA-Z0-9]+', '_', r).strip('_') or 'root'
                page.screenshot(path=str(shot_dir / f'mobile_{slug}.png'), full_page=False)

        # 5. Alur selesai modul 1 (untuk mode satu-topik yang punya modul)
        if not multi:
            C = page.evaluate("window.CONTENT || null")
            quiz = C['modules'][0]['quiz'] if C and C.get('modules') else page.evaluate("window.MODULE_QUESTIONS ? window.MODULE_QUESTIONS[0] : null")
            if quiz:
                page.set_viewport_size({'width': 1360, 'height': 900})
                page.goto(f'{url}#/modul/1/cek-soal'); page.wait_for_timeout(300)
                for k, q in enumerate(quiz):
                    page.click(f'#quiz .qdot[data-go="{k}"]')
                    page.click(f'#quiz .option[data-k="{q["key"]}"]')
                page.fill('#recall', 'Penjelasan uji otomatis yang panjangnya lebih dari empat puluh karakter.')
                page.wait_for_timeout(200)
                done = page.evaluate("document.querySelector('#completePanel')?.classList.contains('is-done')")
                if not done:
                    fails.append('Alur selesai: Modul 01 tidak tertandai selesai setelah kuis benar dan penjelasan ditulis')
        b.close()
    return fails, warns, sigs


def main():
    args = sys.argv[1:]
    if not args:
        print(__doc__); sys.exit(2)
    shot = args[args.index('--screenshots') + 1] if '--screenshots' in args else None
    static_only = '--static-only' in args
    fails, warns, sigs = check(args[0], screenshots_dir=shot, static_only=static_only)
    if '--compare' in args and not static_only:
        other = args[args.index('--compare') + 1]
        _, _, sigs_b = check(other)
        for r in sigs:
            if r in sigs_b and sigs[r] != sigs_b[r]:
                diff = {k: (sigs[r][k], sigs_b[r].get(k)) for k in sigs[r] if sigs[r][k] != sigs_b[r].get(k)}
                print(f'BEDA {r}: {json.dumps(diff, ensure_ascii=False)}')
    for w in warns:
        print('PERINGATAN', w)
    for f in fails:
        print('GAGAL', f)
    print(f'{len(fails)} masalah, {len(warns)} peringatan. {len(sigs)} rute diperiksa.')
    sys.exit(1 if fails else 0)


if __name__ == '__main__':
    main()
