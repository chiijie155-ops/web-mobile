# VYBE

VYBE adalah aplikasi web mobile untuk mencari dan memutar video YouTube, dengan antarmuka gelap dan animasi paralaks yang responsif.

## Menjalankan aplikasi

Buka `index.html` di browser atau layani folder ini dengan server web statis. Tidak ada proses build atau instalasi dependensi. Service worker dan pemasangan PWA memerlukan HTTPS (atau `localhost`).

Setelah dibuka melalui HTTPS, VYBE dapat dipasang ke layar utama. Browser yang mendukung pemasangan menampilkan tombol **Pasang**; di iPhone, tombol tersebut menampilkan langkah pemasangan dari Safari. Kerangka aplikasi tersedia saat offline setelah kunjungan pertama; pencarian dan pemutaran video tetap membutuhkan koneksi internet.

## Mengaktifkan pencarian video

Pencarian hasil langsung di aplikasi membutuhkan YouTube Data API v3:

1. Buat atau pilih proyek di [Google Cloud Console](https://console.cloud.google.com/).
2. Aktifkan **YouTube Data API v3** dan buat API key.
3. Buka VYBE, pilih ikon pengaturan, lalu simpan API key.

Key hanya disimpan di `localStorage` browser yang digunakan. Untuk deployment, batasi API key dengan HTTP referrer situs dan kuota di Google Cloud Console. Bila belum memasukkan key, aplikasi tetap menyediakan tautan untuk mencari langsung di YouTube.

Hasil ditampilkan berdasarkan relevansi YouTube, dan video diputar melalui pemutar resmi YouTube. Ketersediaan putar dapat bergantung pada kebijakan pemilik video dan wilayah.
web
