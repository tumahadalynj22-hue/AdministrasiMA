# Sistem Administrasi Mahasantri

Web app administrasi Ma'had Aly Nurul Jadid untuk pengelolaan data mahasantri berbasis file statis dan Google Sheets.

## Fokus Rilis

- Login akun melalui sheet `Users` di Google Sheets
- Dashboard statistik dan grafik data mahasantri
- Pengelolaan data mahasantri terpusat
- Import workbook Excel sumber
- Export Excel mengikuti struktur workbook asli
- Upload foto mahasantri ke folder Google Drive
- Tampilan responsif untuk desktop dan mobile

## Struktur Folder

```text
app/
  assets/
    css/
    js/
  google-sheets/
  scripts/
  config.js
  config.example.js
  index.html
  README.md
```

## Menjalankan Aplikasi

Entry utama aplikasi:

- `app/index.html`

Buka langsung di browser:

```bash
open app/index.html
```

## Mode Aplikasi

- `sheets`: data baca/tulis langsung ke Google Sheets
- Session login tetap disimpan di browser agar pengguna tidak perlu login ulang selama sesi aktif

Konfigurasi mode ada di:

- `app/config.js`
- `app/config.example.js`

## Login Publik

- Username dan password tidak ditanam di source frontend
- Login memakai sheet `Users` melalui Apps Script
- Password di sheet `Users` disimpan dalam bentuk hash SHA-256

## Google Sheets dan Drive

File integrasi:

- `app/google-sheets/Code.gs`
- `app/google-sheets/SETUP-GOOGLE-SHEETS.md`

Kemampuan integrasi:

- sinkron data mahasantri ke Google Sheets
- login dari sheet `Users`
- upload foto ke folder Google Drive
- ringkasan dashboard dari data sheet yang sama

## Workbook Sumber

Data utama aplikasi dan export Excel mengikuti workbook sumber:

- `01. Data Mahasantri Ma'had Aly NJ.xlsx`

Sheet yang dipakai:

- `Program Tamhidiyah`
- `2017-2020`
- `2021-2022`
- `2022-2023`
- `2023-2024`
- `2024-2025`
- `Penerima Besiswa`
- `Data Mahasantri status Siswa`

## Catatan Rilis

- Aplikasi ini sekarang difokuskan penuh ke mode `sheets`
- Folder backend lokal dihapus agar proyek lebih ringan dan mudah diunggah ke GitHub
- Setelah perubahan di Apps Script, lakukan deploy ulang Web App
