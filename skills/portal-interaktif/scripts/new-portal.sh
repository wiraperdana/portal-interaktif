#!/usr/bin/env bash
# Salin boilerplate portal ke folder tujuan baru.
# Pakai: new-portal.sh <folder-tujuan> [--multi]
# Folder tujuan tidak boleh sudah berisi index.html, supaya portal yang ada tidak tertimpa.
set -euo pipefail
here="$(cd "$(dirname "$0")/.." && pwd)"
dest="${1:?pakai: new-portal.sh <folder-tujuan> [--multi]}"
mode="${2:-}"
if [ -e "$dest/index.html" ]; then
  echo "Berhenti: $dest/index.html sudah ada. Pilih folder lain atau hapus dulu secara sadar." >&2
  exit 1
fi
mkdir -p "$dest/assets" "$dest/lib" "$dest/core" "$dest/source-art"
cp "$here/boilerplate/index.html" "$here/boilerplate/app.js" "$here/boilerplate/style.css" "$dest/"
cp "$here/boilerplate/core/"*.js "$dest/core/"
cp "$here/boilerplate/lib/mindmap.js" "$here/boilerplate/lib/mindmap.css" "$dest/lib/"
cp -R "$here/boilerplate/lib/katex" "$dest/lib/"

# Berkas opsional bawaan (kosong supaya tidak muncul 404 saat dibuka dari file://).
printf '%s\n' '// Ukuran asli tiap gambar di assets/. Dihasilkan scripts/image-sizes.cjs, jangan disunting tangan.' 'window.IMAGE_SIZES = {};' > "$dest/images.js"
printf '%s\n' '// Simulasi khusus topik. Kosong sampai topik ini membutuhkannya. Lihat references/simulasi.md.' 'window.PORTAL_SIMS = {};' > "$dest/sims.js"
printf '%s\n' '// Bank soal opsional (window.PORTAL_BANK).' > "$dest/bank.js"
printf '%s\n' '// Mindmap XMind opsional (dihasilkan scripts/xmind2mindmap.cjs).' 'window.PORTAL_MINDMAPS = {};' > "$dest/mindmaps.js"
printf '%s\n' '// Halaman latihan berpembahasan opsional (window.PORTAL_PRACTICE).' 'window.PORTAL_PRACTICE = {};' > "$dest/practice.js"

if [ "$mode" = "--multi" ]; then
  mkdir -p "$dest/content"
  printf '%s\n' '// Manifest portal multi-topik (dua lantai). Isi window.PORTAL_COURSE di sini.' 'window.PORTAL_COURSE = { storageKey: "portal-mata-kuliah", code: "MK-01", name: "Nama Mata Kuliah", short: "MK", term: "Semester", defaultTopic: 1, halves: [{ title: "Paruh pertama", exam: "", topics: [1] }], topics: { 1: { title: "Topik 1", chapter: "Bab 1", contentSrc: "content/topik-1.js" } } };' > "$dest/course.js"
  printf '%s\n' '// Mode multi-topik memakai content/topik-N.js. Berkas ini dibiarkan kosong.' > "$dest/content.js"
  cp "$here/templates/content.template.js" "$dest/content/topik-1.js"
  echo "Portal multi-topik siap di $dest. Isi course.js dan content/topik-N.js, lalu jalankan scripts/qa.py."
else
  printf '%s\n' '// Kosong pada mode satu topik. Isi window.PORTAL_COURSE hanya untuk mode multi-topik.' > "$dest/course.js"
  cp "$here/templates/content.template.js" "$dest/content.js"
  echo "Portal baru siap di $dest. Isi content.js, lalu jalankan scripts/image-sizes.cjs dan scripts/qa.py."
fi
