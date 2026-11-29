<div align="center">
  <img src="assets/icon.png" width="92" height="92" alt="Ikon aplikasi KasirBon">
  <h1>KasirBon App</h1>
  <p><strong>Kasir dan buku kasbon offline untuk warung dan toko kecil.</strong></p>
  <p>
    <a href="https://github.com/zhou-shi/Kasbon-Management/releases/download/v1.2.0/KasirBon-1.2.0.apk"><strong>Unduh APK Android 1.2.0</strong></a>
    ·
    <a href="https://github.com/zhou-shi/Kasbon-Management/releases/tag/v1.2.0">Catatan rilis</a>
  </p>
  <p>Expo SDK 58 · React Native · TypeScript</p>
  <img src="docs/screenshots/kasir-lanskap.png" width="844" alt="Kasir KasirBon dalam mode lanskap dengan katalog dan keranjang berdampingan">
</div>

KasirBon membantu pedagang mencatat penjualan, menghitung kembalian, dan mengelola kasbon dari satu ponsel. Dalam mode lanskap, katalog dan keranjang tampil berdampingan. Total belanja dan tombol pembayaran tetap terlihat saat daftar barang digulir.

## Tampilan aplikasi

<table>
  <tr>
    <th>Kasir dalam mode potret</th>
    <th>Struk thermal</th>
  </tr>
  <tr>
    <td align="center"><img src="docs/screenshots/kasir-potret.png" width="290" alt="Ringkasan penjualan, kasbon, stok menipis, dan katalog barang dalam mode potret"></td>
    <td align="center"><img src="docs/screenshots/struk-thermal.png" width="290" alt="Pratinjau struk thermal 58 mm dengan rincian barang, total, kembalian, serta tombol cetak dan WhatsApp"></td>
  </tr>
</table>

<details>
<summary>Lihat pemindai barcode dan draf tagihan WhatsApp</summary>

<img src="docs/screenshots/pemindai-barcode.png" width="760" alt="Pemindai barcode dalam mode lanskap dengan pemilih kamera dan kolom input manual">

<img src="docs/screenshots/tagihan-whatsapp.png" width="320" alt="Draf tagihan WhatsApp dengan nomor nota, jatuh tempo, dan total sisa kasbon">

</details>

Tangkapan layar menampilkan data contoh dari versi 1.2.0.

## Fitur utama

| Area | Yang dapat dilakukan |
| --- | --- |
| **Kasir** | Cari barang atau pindai barcode dengan kamera depan dan belakang. Ubah jumlah di keranjang, bayar tunai, catat QRIS yang sudah diterima, atau buat kasbon. |
| **Buku kasbon** | Atur pelanggan, PIN, dan limit. Catat uang muka, jatuh tempo, dan tanda tangan opsional. Pembayaran cicilan dialokasikan ke tagihan tertua. |
| **Tagihan WhatsApp** | Tinjau draf berisi nota terbuka, jatuh tempo, dan sisa saldo. Jika nomor belum diisi, pilih kontak saat membuka WhatsApp. |
| **Riwayat dan struk** | Buka kembali bukti penjualan dan cicilan. Pilih lebar struk 58 atau 80 mm, cetak lewat layanan cetak perangkat, bagikan, atau salin teksnya. |
| **Stok barang** | Kelola produk, harga, dan barcode. Stok berkurang setelah transaksi tersimpan. Barang dengan stok paling banyak lima unit masuk filter **Menipis**. |
| **Umpan balik** | Struk tampil dengan animasi kertas keluar, kartu kasbon dapat dibalik, dan aksi kasir memiliki efek suara. Suara dapat dimatikan di **Pengaturan toko**. |

## Instal di Android

1. Buka [rilis KasirBon 1.2.0](https://github.com/zhou-shi/Kasbon-Management/releases/tag/v1.2.0) dan unduh **KasirBon-1.2.0.apk** dari bagian **Assets**.
2. Buka berkas APK di ponsel dan ikuti dialog pemasangan Android.
3. Buka KasirBon. Untuk mencoba checkout kasbon, gunakan pelanggan contoh dengan PIN awal `1234`.

APK uji memakai tanda tangan debug dan mendukung Android 7.0 ke atas pada perangkat ARM 32-bit maupun 64-bit. Untuk mulai berjualan dengan data sendiri, buka **Pengaturan toko → Mulai toko saya** dan konfirmasi pengosongan data contoh.

Setiap instalasi menyimpan katalog, pelanggan, transaksi, dan stok secara lokal dengan AsyncStorage. WhatsApp memerlukan koneksi. Ringkasan penjualan harian mencakup nilai belanja tunai, QRIS, dan kasbon. Pembayaran piutang dicatat terpisah.

## Pengembangan

Gunakan Node.js 22.13 atau lebih baru.

```sh
npm ci
npm start
```

- Jalankan `npm run web` untuk pratinjau di browser. Kamera browser membutuhkan localhost atau HTTPS.
- Jalankan `npx expo run:android` dengan Android SDK dan perangkat atau emulator yang tersedia untuk membuat development build.
- Android mengompilasi modul Expo Camera dari sumber. Patch diterapkan saat memasang dependensi agar pratinjau mengikuti batas dialog native. [Patch kamera Android](patches/expo-camera+58.0.14.patch)

```sh
npm run typecheck
npm test
npx expo export --platform all
```

| Lokasi | Isi |
| --- | --- |
| [`App.tsx`](App.tsx) | Navigasi dan tata letak potret serta lanskap |
| [`src/`](src/) | Layar kasir, buku kasbon, struk, pemindai, logika transaksi, dan penyimpanan |
| [`tests/`](tests/) | Tes transaksi, stok, cicilan, dan draf tagihan |
| [`docs/screenshots/`](docs/screenshots/) | Tangkapan layar dokumentasi |

<details>
<summary>Aset ilustrasi</summary>

Ilustrasi register dan katalog dibuat dengan ImageGen. Berkasnya ada di [`assets/`](assets/).

**Prompt register**

> Use case: stylized-concept. A square transparent cutout 3D clay illustration for the right side of a small Indonesian point-of-sale app banner. One beautiful miniature mint-green retail cash register with a diagonal cream paper receipt sticking out, small dark emerald keypad, tiny warm golden coin accents and a couple of four-point sparkles. Three-quarter isometric camera, compact silhouette, soft matte smooth materials, premium minimal product render, warm studio highlights, full object in frame with minimal outer padding. The background must be genuine transparent alpha, no pedestal, no text, no lettering, no watermark.

**Prompt katalog**

> Use case: product-mockup. Create a transparent-alpha square sprite sheet for a premium minimalist Indonesian corner-store point of sale app, with exactly six separate little grocery products arranged in a precise uniform 3-column × 2-row grid. Center each item in its own cell; give very generous inset separation between objects so they can be individually cropped. TOP LEFT: cream yellow instant noodle pillow packet with orange stripes and tiny noodle illustration. TOP CENTER: clear water bottle with pale blue cap and blue label. TOP RIGHT: transparent golden cooking oil stand-up pouch with warm yellow and green detail. BOTTOM LEFT: pale mint and cream 5kg rice sack with green rice stalk sketch. BOTTOM CENTER: brick red and cream coffee sachet with a coffee bean mark. BOTTOM RIGHT: cardboard tray of six warm brown eggs. Product shapes are immediately identifiable at 80px. Consistent eye-level angled 3/4 view, tactile matte stylized 3D product render, soft studio light. No backgrounds, tiles, bases, dividers, decorative extras, readable text or logos.

</details>
