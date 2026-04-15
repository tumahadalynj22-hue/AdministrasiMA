# Setup Google Sheets

Folder ini menyiapkan integrasi Google Sheets untuk aplikasi administrasi mahasantri.

## File penting

- [`Code.gs`](/Users/syahrullah/Downloads/Apk Bendahara/app/google-sheets/Code.gs)
- [`app/config.js`](/Users/syahrullah/Downloads/Apk Bendahara/app/config.js)
- [`app/config.example.js`](/Users/syahrullah/Downloads/Apk Bendahara/app/config.example.js)

## Langkah pasang

1. Buat spreadsheet Google baru.
2. Buka `Extensions` -> `Apps Script`.
3. Salin isi [`Code.gs`](/Users/syahrullah/Downloads/Apk Bendahara/app/google-sheets/Code.gs).
4. Ganti `SPREADSHEET_ID` dengan ID spreadsheet baru Anda.
5. Deploy sebagai `Web app`.
6. Set akses ke `Anyone with the link` atau sesuai kebutuhan.
7. Salin URL deploy Apps Script.
8. Edit [`app/config.js`](/Users/syahrullah/Downloads/Apk Bendahara/app/config.js):

```js
window.APP_MODE = "sheets";
window.GOOGLE_SHEETS_CONFIG = {
  apiBaseUrl: "URL_WEB_APP_APPS_SCRIPT_ANDA",
  spreadsheetId: "SPREADSHEET_ID_ANDA"
};
```

## Struktur sheet yang dipakai

Sheet master:

- `Master Mahasantri`
- `Aktivitas`
- `Users`

Sheet sumber sesuai workbook Excel:

- `Pra-Ma'had Aly`
- `2017-2020`
- `2021-2022`
- `2022-2023`
- `2023-2024`
- `2024-2025`
- `Data Mahasantri status Siswa`
- `Manual Entry`

`Master Mahasantri` menyimpan data normalisasi utama aplikasi.
Sheet-sheet sumber menyimpan pemetaan per angkatan/sheet asal seperti workbook Excel yang Anda kirim.
Sheet `Users` dipakai sebagai sumber login aplikasi publik.
Pengguna juga bisa mendaftar dari menu login, dan akun baru akan masuk ke sheet ini dengan role default `staf`.

## Struktur sheet Users

Kolom yang dipakai:

- `id`
- `username`
- `passwordHash`
- `fullName`
- `role`
- `active`
- `createdAt`
- `updatedAt`

Contoh role:

- `staf`
- `atasan`

Password tidak disimpan dalam bentuk teks biasa.
Gunakan hash SHA-256.

Contoh membuat hash password:

```bash
node /Users/syahrullah/Downloads/Apk\ Bendahara/app/scripts/hash_password.mjs "PASSWORD_ANDA"
```

## Catatan

- Login aplikasi publik dibaca dari sheet `Users` melalui Apps Script.
- Menu `Daftar Akun` di halaman login akan menambahkan user baru ke sheet `Users`.
- Data mahasantri akan baca/tulis langsung ke spreadsheet baru melalui Apps Script.
- Log `Aktivitas` sekarang akan lebih bermakna jika aplikasi mengirim actor dan role dari user login.
- Jika `APP_MODE` diisi `auto`, aplikasi akan memakai Google Sheets bila `apiBaseUrl` terisi.
