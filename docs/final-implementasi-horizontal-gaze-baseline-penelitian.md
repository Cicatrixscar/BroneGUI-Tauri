# Landasan Penelitian dan Implementasi Horizontal Gaze Brone

Dokumen final untuk bahan presentasi. Disusun 8 Desember 2026 berdasarkan kode yang diperiksa pada HEAD `ee53efc` dan bukti pengujian implementasi tanggal 25 November 2026.

## 1. Landasan yang diambil dari penelitian

### 1.1 Rubies, Palacín, dan Clotet 2022: perpindahan relatif terhadap dimensi mata

**Sumber:** *Enhancing the Sense of Attention from an Assistance Mobile Robot by Improving Eye-Gaze Contact from Its Iconic Face Displayed on a Flat Screen*, Sensors 22, 4282. Bagian 3.2, Figure 3, Table 2, dan persamaan (6)–(8), halaman PDF 7–8. [DOI](https://doi.org/10.3390/s22114282).

Penelitian menyatakan posisi pupil menggunakan skala persentase terhadap diameter sklera. Untuk arah horizontal, antara lain:

```text
DL = 100 × pL / (sØ/2)
DR = 100 × pR / (sØ/2)
```

`pL` dan `pR` merupakan perpindahan pupil, sedangkan `sØ` adalah diameter sklera. Posisi tengah menjadi acuan perpindahan. Penelitian juga menggunakan kalibrasi gaze untuk desain wajah robotnya.

**Landasan yang diambil:** perpindahan sebaiknya dinyatakan relatif terhadap dimensi elemen mata, sehingga ukuran mata menjadi acuan pengendalian. Besarnya gerak visual tetap perlu dikalibrasi.

**Batas adaptasi:** Brone menggerakkan gambar mata utuh, bukan pupil di dalam sklera tetap. Karena itu Brone mengadaptasi prinsip skala relatif, bukan menyalin persamaan maupun ukuran mata robot penelitian.

**Pokok untuk slide:** “Amplitudo gaze ditentukan relatif terhadap ukuran mata, kemudian dikalibrasi untuk desain Brone.”

Nama sitasi yang tepat adalah **Rubies et al. (2022)**; Eduard Clotet merupakan penulis ketiga.

### 1.2 Fang et al. 2024: Eye-Only Range

**Sumber:** *Enhancing social robot's direct gaze expression through vestibulo-ocular movements*, Advanced Robotics 38(19–20), 1457–1469. Bagian 3.1.2–3.1.3, halaman PDF 6–7 / jurnal 1461–1462. [DOI](https://doi.org/10.1080/01691864.2024.2398556).

Penelitian menetapkan *Eye-Only Range* (EOR), yaitu wilayah gerak mata dengan batas sudut tertentu. Ketika arah mata melampaui wilayah tersebut, gerak kepala dilibatkan. Metodenya mencakup pemetaan posisi pupil ke layar dan koordinasi mata–kepala.

**Landasan yang diambil:** mata mempunyai wilayah kerja yang terbatas; target tidak boleh menghasilkan perpindahan mata tanpa batas.

**Batas adaptasi:** lingkup Brone saat ini hanya gerak horizontal pada wajah SVG. EOR diadaptasi menjadi wilayah translasi lokal per ekspresi. Ketika target melampaui batas, gerak disaturasi. Model sudut, gerak kepala, dan vestibulo-ocular movements tidak direproduksi.

**Pokok untuk slide:** “Gaze dibatasi pada wilayah gerak lokal yang aman, dengan saturasi pada batasnya.”

### 1.3 Vázquez 2017: dimensi mata, gerak bersama, dan constraint posisi

**Sumber:** Marynel Vázquez, *Reasoning About Spatial Patterns of Human Behavior During Group Conversations with Robots*. Tesis PhD, Carnegie Mellon University. Bagian 7.2.2, halaman tercetak 57 / PDF 64, dan Appendix A, halaman tercetak 85 / PDF 92. Referensi ini merupakan tesis, bukan artikel jurnal.

Pada perilaku gaze acak, perpindahan menggunakan ukuran mata, seperti `dx = eye_width × epsilon`. Posisi yang membuat pupil keluar dari batas mata dianggap tidak valid. Appendix A menjelaskan pemetaan bersama kedua pupil dan pembatasan hasil proyeksi.

**Landasan yang diambil:** perpindahan mempertimbangkan ukuran mata, kedua mata dapat dikendalikan bersama, dan posisi keluaran harus memenuhi constraint geometris.

**Batas adaptasi:** Brone memakai satu target horizontal untuk menggeser kedua mata utuh. Proyeksi dunia 3D, noise, dan perilaku gaze acak penelitian tidak diimplementasikan karena target sudah diberikan CV.

**Pokok untuk slide:** “Kedua mata bergerak bersama, sedangkan posisi akhirnya tetap dibatasi oleh geometri wajah dan posisi asal mata.”

### 1.4 Sintesis landasan

| Referensi | Landasan yang diambil | Kebutuhan Brone yang dijawab |
|---|---|---|
| Rubies et al. (2022) | Besaran relatif terhadap dimensi mata dan kalibrasi | Gerak proporsional terhadap ukuran mata |
| Fang et al. (2024) | Wilayah gerak mata terbatas | Mata tidak bergerak tanpa batas |
| Vázquez (2017) | Skala dimensi, gerak bersama, constraint keluaran | Kedua mata selaras dan posisi tetap terkendali |

Ketiganya menjadi **baseline konseptual**, bukan baseline eksperimen pembanding yang direproduksi identik. Implementasi Brone memadukan prinsip tersebut dengan struktur aset dan animasi yang sudah tersedia.

## 2. Penerapan landasan dalam kode Brone

### 2.1 Implementasi skala relatif terhadap ukuran mata

**Landasan utama:** Rubies et al. dan Vázquez.

Setiap ekspresi memiliki ukuran serta posisi gambar mata sendiri pada [config.json](../src/config/config.json). Fungsi `measureGazeGeometry()` di [gaze.js](../src/js/gaze.js) membaca data tersebut dan memilih lebar mata referensi:

```js
const referenceWidth = Math.min(pose.eyeL.w, pose.eyeR.w);
const geometricMax = Math.max(0, Math.min(-lo, hi));
const maxOffsetX = Math.min(geometricMax, amplitudeRatio * referenceWidth);
```

Hubungan matematisnya:

```text
W_e = minimum lebar kedua mata pada ekspresi e
R   = rasio amplitudo untuk kalibrasi
G_e = maksimum geometris ekspresi e
M_e = min(R × W_e, G_e)
```

Artinya, amplitudo visual terlebih dahulu mengikuti ukuran mata, lalu dipotong jika melebihi batas geometris. Jika ukuran wajah dan mata diperbesar secara proporsional, perpindahannya ikut menyesuaikan.

Konfigurasi aktif memakai `amplitudeRatio: 0.155`, yaitu 15,5% lebar mata referensi. **Angka 0,155 merupakan kandidat kalibrasi Brone, bukan angka dari penelitian dan belum terbukti optimal secara perseptual.** Prinsip skala relatif berasal dari referensi; pilihan rasio merupakan keputusan desain implementasi.

### 2.2 Implementasi wilayah gerak lokal per ekspresi

**Landasan utama:** pembatasan wilayah dari Fang, dengan constraint keluaran seperti pada Vázquez.

Dalam `measureGazeGeometry()`, wilayah aman dihitung dari tiga batas:

1. **Jangkar posisi asal:** pusat mata tetap berada dalam interval horizontal rectangle mata semula. Ini membatasi translasi ke `[-w/2, w/2]` dan mempertahankan minimal separuh overlap horizontal rectangle asal.
2. **Sisi wajah:** seluruh rectangle mata kiri tetap pada sisi kiri wajah dan mata kanan pada sisi kanan.
3. **Kontur wajah:** rectangle mata tetap berada di dalam wajah dengan sudut melengkung. Inset dihitung dari geometri sudut rounded rectangle.

Potongan kode aktif:

```js
const left = Math.max(
  inset, e.x - e.w / 2,
  side === 'eyeR' ? width / 2 : 0
);
const right = Math.min(
  width - inset, e.x + e.w * 1.5,
  side === 'eyeL' ? width / 2 : width
);
lo = Math.max(lo, left - e.x);
hi = Math.min(hi, right - e.x - e.w);
```

Untuk mata dengan tepi awal `[x, x+w]` dan region `[left, right]`, syaratnya:

```text
left ≤ x + dx
x + w + dx ≤ right

=> left - x ≤ dx ≤ right - (x+w)
```

Interval kedua mata diiris untuk memperoleh batas satu ekspresi. **Tidak ada irisan minimum global lintas ekspresi.** Pose `happier_transisi` mempunyai profil sendiri dan tidak mempersempit rentang idle.

Aturan jangkar rectangle serta pembagian sisi wajah adalah adaptasi rekayasa Brone. Ini bukan EOR sudut Fang dan tidak menjamin dengan sendirinya bahwa pengguna merasa mata masih “melekat”; aspek tersebut perlu evaluasi visual.

### 2.3 Implementasi target CV dan pembatasan keluaran

**Kebutuhan integrasi Brone:** CV mengirim satu nilai X finite. Backend meneruskan nilai asli dan GUI melakukan clamp. Bagian ini mendukung pemetaan serta constraint, tetapi bukan algoritme khusus yang dikutip dari penelitian.

Pada `FaceState.setGaze()` dalam [state.js](../src/js/state.js):

```js
if (!Number.isFinite(x)) return;
const direction = this.config.gaze?.invertX === false ? 1 : -1;
const target = Math.max(-1, Math.min(1, x)) * direction;
```

Pada `Renderer.updateGaze()` dalam [renderer.js](../src/js/renderer.js), profil dipilih berdasarkan aset mata yang sedang ditampilkan:

```js
const pose = this.gazeGeometry.poses[this.renderedEyeEmotion];
const maxOffsetX = this.gazeGeometry.valid && pose ? pose.maxOffsetX : 0;
```

Dalam gerak normal, target offset adalah `clamp(x,-1,1) × direction × M_e`. Setelah interpolasi, posisi dibatasi kembali:

```js
const offset = Math.max(-maxOffsetX, Math.min(maxOffsetX, this.gazeCurrent));
```

Input 1, 8, dan 100 mencapai batas yang sama. Input 0,4 menghasilkan 40% rentang. Clamp ini bukan normalisasi berdasarkan ukuran mata dan bukan konversi piksel kamera; skala dimensinya berasal dari perhitungan `R × W_e` sebelumnya.

Jika profil geometrinya tidak sah, maksimum menjadi nol dan gaze ditahan di tengah. Angka maksimum lama tidak digunakan sebagai jalan pintas untuk melewati constraint.

### 2.4 Implementasi gerak kedua mata bersama

**Landasan yang diadaptasi:** pemetaan bersama kedua pupil pada Vázquez.

Kedua elemen `<image>` mata berada dalam parent SVG `#layer-eyes` di [index.html](../src/index.html). Renderer memberi satu transform kepada parent tersebut:

```js
const transform = `translate(${offset} 0)`;
```

Akibatnya, kedua mata menerima offset horizontal yang sama. Pada satu ekspresi, jarak antar mata, posisi Y, serta ukuran masing-masing gambar tidak diubah oleh gaze. Ekspresi tetap menentukan pose dasarnya.

Yang digerakkan Brone adalah **mata utuh berikut outline dan highlight**, bukan pupil terpisah. Dengan demikian, ini kesamaan prinsip gerak bersama, bukan kesamaan struktur mata dengan robot penelitian.

## 3. Tambahan rekayasa untuk ekspresi dan animasi Brone

Bagian ini dibuat agar adaptasi gaze dapat berjalan pada GUI Brone yang sudah ada. Tidak diklaim sebagai parameter atau prosedur yang diwajibkan ketiga sumber.

| Mekanisme | Implementasi dalam program | Tujuan |
|---|---|---|
| Smoothing | `updateGaze()` memakai easing `1-(1-p)^2`, default 150 ms, melalui loop RAF yang tersedia | Menghindari perpindahan target secara langsung pada gerak normal |
| Retarget | Target baru dimulai dari offset tampilan saat itu; interpolasi disimpan dalam satuan SVG | Menghindari akumulasi posisi dan perubahan skala yang meloncat |
| Transisi ekspresi | `transitionToEmotion()` memusatkan offset ketika mata menutup; swap aset dilakukan pada offset nol | Memungkinkan perubahan rentang per ekspresi tanpa mengalikan offset lama |
| Blinking | Gaze menulis translasi parent; kedip menulis `scaleY` pada wrapper tiap mata | Kedip dan gaze tidak menimpa transform yang sama |
| Clipping | `updateEyes()` memperbarui clip rectangle mengikuti rectangle gambar | Membatasi painted extent gaze aktif pada geometri yang diperiksa |
| Cry/menangis/timeout | Tampilan gaze ditahan di tengah; target terbaru disimpan dan dilanjutkan setelah keluar | Menjaga air mata dan rotasi khusus tetap selaras |
| Mulut/viseme | Cabang gaze pada [connector.js](../src/js/connector.js) terpisah dari lifecycle bicara | Perubahan gaze tidak mengatur ulang jadwal mulut |
| Mode statis | Reset gaze ke tengah dan buang pesan gaze selama statis | Mempertahankan aturan mode GUI |

Transisi pemusatan saat mata menutup berlaku ketika anime.js tersedia. Tanpa anime.js, aset berganti langsung dan koreksi clamp keselamatan bisa terjadi langsung. Easing mempertahankan kontinuitas posisi pada retarget normal, tetapi bukan jaminan kontinuitas kecepatan.

## 4. Mekanisme sistem secara menyeluruh

```text
CV: satu X finite
  → MQTT robot/gaze
  → backend Rust: validasi payload, teruskan X asli
  → event brone://gaze
  → connector.js: pemeriksaan mode
  → FaceState.setGaze: clamp [-1,1] dan mirroring
  → profil ekspresi: ukuran mata + rasio amplitudo + constraint geometris
  → Renderer.updateGaze: target SVG, easing, final clamp
  → #layer-eyes: translasi bersama kedua gambar mata
```

Profil seluruh ekspresi dihitung pada startup. Setiap frame cukup memilih profil mata yang sedang ditampilkan dan memperbarui offset. Tidak ada pengukuran DOM atau pemrosesan geometri seluruh aset pada setiap pesan CV.

Jalur browser development menggunakan HTTP/SSE sebagai pengganti transport MQTT/Tauri. Karena transportnya berbeda, pengujian browser bukan bukti bahwa integrasi MQTT/Tauri pada perangkat telah diuji.

## 5. Hasil implementasi yang dapat ditampilkan di PPT

### 5.1 Rentang gerak aktif

Perhitungan memakai `amplitudeRatio = 0.155` dan geometri config utama:

| Ekspresi | Lebar referensi mata | Batas geometri G_e | Maksimum gerak M_e |
|---|---:|---:|---:|
| idle / happy / shock | 129 SVG | 64,5 SVG | ±19,995 SVG |
| happier | 123 SVG | 61,5 SVG | ±19,065 SVG |
| sad | 142 SVG | 71 SVG | ±22,01 SVG |
| confused / thinking | 129 SVG | 64,5 SVG | ±19,995 SVG |
| happier_transisi | 156 SVG | sekitar 78 SVG | ±24,18 SVG |
| cry / menangis / timeout | — | — | 0, ditahan di tengah |

Alias Indonesia memakai profil padanannya. Semua nilai di atas adalah satuan desain SVG pada viewBox 800 × 480, bukan milimeter atau piksel fisik layar.

**Contoh happy:** `W_e=129`, sehingga amplitudo kalibrasi `0,155 × 129 = 19,995`. Karena hasil tersebut di bawah cap geometris 64,5, maksimum yang digunakan adalah 19,995. Dengan `invertX:true`, input `x=0,5` menghasilkan offset akhir sekitar `-9,998` SVG; input `x=1` mencapai sekitar `-19,995` SVG.

Visual untuk slide: [perbandingan kiri–tengah–kanan](../reports/gaze/gaze-comparison.png) dan [contact sheet ekspresi](../reports/gaze/expression-contact-sheet.png).

### 5.2 Bukti pengujian yang tersedia

Bukti berasal dari pengujian 25 November 2026. Pada pemeriksaan dokumen tanggal 8 Desember, delapan file kode/config/test/harness masih cocok dengan hash di [evidence-manifest.json](../reports/gaze/evidence-manifest.json). Tes tidak dijalankan ulang untuk penulisan dokumen ini.

| Bukti | Hasil tercatat | Makna |
|---|---|---|
| [Tes frontend](../reports/gaze/frontend-tests.tap) | 75 lulus, 0 gagal; termasuk 19 tes gaze | Fungsi yang tercakup tes bekerja sesuai ekspektasi |
| Sweep unit geometri | 201 nilai horizontal, 15 pose gaze aktif, kedua mata dan tiga faktor kedip | Constraint diperiksa pada rentang yang diuji |
| Tes perubahan rentang | Idle → happier dipusatkan saat swap, kemudian mencapai rentang baru | Perubahan ekspresi tidak langsung mereskalakan offset lama |
| [Pemeriksaan browser](../reports/gaze/verification.json) | 271 frame transisi diamati | Matriks posisi, region lokal, jangkar, clip rectangle dan aset akhir diperiksa pada render nyata |
| Probe desktop headless | p95 interval RAF idle/aktif sekitar 16,7 ms; penulisan transform 0/117 pada masing-masing 120 frame | Bukti lokal singkat, bukan benchmark robot |

Pengujian juga mencakup mirroring, saturasi input ekstrem, scaling geometri 2×, invalid profile, cry/timeout, reset mode, dan isolasi mulut/viseme.

### 5.3 Batas klaim saat presentasi

**Boleh dinyatakan:**

- Implementasi mengadaptasi prinsip dimensi relatif, wilayah gerak terbatas, dan constraint posisi dari referensi.
- Rentang dihitung per ekspresi dari ukuran mata, rasio amplitudo yang dapat dikalibrasi, dan cap geometris.
- Implementasi lulus bukti frontend dan browser yang tercatat.

**Belum boleh dinyatakan:**

- Rasio 15,5% merupakan angka optimal yang ditentukan jurnal.
- Pembatasan rectangle membuktikan bahwa semua pengguna merasa gaze alami atau mata tidak tampak terlepas.
- Hasil perhatian, kontak mata, atau persepsi Brone setara dengan hasil eksperimen ketiga penelitian.
- Pengujian MQTT/Tauri nyata serta performa pada robot sudah selesai.

Keamanan terhadap model geometri dan keberhasilan perseptual merupakan dua penilaian yang berbeda. Yang kedua memerlukan pengujian pada layar robot dan evaluasi pengguna.

## 6. Susunan slide yang disarankan

| Slide | Judul | Isi inti |
|---|---|---|
| 1 | Tujuan Horizontal Gaze Brone | Satu nilai X dari CV; gerak horizontal yang proporsional, terbatas, dan kompatibel dengan ekspresi |
| 2 | Landasan Penelitian | Tiga referensi: skala dimensi, EOR, dan constraint posisi; sebutkan Vázquez sebagai tesis |
| 3 | Adaptasi ke Brone | Mata utuh, satu sumbu, satu offset bersama; bukan reproduksi pupil/sklera atau koordinasi kepala |
| 4 | Implementasi Rentang Gaze | Rumus `M_e=min(R×W_e,G_e)` dan potongan `measureGazeGeometry()` |
| 5 | Alur dan Integrasi Animasi | CV → backend → state → renderer; translasi parent, kedip wrapper, swap di tengah |
| 6 | Hasil Visual | Gambar kiri–tengah–kanan, contoh happy ±19,995 SVG, variasi rentang per ekspresi |
| 7 | Pengujian dan Kesimpulan | 75 tes lulus, 271 frame; pisahkan bukti fungsi/geometri dari evaluasi persepsi yang belum dilakukan |

Narasi penutup yang dapat digunakan:

> Sistem horizontal gaze Brone mengadaptasi prinsip perpindahan relatif terhadap dimensi mata, pembatasan wilayah gerak, dan constraint posisi dari penelitian terdahulu. Prinsip tersebut diterapkan melalui profil geometri per ekspresi, rasio amplitudo yang dapat dikalibrasi, serta pengendalian offset bersama pada SVG. Implementasi telah diverifikasi melalui pengujian fungsi dan browser, sedangkan kualitas perseptualnya masih memerlukan evaluasi pada perangkat robot.

## 7. Referensi dan dokumen pendukung

1. Rubies, E., Palacín, J., dan Clotet, E. (2022). *Enhancing the Sense of Attention from an Assistance Mobile Robot by Improving Eye-Gaze Contact from Its Iconic Face Displayed on a Flat Screen*. Sensors, 22, 4282. [DOI](https://doi.org/10.3390/s22114282). PDF yang diberikan: `sensors-22-04282-v2 (1).pdf`.
2. Fang, Y., Pérez-Molerón, J. M., Merino, L., Yeh, S.-L., Nishina, S., dan Gomez, R. (2024). *Enhancing social robot's direct gaze expression through vestibulo-ocular movements*. Advanced Robotics, 38(19–20), 1457–1469. [DOI](https://doi.org/10.1080/01691864.2024.2398556).
3. Vázquez, M. (2017). *Reasoning About Spatial Patterns of Human Behavior During Group Conversations with Robots*. Tesis PhD, Carnegie Mellon University. PDF yang diberikan: `vazquez_thesis.pdf`.

Dokumen pendukung: [laporan teknis implementasi](laporan-implementasi-gaze-berbasis-geometri.md) dan [kontrak pesan aktif](CONTRACT.md#gaze-horizontal-dari-cv).

Pekerjaan penyusunan dokumen ini tidak mengubah kode program atau melakukan commit.
