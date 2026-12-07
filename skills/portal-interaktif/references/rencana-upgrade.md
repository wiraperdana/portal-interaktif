# Rencana upgrade boilerplate dan skill

Status per 30 November 2026: **Gelombang 0 inti (#1, #2, #3, #4, #5, #7, #8, #9) sudah dikerjakan dan lulus QA Playwright** (`regresi-linear --compare` 14 rute 0 masalah; portal uji dua lantai 9 rute 0 masalah). Butir di bawah yang belum pindah ke bagian "Sudah dikerjakan" masih berstatus **direncanakan**. Jangan menulis `content.js` seolah fitur yang masih direncanakan sudah tersedia.

Rencana ini menyatukan kebutuhan portal mata kuliah multi-topik dengan bank soal besar, hasil audit teknis boilerplate dan QA, serta temuan riset fitur pasar *AI course builder* (2025 sampai 2026). Semua upgrade dikerjakan di `boilerplate/`, `scripts/`, dan `templates/` supaya seluruh portal mewarisinya.

## Gelombang 0: Fondasi multi-topik, latihan ujian, dan keterawatan kode

| # | Upgrade | Yang berubah | Kenapa |
|---|---|---|---|
| 1 | **Mode multi-topik (dua lantai)** | Satu portal memuat `content/topik-N.js` sesuai topik yang dibuka. Lantai mata kuliah (Semua topik, Bank soal, Simulasi, Rapor) terpisah dari lantai topik. `course.topics[n].href` boleh menunjuk topik di portal yang sama | Kuis lintas topik dan rapor butuh progres di satu `localStorage` tanpa menempel pada bingkai satu topik |
| 2 | **Bank soal `bank.js` dan generator angka** | Soal 4 atau 5 opsi dengan field `id`, `topic`, `module`, `level` (C2, C3, C4), `stem`, `options`, `answer`, `explain`, `distractors`, `source` (berkas dan halaman/slide), dan `origin`. Halaman latihan dengan saringan ringkas satu baris di HP, ditambah generator angka tak terbatas untuk topik kuantitatif | Latihan setara ujian butuh puluhan soal per topik, jauh di atas 5 soal kuis modul |
| 3 | **Simulasi terpadu (Evaluasi Akhir) dan Rapor** | Satu mesin bertimer yang menyatukan Mode Ujian dan simulasi bank dengan pilihan lingkup, preset ujian dari `examFormat` per paruh semester, timer, dan rapor per topik serta per level yang menunjuk modul untuk diulang | Menghilangkan tumpang tindih dua mode bertimer dan menyiapkan UTS/UAS |
| 4 | **Impor XMind** | `scripts/xmind2mindmap.cjs` membaca `content.json` di dalam `.xmind` (pohon `rootTopic.children.attached`) dan menulis `mindmaps.js`. Muncul tab "Mindmap topik" dengan tombol unduh `.xmind`. Node rentang slide bisa diklik ke modul | Mindmap buatan pengguna tetap menjadi sumber kebenaran, portal hanya menampilkannya |
| 5 | **Pemeriksa bank soal dan audit isi otomatis di `qa.py`** | QA menolak soal kembar, sebaran kunci yang timpang (baik kuis modul maupun bank soal), `source` ke slide yang tidak ada, porsi level menyimpang, em dash (`\u2014`), istilah tanpa definisi di `glossary`, gambar hilang/yatim, kunci bocor di DOM `practice`, serta pelanggaran `voices`. Tambah flag `--screenshots` untuk desktop (1360 px) dan HP (390 px) | Bank ratusan soal dan puluhan modul mustahil diaudit manual secara konsisten |
| 7 | **Halaman latihan berpembahasan (`practice`) dan helper `player()`** | Jenis halaman `practice` yang mengikuti `pembahasan-soal.md`: kartu Konsep, Lembar isian, dan Tutor per langkah. Helper `player()` SVG di boilerplate dilengkapi pilihan kecepatan (0,5x, 1x, 1,5x), pintasan papan ketik, dan penghormatan `prefers-reduced-motion` | Pola latihan buku kerja beranimasi terbukti efektif dan perlu menjadi komponen baku |
| 8 | **Navigasi soal bergaya SCeLE** | Satu komponen dipakai Bank soal, Simulasi, dan Rapor. Di desktop berupa panel nomor menempel di kanan, di HP berupa bilah ringkas di bawah yang membuka lembar nomor. Status memakai bentuk dan warna (kosong, dijawab, ditandai, aktif, benar, salah). Ada tombol Tandai ragu, pintasan papan ketik, halaman ringkasan sebelum mengumpulkan, serta pemisahan tombol destruktif "Hapus jawaban" | Meniru navigasi kuis Moodle/SCeLE sehingga latihan terasa seperti ujian sebenarnya |
| 9 | **Modularisasi `app.js` ke `core/` dan parser angka bersama** | Pecah `boilerplate/app.js` ke berkas terpisah di `boilerplate/core/` (`state.js`, `ui.js`, `module.js`, `bank.js`, `exam.js`, `practice.js`, `ai.js`) yang tetap dimuat lewat `<script>` biasa agar berjalan di `file://`. Angkat parser angka pecahan (`4/3`), koma, dan titik menjadi helper bersama untuk Mode Ujian dan Lembar isian | Mencegah file monolitik melampaui 2.500 baris dan memperbaiki bug parser angka Mode Ujian yang gagal membaca pecahan |
| 10 | **Skrip sinkronisasi boilerplate (`sync-portal.sh`) dan mode produksi bertahap** | Tambah `scripts/sync-portal.sh <portal>` yang melacak versi boilerplate, mendeteksi suntingan liar di folder portal, menyalin pembaruan, lalu menjalankan `qa.py --compare`. Sediakan skrip rakit modular untuk proyek multi-topik dan dukung status terpisah per topik di kartu Semua topik (**Materi**, **Latihan**, **Bank soal**) | Mencegah kode portal menyimpang dari boilerplate dan mendukung pengerjaan bertahap (bank soal atau latihan dulu, modul menyusul) |

## Gelombang 1: Fitur belajar aktif, AI terintegrasi, dan distribusi LMS

| # | Upgrade | Yang berubah | Kenapa |
|---|---|---|---|
| 6 | **Skill pendamping** | Field `companionSkill: { name, intro, prompts: [{ topic, text }] }` dirender jadi panel di beranda dan tombol "salin prompt" per topik | Portal menghubungkan pembaca ke skill pendamping mata kuliah |
| 11 | **Ekspor SCORM 1.2 sekali perintah (`scripts/export-scorm.cjs`)** | Skrip membungkus portal statis dengan `scorm_api_wrapper.js` dan `imsmanifest.xml` menjadi berkas ZIP SCORM 1.2 yang melaporkan status selesai dan skor kuis | Membuka kompatibilitas langsung ke Moodle, SCeLE, dan LMS korporasi tanpa mengubah sifat statis portal |
| 12 | **Skenario Bercabang (`scenario`) dan AI Roleplay ber-rubrik** | Tipe unit `scenario` untuk pohon keputusan dengan konsekuensi per cabang, ditambah mode Roleplay AI di panel AI yang berperan sebagai klien, pengguna, atau penguji lalu menilai jawaban bebas dengan rubrik terstruktur | Melatih penerapan keputusan nyata pada topik manajemen, konsultansi, dan studi kasus |
| 13 | **Penilaian AI aktif, sakelar Tutor Sokratik, dan `aiContext()` hemat token** | Sambungkan tombol "Minta penilaian AI" (`#gradeBtn`) dan rubrik esai Mode Ujian ke jalur AI yang sama (dengan fallback rubrik manual). Tambah sakelar mode "Tutor Sokratik" vs "Jelaskan langsung" di Tanya AI, tombol "Bahas soal ini dengan AI" di Rapor, dan batasi `aiContext()` ke topik/modul aktif plus ringkasan daftar isi | Menghidupkan fitur yang masih mockup dan menjaga ukuran prompt tetap efisien di portal 10 sampai 16 topik |
| 14 | **Antrean *spaced review* dan ekspor/impor progres JSON** | Rapor mencatat waktu jawab, status salah, dan tanda ragu untuk menghasilkan daftar "Perlu diulang hari ini" dengan interval sederhana (1, 3, 7 hari). Tambah tombol Ekspor/Impor JSON di Pencapaian atau Rapor serta `schemaVersion` di state | Menguatkan retensi jangka panjang dan mencegah progres ratusan soal hilang saat pindah perangkat atau ganti skema |
| 15 | **Keterlacakan sumber per unit dan mode tinjau SME (`?review=1`)** | Field opsional `sources: [{ file, page }]` pada unit tampil sebagai lencana sumber ringkas. Parameter URL `?review=1` menampilkan tombol "Catat revisi" di tiap unit dan mengekspor daftar komentar peninjau sebagai JSON atau Markdown | Mengatasi beban pemeriksaan fakta (*Post-Draft Tax*) dan memudahkan SME atau dosen memberi masukan tanpa menyunting kode |
| 16 | **Halaman Ringkasan Rumus dan stylesheet cetak (`@media print`)** | Halaman bawaan yang mengompilasi `symbols`, `glossary`, `traps`, dan `oneLine` tiap topik, lengkap dengan aturan `@media print` di `style.css` untuk cetak PDF A4 rapi | Menyediakan lembar tinjauan cepat H-1 ujian secara otomatis tanpa menyusun ulang dokumen |

## Gelombang 2: Kekayaan media, multi-format kursus, dan kematangan repo publik

| # | Upgrade | Yang berubah | Kenapa |
|---|---|---|---|
| 17 | **Narasi audio tersinkronisasi per unit dan langkah `player()` (opsional)** | Field opsional `audio` per unit atau per langkah animasi + skrip pembangkit TTS lokal/API ke `assets/audio/*.opus` atau `.mp3` | Mendukung gaya belajar audio-visual selaras dengan animasi SVG |
| 18 | **Blok penelusuran kode dan preset templat per jenis kursus** | Komponen opsional cuplikan kode dengan penjelas per baris dan pertanyaan tebak keluaran, ditambah 3 preset templat di `templates/` (Akademik Standar A, Workshop Teknis, Micro-course Korporasi) | Memperluas cakupan portal ke mata kuliah pemrograman/AI dan pelatihan korporasi singkat |
| 19 | **Bundel ikon dan font lokal (100% offline) serta konfigurasi AI generik** | Pindahkan ikon Phosphor (atau sprite SVG) dan font ke `boilerplate/lib/` agar bebas CDN. Buat pengaturan endpoint, model, dan kunci Tanya AI generik untuk layanan OpenAI-compatible apa pun tanpa alamat atau label khusus satu mesin | Membuat janji jalan offline dari `file://` benar-benar tuntas dan menjaga kebersihan repo publik MIT |
| 20 | **Sinkronisasi skema, dokumentasi, dan perluasan `evals/`** | Daftarkan field `analogy` ke `content-schema.md`, templat, dan `app.js`; rapikan keterangan lama `object-fit: cover` di `qa.py` dan `qa.md`; tambah kasus eval untuk aturan cakupan dua lantai dan penyusunan bank soal C2 sampai C4 | Menjaga keselarasan antara dokumen rujukan, kode, dan pengujian otomatis skill |

## Aturan cakupan

Fitur yang mencakup lebih dari satu topik, seperti bank soal, simulasi lintas topik, dan rapor, tinggal di lantai mata kuliah, terpisah dari bingkai satu topik. Bila portal masih berupa portal satu topik, berhenti dan tanya pengguna sebelum menempelkan fitur lintas topik. Aturan ini lahir dari pengalaman 26 November 2026 ketika bank soal beberapa topik sempat tampil di bawah judul dan daftar modul satu topik saja.

## Urutan yang disarankan

1. **Gelombang 0 (prioritas utama):** 9, 7, 4, 2 dan 5 bersama, 1, 3, 8, lalu 10. Nomor 9 (modularisasi `core/`) dikerjakan lebih awal supaya penambahan fitur besar berikutnya tidak menumpuk di satu berkas monolitik. Nomor 1 mengubah cara `app.js` memuat isi sehingga wajib diuji regresi terhadap semua portal yang sudah ada memakai `qa.py --compare`.
2. **Gelombang 1:** 11 (ekspor SCORM 1.2), 13 (AI grading + Tutor Sokratik), 14 (*spaced review* + backup progres), 15 (*citation badge* + mode review), 12 (skenario bercabang + roleplay AI), 16 (ringkasan cetak), dan 6 (skill pendamping).
3. **Gelombang 2:** 19 (offline penuh + AI generik), 18 (blok kode + preset templat), 17 (narasi audio), dan 20 (sinkronisasi dokumen dan `evals/`).

## Sudah dikerjakan

| # | Upgrade | Bukti implementasi (30 November 2026) |
|---|---|---|
| 1 | **Mode multi-topik (dua lantai)** | `boilerplate/core/state.js`, `chrome.js`, `app.js`, `scripts/new-portal.sh --multi`, dan aturan cakupan di `SKILL.md` |
| 2 | **Bank soal `bank.js` dan generator angka** | `boilerplate/core/bank.js` (filter ringkas HP, saringan topik/level/asal/status, generator angka) |
| 3 | **Simulasi terpadu (Evaluasi Akhir) dan Rapor** | `boilerplate/core/exam.js` (preset ujian, timer, ringkasan kumpul, Rapor per topik dan level) |
| 4 | **Impor XMind** | `scripts/xmind2mindmap.cjs` (pembaca ZIP murni Node) dan tab Mindmap XMind + tombol unduh di `core/chrome.js` dan `core/module.js` |
| 5 | **Pemeriksa bank soal dan audit isi otomatis di `qa.py`** | `scripts/qa.py` (cek em dash, bank.js, kunci DOM `practice`, parser pecahan, multi-topik, `--screenshots`) |
| 7 | **Halaman latihan berpembahasan (`practice`) dan helper `player()`** | `boilerplate/core/practice.js` dan `PORTAL_CORE.player()` di `core/utils.js` |
| 8 | **Navigasi soal bergaya SCeLE** | `boilerplate/core/qnav.js` (panel kanan desktop, bilah ringkas + lembar bawah HP, Tandai ragu, papan ketik) |
| 9 | **Modularisasi `app.js` ke `core/` dan parser angka bersama** | `boilerplate/core/*.js` (9 berkas modular `file://`) dan `PORTAL_CORE.parseNum()` (pecahan, koma, titik) |
