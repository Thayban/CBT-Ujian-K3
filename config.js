/**
 * ============================================================
 *  KONFIGURASI UTAMA APLIKASI UJIAN ONLINE (CBT)
 * ============================================================
 *  Edit file ini untuk mengubah:
 *  - Judul & informasi ujian
 *  - Durasi ujian (dalam menit)
 *  - Token / Kode Ujian yang valid (untuk login peserta)
 *  - Email tujuan pengiriman hasil ujian
 *  - Konfigurasi EmailJS (Service ID, Template ID, Public Key)
 */

window.CBT_CONFIG = {
  // Informasi Ujian
  examTitle: "Evaluasi Kompetensi SMK3",
  examSubtitle: "DAJ601412 - Pengantar Keselamatan Kerja Laboratorium • Kelas 1/2/A & 1/2/B",
  institutionName: "Universitas Negeri Gorontalo • Kimia",
  passingScore: 70, // Nilai KKM untuk label Lulus / Perlu Perbaikan

  // Durasi Ujian (dalam menit) — default 60 menit untuk 40 soal studi kasus
  durationMinutes: 60,

  // Acak urutan soal? (false = berurutan sesuai soal.json)
  shuffleQuestions: false,

  // Wajibkan Token / Kode Ujian saat login?
  // false = cukup login dengan NIM & Nama yang terdaftar di data/peserta.json
  requireToken: false,

  // Daftar Token / Kode Ujian (dipakai jika requireToken diubah menjadi true)
  validTokens: [
    "CBT2026",
    "UJIAN01",
    "DEMO123"
  ],

  // Wajibkan peserta terdaftar di data/peserta.json?
  requireRegisteredParticipant: true,

  // Izinkan peserta mengulang ujian?
  // false = 1 NIM hanya bisa mengerjakan 1 kali (terkunci setelah submit)
  allowRetake: false,

  // Database Google Sheets (via Google Apps Script Web App)
  googleSheets: {
    enabled: true, // Ubah menjadi true setelah Web App URL ditempel di bawah
    webAppUrl: "https://script.google.com/macros/s/AKfycbxw8uf4Q0yWYhIXX7XrIEdLoB9UT9kiD6If8vOVxqccELtciD-FZfYvcPwQAv2kf5nP/exec"
  },

  /**
   * MODE ANTI-CURANG (Anti-Cheat)
   * ---------------------------------------------------------
   * - requireFullscreen : otomatis masuk layar penuh saat ujian dimulai
   * - maxViolations     : batas maksimal keluar tab/layar penuh sebelum auto-submit
   * - blockCopyPaste    : blokir klik kanan, blok teks, copy-paste & Ctrl+C/U/S
   */
  antiCheat: {
    enabled: true,
    requireFullscreen: true,
    maxViolations: 3,
    blockCopyPaste: true
  },

  // Pengiriman Hasil Otomatis ke Email Anda
  resultRecipientEmail: "thayban@ung.ac.id",

  /**
   * KONFIGURASI EMAILJS (Gratis s.d. 200 email/bulan)
   * ---------------------------------------------------------
   * Cara mendapatkan key ini:
   * 1. Daftar di https://www.emailjs.com/
   * 2. Tambahkan Email Service (misal: Gmail) -> salin Service ID
   * 3. Buat Email Template dengan variabel berikut -> salin Template ID:
   *      {{to_email}}, {{nama_peserta}}, {{email_peserta}},
   *      {{benar}}, {{salah}}, {{tidak_dijawab}},
   *      {{total_soal}}, {{skor_akhir}}, {{status_kelulusan}},
   *      {{waktu_selesai}}, {{durasi_pengerjaan}}
   * 4. Buka Account -> General -> salin Public Key
   * 5. Tempel ketiga nilai tersebut di bawah ini dan ubah `enabled: true`.
   */
  emailjs: {
    enabled: true, // Ubah menjadi `true` setelah key EmailJS diisi
    serviceId: "service_w7yh59s",
    templateId: "template_c9lg4fo",
    publicKey: "AyZz7GJQ8lNjebG9s"
  },

  // Kunci penyimpanan di browser (localStorage)
  storageKeys: {
    session: "cbt_app_session_v1",
    progress: "cbt_app_progress_v1",
    result: "cbt_app_result_v1",
    completedNims: "cbt_app_completed_nims_v1"
  }
};
