# RUANG KESISWAAN — GitHub + Firebase

Rebuild awal dari sumber Apps Script yang diberikan. Tampilan HTML lama dipertahankan sebagai basis; server bridge `google.script.run` diganti dengan Firebase callable API.

## Isi
- `public/index.html`: antarmuka portal asli, dengan adapter RPC yang diarahkan ke Firebase.
- `public/js/firebase-config.js`: konfigurasi Firebase Web (isi sebelum menjalankan).
- `public/js/firebase-api.js`: adapter Firebase Authentication + Callable Functions.
- `functions/index.js`: backend Firebase Functions v2.
- Firestore/Storage rules: default deny.

## Prasyarat
Node.js 20+, Firebase CLI, project Firebase dengan Blaze plan untuk deploy Cloud Functions/Storage sesuai penggunaan, Authentication Email/Password, Firestore, Storage, dan Functions.

## Setup
1. Buat project Firebase dan aktifkan Authentication > Email/Password.
2. Buat akun admin di Authentication. Gunakan email pada kolom username di halaman login.
3. Beri custom claim `admin: true` pada akun admin melalui Admin SDK dari lingkungan tepercaya. Jangan melakukannya dari browser.
4. Isi `public/js/firebase-config.js` dengan konfigurasi Web App.
5. Ganti project ID pada `.firebaserc`.
6. Deploy Functions dan Rules: `firebase deploy --only functions,firestore:rules,storage`.
7. Aktifkan GitHub Pages dari repository > Settings > Pages, source branch `main`, folder `/public` (atau gunakan GitHub Actions untuk publikasi folder `public`).

## Penting sebelum produksi
Paket ini adalah fondasi migrasi, bukan klaim migrasi 1:1 yang sudah selesai. Login Admin memakai Firebase Authentication Email/Password; akun harus diberi custom claim `admin:true`. Perlu dilakukan penyesuaian frontend pada alur login (username menjadi email), verifikasi UI, dan pengujian end-to-end. Upload aset menggunakan Firebase Storage; akses publik pada objek perlu ditinjau dan sebaiknya diganti URL bertanda tangan atau aturan akses sesuai kebutuhan. Fungsi ganti password admin diarahkan ke Firebase Authentication dan belum disediakan UI re-authentication.
Jangan commit service-account JSON, private key, password, token, atau file `.env`.

## Data lama
Data Google Sheets/Drive tidak otomatis dipindahkan. Ekspor dan migrasikan setelah struktur Firestore disetujui. Aplikasi lama dan deployment Apps Script tidak disentuh.
