# Pembahasan contoh soal yang bisa dipelajari langkah demi langkah

Rujukan ini menjelaskan cara membahas soal latihan dan soal ujian di portal. Polanya diambil dari halaman latihan clustering KASDAD (November 2026), yang dibuat atas permintaan pengguna dengan empat syarat:

1. contoh soal dibahas secara pedagogis,
2. bekal pengetahuan yang dibutuhkan dibahas lebih dulu,
3. setiap penjelasan punya visualisasi beranimasi yang bisa diputar langkah demi langkah,
4. analoginya konsisten.

Halaman itu terbukti dipakai untuk belajar mandiri, jadi polanya dijadikan standar di sini.

Analoginya seperti les privat dengan buku kerja. Guru menjelaskan konsep di papan tulis, lalu memperagakan contoh kecil. Setelah itu murid mengerjakan soal sendiri di buku kerja. Guru memeriksa jawaban tanpa membocorkan kunci, dan memberi petunjuk sedikit demi sedikit kalau murid buntu.

## Kapan dipakai

- Setiap soal hitungan atau soal prosedur yang punya lebih dari dua langkah.
- Setiap soal dari bahan pengguna, misalnya worksheet, mini quiz, atau soal ujian lama.
- Unit Pendalaman yang menurunkan rumus atau menjalankan algoritma.

## Susunan satu langkah soal

Soal besar dipecah jadi beberapa **langkah**. Contohnya matriks jarak, lalu K-means, lalu hierarchical clustering, lalu silhouette. Tiap langkah punya tiga kartu dengan urutan tetap.

| Urutan | Kartu | Isinya |
|---|---|---|
| 1 | **Konsep** | Bekal pengetahuan untuk langkah ini. Dibaca sebelum mengerjakan |
| 2 | **Lembar isian** | Soal yang dikerjakan pembaca sendiri, lalu dicek |
| 3 | **Tutor** | Tempat bertanya bila buntu. Tutor tidak membocorkan jawaban |

Urutan ini penting. Pembaca yang langsung melihat soal tanpa bekal akan menebak. Pembaca yang langsung melihat jawaban tidak pernah berlatih.

### Kartu Konsep, berurutan dari atas ke bawah

1. **Judul berisi rujukan slide** di samping istilah, misalnya `Manhattan distance [16] s27`. Setiap klaim yang berasal dari slide diberi nomor slide sendiri. Dengan begitu pembaca bisa mencocokkan ke sumber.
2. **Cara membaca notasinya.** Setiap simbol rumus dibaca dengan kata-kata sebelum rumus dipakai. Contohnya, $|u_1-v_1|$ dibaca "selisih koordinat x, tanpa tanda minus".
3. **Contoh angka dengan data berbeda dari soal.** Contoh kecil memperagakan prosedurnya secara utuh. Datanya sengaja berbeda supaya pembaca tidak bisa menyalin hasil ke lembar isian. Judulnya menyebut hal itu terang-terangan, misalnya "Contoh soal kecil (data berbeda dari soal latihan)".
4. **Animasi langkah demi langkah** untuk contoh itu. Rinciannya ada di bagian berikut.
5. **Analogi.** Analogi diambil dari dunia yang sama di seluruh halaman. Rinciannya ada di bagian "Analogi yang konsisten".
6. **Kenapa ini penting.** Satu atau dua kalimat tentang ketergantungan antarlangkah. Contohnya: "Matriks ini dipakai lagi di soal 1, 2, dan 3, jadi satu salah hitung di sini menjalar ke semua soal." Kalimat ini juga menunjukkan bila prosedur soal berbeda dari contoh di slide.
7. **Jebakan, atau Cek mandiri.** Daftar pendek tentang kesalahan yang paling sering terjadi, dan cara cepat mengecek hasil sendiri. Contohnya: "diagonal selalu 0", "matriks harus simetris", atau "single linkage rawan chaining".

### Animasi langkah demi langkah

Visualisasi ditulis sebagai SVG yang digambar ulang per langkah. Ia tidak dibuat sebagai video atau GIF, karena SVG tetap tajam, bisa memakai warna tema, dan bisa dikendalikan pembaca.

- **Kontrol tetap**: Ulang, Mundur, Putar atau Jeda, Maju, lalu penanda "langkah 2 dari 5". Pembaca menentukan kecepatannya sendiri. Putar otomatis berpindah sekitar 2,5 detik per langkah, dan berhenti di langkah terakhir.
- **Satu langkah, satu perubahan.** Tiap langkah hanya menambah satu hal, misalnya langkah mendatar, lalu langkah tegak, lalu jumlahnya.
- **Caption per langkah** ditaruh di bawah gambar. Caption dimulai dengan label tebal, misalnya "**Langkah 1.**", lalu menyebut angka yang sedang dihitung dan rumusnya. Gambar dan teks harus menceritakan hal yang sama.
- **Label baru muncul dengan fade singkat**, sehingga mata tertuju ke bagian yang berubah.
- **Dua representasi berdampingan** bila hasilnya punya dua bentuk. Contohnya dendrogram dan nested cluster diagram digerakkan oleh satu player yang sama. Pembaca melihat bahwa keduanya menggambarkan hasil yang sama.
- **Bandingkan varian dengan data yang sama.** Single linkage dan complete linkage memakai titik yang sama, sehingga perbedaannya hanya pada aturan update.
- Animasi untuk **data soal itu sendiri** hanya muncul setelah lembar isian langkah itu benar semua. Sebelum itu, yang dianimasikan hanya contoh kecil.

Di portal, animasi ini memakai kontrak `sims.js` (lihat `simulasi.md`). Player-nya cukup ditulis satu kali sebagai helper `player(el, n, render)`, lalu dipakai ulang untuk semua animasi di topik itu.

### Lembar isian

- **Kunci tidak pernah ditampilkan.** Tombol Periksa hanya mewarnai sel jadi hijau atau merah, lalu menulis status seperti "7 dari 10 benar, 3 masih kosong".
- **Format angka dibuat longgar.** Pecahan (`4/3`), titik desimal (`1.333`), dan koma desimal (`1,333`) semuanya diterima, dengan toleransi kecil. Pembaca dihukum karena salah konsep, tidak karena salah format.
- **Nilai eksak dipertahankan sampai akhir.** Instruksi soal menyebut kapan pembulatan dilakukan.
- **Kesalahan menjalar diberi tahu.** Bila langkah awal salah, status menyuruh pembaca memperbaiki sel merah pertama dulu. Hasil akhir yang benar ditutup dengan kalimat penghubung, misalnya "Cluster akhir ini dipakai di Langkah 3."
- **Petunjuk bertahap** memakai `<details>` dengan judul "Petunjuk 1 · assignment", "Petunjuk 2 · update", dan seterusnya. Petunjuk awal menunjuk langkah pertama, sedangkan petunjuk berikutnya makin spesifik. Contoh di dalam petunjuk selalu memakai angka lain.
- **Isian tersimpan di browser** lewat `localStorage` dalam `try/catch`, dan ada tombol untuk mengosongkan semuanya. Pembaca bisa berhenti lalu melanjutkan besok.
- Isian penjelasan tertulis, misalnya "jelaskan kenapa titik C paling rendah", dinilai tutor, karena maknanya tidak bisa dicek otomatis.

### Tutor Sokratik

Tutor adalah panel tanya-jawab dengan model AI di bawah tiap langkah. Ia memakai fitur AI yang sudah ada di boilerplate.

- Tutor menerima **ringkasan state** lembar isian, yaitu setiap isian beserta statusnya: BENAR, SALAH, kosong, atau belum dicek.
- **Aturan tutor ditulis sebagai prompt sistem**, dengan lima isi:
  - Tutor dilarang menyebut nilai yang menjadi jawaban, termasuk secara tidak langsung.
  - Tutor boleh membenarkan isian yang sudah BENAR, menunjuk isian SALAH pertama, bertanya pancingan, dan memberi contoh dengan angka lain.
  - Kunci jawaban disertakan supaya arahannya benar, tetapi kunci itu dirahasiakan.
  - Peta nomor slide disertakan supaya tutor bisa merujuk sumber.
  - Gaya bahasa mengikuti `bahasa.md`, dengan jawaban maksimal sekitar 150 kata.
- Bila AI tidak tersedia, panel memberi tahu bahwa petunjuk bertahap tetap bisa dipakai. Halaman tidak boleh rusak karenanya.

## Bekal pengetahuan sebelum soal

Kartu Konsep adalah versi mikro dari unit **Kilas prasyarat** (lihat `pola-mikro.md`). Bedanya, kartu ini hanya memuat bekal untuk satu langkah soal. Sebelum menulisnya, daftar dulu tiga hal untuk tiap langkah soal:

1. konsep yang wajib dipahami,
2. rumus beserta cara membaca notasinya,
3. prosedur yang dijalankan.

Lalu pastikan ketiganya muncul di kartu Konsep sebelum lembar isian.

- **Untuk buku kerja berurutan**, konsep yang dipakai ulang di beberapa langkah boleh dijelaskan penuh pada langkah pertama lalu dirujuk ringkas pada langkah berikutnya.
- **Untuk mode Simulasi Ujian Mandiri per Soal** (pembaca yang belajar aktif langsung dari soal atau melompat acak antar nomor tanpa membuka slide), setiap kotak pembahasan wajib **berdiri sendiri (self-contained)** dan dibuka dengan blok **Konsep paling dasar** berisi definisi istilah, arti simbol, serta asal rumus di soal itu sendiri.

## Mode Simulasi Ujian Mandiri per Soal (gaya LMS / arsip ujian)

Mode ini melengkapi pola buku kerja di atas ketika pengguna meminta halaman simulasi ujian (soal pilihan ganda, kotak centang *select one or more*, dropdown, dan isian numerik Cloze) dari arsip ujian tahun-tahun sebelumnya maupun soal buatan.

### 1. Pembahasan mandiri dari konsep paling dasar

- **Pembuka `Konsep paling dasar` pada setiap soal, tanpa melompat langsung ke rumus.** Definisikan setiap istilah teknis dan konsep yang disebut pada badan soal lebih dulu sebelum menulis rumus atau langkah hitung. Contohnya, bila soal membandingkan *Stochastic Gradient Descent* dan *Batch Gradient Descent*, jelaskan dulu arti *gradient descent*, *epoch*, *learning rate*, SGD, dan Batch GD beserta tabel pembandingnya sebelum masuk ke perhitungan iterasi.
- **Visualisasi konsep pada setiap blok pembahasan.** Sertakan diagram SVG yang bersih dan berlabel jelas (atau visual interaktif) tepat setelah pembuka `Konsep paling dasar` untuk menggambarkan mekanisme konsep yang sedang dibahas, misalnya perbedaan alur update SGD dibanding Batch GD, geometri lingkaran Ridge dibanding belah ketupat Lasso, kurva sigmoid, atau alur *forward pass* dan *backpropagation*.
- **Bedah seluruh opsi pengecoh dan klausa sebab pada soal Benar/Salah.** Jangan berhenti pada alasan mengapa jawaban benar itu benar; jelaskan secara ringkas mengapa setiap opsi pengecoh salah agar miskonsepsi pembaca tuntas pada satu kali baca. Khusus soal Benar/Salah berklausa sebab (`... karena ...`), pecah dan evaluasi klausa fakta di depan serta klausa alasan di belakang secara terpisah agar pembaca kebal terhadap jebakan klausa terbalik.
- **Sertakan alasan pentingnya poin dan peringatan jebakan.** Setiap soal minimal memuat satu blok singkat alasan mengapa konsep tersebut penting, ditambah blok jebakan umum pada soal tingkat lanjutan.
- **Cantumkan panduan alat bantu resmi ujian.** Bila petunjuk ujian mengizinkan alat bantu hitung tertentu (misalnya MS Excel pada PC lab atau kalkulator scientific tipe tertentu), setiap soal hitungan menyertakan kotak tips rumus siap pakai pada alat bantu tersebut (contohnya `MMULT`, `MINVERSE`, `EXP(u-MAX(u))`, `DEVSQ`, atau `AVERAGEIF`).

### 2. Penyaringan arsip ujian, audit visual PDF, dan kejujuran kunci

- **Deduplikasi SHA-256 lintas paket arsip.** Sebelum mengekstrak soal dari folder arsip atau asistensi baru, bandingkan hash SHA-256 terhadap berkas arsip yang sudah pernah diolah agar soal yang sama tidak muncul ganda. Catat berkas duplikat tersebut secara transparan di daftar penyaringan.
- **Saring ketat sesuai kisi-kisi ujian berjalan.** Ketika bahan berasal dari arsip ujian tahun-tahun lalu, masukkan hanya soal yang tercakup dalam topik ujian saat ini. Cantumkan lencana sumber arsip pada tiap soal (misalnya tahun dan nomor soal asli), lalu sediakan daftar lipat (*collapsible*) yang mencatat secara transparan topik atau nomor soal yang disaring keluar.
- **Audit visual wajib untuk PDF cetak LMS (SCeLE/Moodle).** Ekstraksi teks (`pdftotext`) sering menghilangkan rumus MathJax, matriks, serta tabel berbentuk gambar. Render halaman yang memuat rumus, tabel, atau plot ke PNG (`pdftoppm`) lalu baca secara visual, dan rekonstruksi grafik atau diagram soal (scatterplot, jaringan saraf, kurva loss) sebagai SVG inline agar halaman HTML tetap berdiri sendiri.
- **Verifikasi seluruh kunci dan sanitasi PII pihak ketiga.** Setiap kunci numerik dan logika dihitung ulang dengan skrip (Python/Node), termasuk melengkapi isian yang dibiarkan kosong atau salah pada *attempt review* mahasiswa serta mencatat koreksi secara jujur bila contoh solusi arsip memuat salah ketik tanda. Sebelum rilis, bersihkan bukan hanya PII pemilik workspace melainkan juga nama atau NPM mahasiswa lain yang terbawa dari header PDF cetak LMS. Bila ada soal arsip tanpa kunci resmi yang secara matematis ambigu, keluarkan soal tersebut lalu catat alasannya secara jujur di daftar transparan.

### 3. Navigasi ujian dan penandaan soal

- **Indikator status terisi secara langsung pada kotak navigasi.** Sebelum tombol *Periksa jawaban* ditekan, kotak nomor pada panel navigasi wajib langsung berubah warna begitu pengguna mengisi jawaban: dibedakan antara kosong (`Not yet answered`), terisi sebagian untuk soal multi-isian (`Partially answered`), dan terisi penuh (`Answer saved`). Sesudah diperiksa, bilah warna beralih ke hasil penilaian (hijau benar penuh, kuning sebagian benar, merah salah).
- **Tombol `Flag question` yang aktif dan tersimpan lokal.** Setiap soal memiliki tombol bendera interaktif (`Flag question` / `Remove flag`) yang memunculkan sudut segitiga merah pada kotak nomor di panel navigasi serta tersimpan di `localStorage`.
- **Penghitung progres ringkas di sidebar.** Tampilkan jumlah soal terisi (penuh maupun sebagian) serta jumlah soal yang ditandai agar pengguna mudah memantau pengerjaan saat memakai timer simulasi.
- **Pastikan teks sidebar cocok dengan isi halaman.** Jangan mencantumkan janji fitur seperti visual interaktif apabila elemen `data-viz` belum terpasang, dan bersihkan kode CSS atau JavaScript mati sebelum berkas diserahkan.

## Analogi yang konsisten

Analogi membantu hanya bila pembaca tidak perlu berganti dunia terus-menerus. Aturannya:

1. **Pilih satu dunia per portal atau per halaman latihan**, lalu pakai di semua langkah. Contohnya kota dan lingkungan perumahan untuk clustering: jalan kotak-kotak untuk Manhattan, lapak bakso dan langganannya untuk K-means, kelompok tamu pesta untuk hierarchical clustering, dan grup WhatsApp untuk silhouette. Semuanya kehidupan bertetangga, jadi pembaca tetap di satu dunia.
2. **Petakan setiap unsur analogi ke istilah teknis**, dan tulis petanya. Contohnya "lapak = centroid", "rumah = titik data", dan "pindah ke titik tengah langganan = update centroid". Analogi tanpa peta balik hanya cerita.
3. **Analogi harus jujur pada mekanismenya.** Kalau ada bagian yang tidak cocok, sebutkan batasnya. Contohnya, tamu pesta bisa pindah kelompok, sedangkan pada agglomerative clustering penggabungan tidak pernah dibatalkan.
4. **Analogi selalu muncul setelah contoh angka**, sebagai penguat. Ia tidak menggantikan rumus.
5. **Tulis daftar dunia analogi di peta modul** (langkah 2 di `SKILL.md`), supaya pengguna bisa menyetujui atau menggantinya sebelum isi ditulis.

Unsur analogi yang bertahan lintas modul ikut dicatat di `content.js` (field `analogy` pada unit). Dengan begitu modul berikutnya bisa memakai ulang dunia yang sama.

## Kerangka halaman

- **Kartu data soal di atas**, berisi titik atau tabel, jenis jarak atau aturan, aturan pembulatan, dan format isian yang diterima. Bila datanya berupa titik, tambahkan plot SVG kecil.
- **Tab langkah yang lengket di atas** saat halaman digulir. Tab menunjukkan status tiap langkah, misalnya tanda selesai.
- **Satu kolom buku kerja**, lebar maksimal sekitar 900 px, dan nyaman di HP dengan lebar 375 px tanpa scroll horizontal.
- **Eyebrow** (label kecil berhuruf kapital di atas judul kartu) menyebut jenis kartu: Konsep, Lembar isian, atau Tutor.
- **Tema terang secara default.** Tema gelap hanya lewat tombol.

## Daftar periksa sebelum diserahkan

- [ ] Tiap langkah soal punya kartu Konsep, Lembar isian, dan Tutor, dalam urutan itu.
- [ ] Tiap rumus punya cara baca notasi dan contoh angka dengan data selain data soal.
- [ ] Tiap contoh punya animasi dengan kontrol Ulang, Mundur, Putar, dan Maju, plus caption per langkah.
- [ ] Hasil contoh dan kunci soal dihitung ulang dengan skrip.
- [ ] Satu dunia analogi dipakai di semua langkah, dengan peta unsur ke istilah.
- [ ] Kunci tidak muncul di DOM sebelum dijawab benar, termasuk di atribut dan komentar HTML.
- [ ] Petunjuk bertahap ada minimal dua tingkat per langkah.
- [ ] Rujukan slide ada di setiap klaim yang diambil dari sumber.
