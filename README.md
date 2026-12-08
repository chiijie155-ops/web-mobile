# njie movie

njie movie adalah aplikasi web mobile untuk mencari dan memutar video YouTube, dengan tema putih-merah, ikon musik dan pemutar video berparalaks, latar visual beranimasi, dan riwayat tontonan lokal.

## Menjalankan aplikasi

Jalankan `node server.js` dari folder proyek, lalu buka `http://localhost:8000`. Node.js 18 atau lebih baru diperlukan; tidak ada dependensi npm. Server menyajikan aplikasi sekaligus endpoint pencarian backend. Di Vercel, folder `api/` menyediakan endpoint serverless; atur `YOUTUBE_API_KEY` di Project Settings → Environment Variables lalu deploy ulang. Untuk deployment Node.js mandiri, sediakan `YOUTUBE_API_KEY` dan `PORT`. Jangan masukkan key ke kode frontend atau repository. Service worker dan pemasangan PWA memerlukan HTTPS (atau `localhost`).

Setelah dibuka melalui HTTPS, njie movie dapat dipasang ke layar utama. Browser yang mendukung pemasangan menampilkan tombol **Pasang**; di iPhone, tombol tersebut menampilkan langkah pemasangan dari Safari. Kerangka aplikasi tersedia saat offline setelah kunjungan pertama; pencarian dan pemutaran video tetap membutuhkan koneksi internet.

## Mengaktifkan pencarian video

Pencarian hasil langsung di aplikasi membutuhkan YouTube Data API v3. API key dibaca backend dari variabel lingkungan `YOUTUBE_API_KEY`. Untuk pengembangan lokal, salin `.env.example` sebagai `.env.local` dan isi key di file lokal tersebut; `.env.local` diabaikan Git dan tidak dikirimkan ke browser.

1. Buat atau pilih proyek di [Google Cloud Console](https://console.cloud.google.com/).
2. Aktifkan **YouTube Data API v3** dan buat API key.
3. Isi `YOUTUBE_API_KEY` pada `.env.local` atau atur variabel lingkungan di platform deployment, lalu jalankan ulang server.

Browser hanya berkomunikasi dengan `/api/search`; server tidak mengembalikan atau mencatat API key. Batasi key pada Google Cloud Console dan pantau kuota. Bila backend belum tersedia, aplikasi tetap menyediakan tautan pencarian langsung YouTube.

Hasil ditampilkan berdasarkan relevansi YouTube, dan video diputar melalui pemutar resmi YouTube. Gunakan tombol minimalkan agar video tetap berjalan saat menjelajah njie movie. Kontrol layar kunci tersedia melalui Media Session jika didukung browser/perangkat. Pemutaran saat aplikasi berada di latar belakang atau layar terkunci tidak dapat dijamin karena mengikuti kebijakan YouTube serta batasan browser dan sistem operasi.
Saat pemutar terbuka, njie movie juga meminta Screen Wake Lock bila didukung oleh browser sehingga layar tidak mudah mati. Fitur ini dapat dinyalakan atau dimatikan dari tombol lampu pada pemutar; tetap tidak menjamin pemutaran di latar belakang karena kebijakan YouTube dan sistem operasi.

## Riwayat tontonan

njie movie menyimpan hingga 30 video terakhir yang diputar di penyimpanan lokal browser. Buka tab **Riwayat** untuk memutarnya kembali atau menghapus riwayat. Data tidak disinkronkan antarperangkat.
web
