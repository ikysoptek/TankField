<p align="center"><img src="public/brand/logo-mark.svg" width="120" alt="Logo TankField"></p>

<h1 align="center">TankField</h1>

<p align="center">Game tank 3D untuk Android. 111 kendaraan, 20 medan tempur, lawan bot.</p>

## Unduh

Buka halaman [Releases](../../releases), ambil berkas `TankField-x.y.z.apk` paling baru, lalu pasang. Kalau HP minta izin, aktifkan "Instal dari sumber tidak dikenal". Butuh Android 7.0 ke atas dengan Android System WebView atau Chrome versi baru.

## Isi game

- Garasi dengan 111 tank dan kendaraan lapis baja dari banyak negara, lengkap dengan statistik, amunisi, dan kamuflase.
- 20 medan tempur: hutan, gurun, salju, kota, pelabuhan, dan lain-lain.
- Pertempuran lawan bot dengan kontrol sentuh: analog kiri untuk jalan, geser layar untuk membidik, tombol tembak, bidik otomatis, dan teropong.
- Studio untuk menyusun adegan dan merekam foto atau video sendiri.
- Semua menu berbahasa Indonesia. Teksnya ada di `src/ui/lang/id.js`, dan `src/ui/i18n.js` yang memasangnya ke layar.

## Grafis ringan

Di HP, game mulai dengan mode grafis **Ringan**. Kalau HP kamu kuat, ketuk tombol GFX di layar pertempuran untuk ganti ke Hemat, Sedang, atau Bagus.

Mode Ringan dibuat untuk HP kelas bawah (misalnya GPU Mali-G52):

- Gambar langsung ke layar tanpa efek pasca-proses (tanpa bloom, kabut atmosfer, ambient occlusion, SMAA, FSR).
- Resolusi 1 piksel per titik layar, bukan 3 piksel seperti layar HP aslinya.
- Tanpa bayangan dan tanpa pantulan lingkungan; cahaya ambien yang sudah disetel menggantikannya. Sebagian GPU HP merusak pantulan lingkungan itu sampai semua benda tampak hitam.
- Tanah, pohon jauh, dan rumput jauh lebih ringan.
- Pertempuran 5 lawan 5, bukan 7 lawan 7.
- Frame dibatasi 30 per detik, jadi HP tidak cepat panas.
- Fisika pertempuran jalan 30 kali per detik, bukan 60.
- Tanah digambar dalam satu panggilan, bukan puluhan potongan.
- Detail tank (lampu, rantai cadangan, roda kecil) hilang lewat 25 m; roda dan rantai tank yang jauh bergerak 5–10 kali per detik.
- Lampu titik di peta dimatikan dan suara mesin dihitung ulang 15 kali per detik.
- Tombol FPS di pojok kanan atas membuka panel Info Performa.

Hasil ukur di HP simulasi 800×360 (DPR 3), peta Verdant, tank M1A2:

| | Sebelum | Ringan |
|---|---|---|
| Ukuran kanvas | 2400×1080 | 800×360 |
| Draw call per frame | 526 | 189 |
| Segitiga per frame | 2.989.538 | 1.046.020 |
| Tahap pasca-proses | 7 | 0 |

## Bangun sendiri

```bash
npm install
npm run dev       # coba di browser: http://127.0.0.1:5173/?tier=mobile
npm run build     # hasil ke dist/
```

APK dibangun otomatis oleh GitHub Actions (`.github/workflows/build-apk.yml`) setiap ada push ke `main`. Workflow menyalin `dist/` ke `android/app/src/main/assets/www/`, membungkusnya dengan aplikasi Kotlin WebView di folder `android/`, lalu membuat rilis baru beserta APK-nya.

Kunci tanda tangan APK diambil dari secret `ANDROID_KEYSTORE_BASE64`, `KEYSTORE_PASSWORD`, `KEY_ALIAS`, dan `KEY_PASSWORD` kalau kamu mengisinya. Tanpa secret, workflow membuat kunci sendiri dan menyimpannya di cache Actions.

`npm run perf:mobile` mengukur draw call, segitiga, dan ukuran kanvas di HP simulasi (butuh Chrome).

## Struktur folder

| Folder | Isi |
|---|---|
| `src/` | Kode game (Three.js): mesin render, kendaraan, peta, simulasi, antarmuka |
| `public/` | Ikon tank, tekstur, suara, peta mini, font |
| `android/` | Aplikasi Android (Kotlin + WebView) |
| `tools/` | Alat ukur performa |

## Kredit dan lisensi

Developer: ɪᴋʏ ᴠᴏʀᴛᴇx | 技術者

Kode berlisensi MIT (lihat `LICENSE`). Daftar aset pihak ketiga dan lisensinya ada di `CREDITS.md`.
