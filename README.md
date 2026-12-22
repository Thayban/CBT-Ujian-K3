# Aplikasi Web Ujian Online (CBT)

Aplikasi web Computer Based Test (CBT) modern, responsif, dan ringan menggunakan **HTML5, Tailwind CSS, Vanilla JavaScript**, dan **EmailJS** (tanpa perlu proses build atau instalasi `node_modules`).

## Struktur File

```text
cbt-ujian-online/
├── index.html          # Antarmuka utama (Login, Ujian, Hasil, Modal Konfirmasi)
├── css/
│   └── custom.css      # Animasi halus, scrollbar, dan gaya cetak (print)
├── js/
│   ├── config.js       # Pengaturan judul, durasi, token login, email tujuan & EmailJS
│   ├── email.js        # Modul pengiriman hasil ujian otomatis via EmailJS
│   └── app.js          # Logika autentikasi, timer, localStorage, navigasi & penilaian
├── data/
│   └── soal.json       # Bank soal (10 contoh soal A–E beserta kunci jawaban)
└── README.md           # Panduan penggunaan & konfigurasi
```

## Cara Menjalankan

1. **Cara paling disarankan (agar perubahan `data/soal.json` langsung terbaca):**
   - Buka folder ini di VS Code dan jalankan dengan ekstensi **Live Server**, atau deploy ke **Netlify / Vercel / GitHub Pages**.
2. **Cara cepat (langsung klik ganda `index.html`):**
   - Aplikasi tetap berjalan normal menggunakan soal bawaan.
   - Jika Anda mengedit `data/soal.json`, klik tombol **"Muat File soal.json Kustom"** di halaman login.

## Token Login Demo

Token bawaan untuk pengujian (dapat diubah di `js/config.js`):
- `CBT2026`
- `UJIAN01`
- `DEMO123`

## Cara Mengganti Soal

Edit file `data/soal.json` sesuai format berikut:

```json
{
  "id": 1,
  "category": "Teknologi Informasi",
  "question": "Pertanyaan Anda di sini...",
  "options": {
    "A": "Pilihan A",
    "B": "Pilihan B",
    "C": "Pilihan C",
    "D": "Pilihan D",
    "E": "Pilihan E"
  },
  "answer": "C"
}
```

## Cara Mengaktifkan Pengiriman Email Otomatis (EmailJS)

1. Buat akun gratis di [https://www.emailjs.com/](https://www.emailjs.com/).
2. Masuk ke **Email Services** → hubungkan akun Gmail Anda → salin **Service ID**.
3. Masuk ke **Email Templates** → buat template baru dengan field **To Email**: `{{to_email}}` dan isi pesan menggunakan variabel:
   - `{{exam_title}}`
   - `{{nama_peserta}}`
   - `{{email_peserta}}`
   - `{{benar}}`, `{{salah}}`, `{{tidak_dijawab}}`, `{{total_soal}}`
   - `{{skor_akhir}}`
   - `{{status_kelulusan}}`
   - `{{waktu_selesai}}`
   - `{{durasi_pengerjaan}}`
   - `{{alasan_submit}}`
   Lalu salin **Template ID**.
4. Masuk ke **Account → General** → salin **Public Key**.
5. Buka file `js/config.js`, lalu ubah bagian berikut:

```js
resultRecipientEmail: "emailkamu@gmail.com",

emailjs: {
  enabled: true,
  serviceId: "service_xxxxxxx",
  templateId: "template_xxxxxxx",
  publicKey: "xxxxxxxxxxxxxxxx"
}
```

## Pintasan Keyboard (Saat Ujian)

- **`A` – `E`**: Memilih opsi jawaban
- **`←` / `→`**: Berpindah ke soal sebelumnya / selanjutnya
- **`Esc`**: Menutup modal konfirmasi submit
