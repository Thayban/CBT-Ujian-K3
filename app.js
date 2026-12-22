/**
 * ============================================================
 *  MESIN UTAMA APLIKASI UJIAN ONLINE (CBT)
 * ============================================================
 *  Fitur:
 *  - Proteksi halaman berbasis sesi login (#login / #ujian / #hasil)
 *  - Navigasi soal satu per satu (A–E) + pintasan keyboard
 *  - Panel navigasi nomor soal (Sidebar desktop & Drawer mobile)
 *  - Countdown timer presisi berbasis timestamp (tahan refresh)
 *  - Penyimpanan otomatis jawaban di localStorage
 *  - Penilaian otomatis (skala 0–100) + pengiriman email via EmailJS
 */

(function () {
  "use strict";

  const CFG = window.CBT_CONFIG;
  const KEYS = CFG.storageKeys;
  const OPTION_KEYS = ["A", "B", "C", "D", "E"];

  // Fallback soal diambil dari data/soal-fallback.js (hasil sinkronisasi data/soal.json)
  const FALLBACK_QUESTIONS = (window.CBT_FALLBACK_SOAL && Array.isArray(window.CBT_FALLBACK_SOAL.questions))
    ? window.CBT_FALLBACK_SOAL.questions
    : [];

  // Fallback data peserta diambil dari data/peserta-fallback.js (hasil sinkronisasi data/peserta.json)
  const FALLBACK_PARTICIPANTS = (window.CBT_FALLBACK_PESERTA && Array.isArray(window.CBT_FALLBACK_PESERTA.participants))
    ? window.CBT_FALLBACK_PESERTA.participants
    : [];

  // State aplikasi
  const state = {
    questions: [],
    participants: [],
    session: null,     // { nama, email (NIM), token, loginAt }
    progress: null,    // { currentIndex, answers: { [questionId]: 'A' }, startTime, endTime }
    result: null,      // Objek ringkasan hasil setelah submit
    timerInterval: null,
    isSubmitting: false
  };

  // Referensi elemen DOM
  const el = {
    // Views
    viewLogin: document.getElementById("view-login"),
    viewExam: document.getElementById("view-exam"),
    viewResult: document.getElementById("view-result"),

    // Login
    loginExamTitle: document.getElementById("login-exam-title"),
    loginExamSubtitle: document.getElementById("login-exam-subtitle"),
    infoTotalQuestions: document.getElementById("info-total-questions"),
    infoDuration: document.getElementById("info-duration"),
    tokenFieldWrapper: document.getElementById("token-field-wrapper"),
    loginFooterHint: document.getElementById("login-footer-hint"),
    nimLookupHint: document.getElementById("nim-lookup-hint"),
    localFileNotice: document.getElementById("local-file-notice"),
    customJsonInput: document.getElementById("custom-json-input"),
    loginForm: document.getElementById("login-form"),
    btnLoginSubmit: document.getElementById("btn-login-submit"),
    btnLoginSubmitLabel: document.getElementById("btn-login-submit-label"),
    inputName: document.getElementById("input-name"),
    inputEmail: document.getElementById("input-email"),
    inputToken: document.getElementById("input-token"),
    loginError: document.getElementById("login-error"),
    loginErrorText: document.getElementById("login-error-text"),

    // Exam Header
    headerExamTitle: document.getElementById("header-exam-title"),
    headerParticipantName: document.getElementById("header-participant-name"),
    headerParticipantEmail: document.getElementById("header-participant-email"),
    autosaveBadge: document.getElementById("autosave-badge"),
    violationBadge: document.getElementById("violation-badge"),
    violationBadgeText: document.getElementById("violation-badge-text"),
    timerBox: document.getElementById("timer-box"),
    timerDisplay: document.getElementById("timer-display"),
    progressBarFill: document.getElementById("progress-bar-fill"),

    // Question Area
    questionNumberBadge: document.getElementById("question-number-badge"),
    questionCategoryBadge: document.getElementById("question-category-badge"),
    questionStatusChip: document.getElementById("question-status-chip"),
    questionText: document.getElementById("question-text"),
    optionsContainer: document.getElementById("options-container"),
    btnClearAnswer: document.getElementById("btn-clear-answer"),
    btnPrev: document.getElementById("btn-prev"),
    btnNext: document.getElementById("btn-next"),
    btnNextLabel: document.getElementById("btn-next-label"),
    btnNextIcon: document.getElementById("btn-next-icon"),

    // Navigation Sidebar & Drawer
    sidebarProgressText: document.getElementById("sidebar-progress-text"),
    drawerProgressText: document.getElementById("drawer-progress-text"),
    questionGridDesktop: document.getElementById("question-grid-desktop"),
    questionGridMobile: document.getElementById("question-grid-mobile"),
    btnOpenDrawer: document.getElementById("btn-open-drawer"),
    btnCloseDrawer: document.getElementById("btn-close-drawer"),
    mobileDrawer: document.getElementById("mobile-drawer"),
    mobileDrawerOverlay: document.getElementById("mobile-drawer-overlay"),
    btnSubmitSidebar: document.getElementById("btn-submit-sidebar"),
    btnSubmitDrawer: document.getElementById("btn-submit-drawer"),
    btnLogoutSidebar: document.getElementById("btn-logout-sidebar"),
    btnLogoutDrawer: document.getElementById("btn-logout-drawer"),

    // Confirm Modal
    confirmModal: document.getElementById("confirm-modal"),
    modalAnsweredCount: document.getElementById("modal-answered-count"),
    modalUnansweredCount: document.getElementById("modal-unanswered-count"),
    modalWarningUnanswered: document.getElementById("modal-warning-unanswered"),
    btnCancelSubmit: document.getElementById("btn-cancel-submit"),
    btnConfirmSubmit: document.getElementById("btn-confirm-submit"),

    // Anti-Cheat Warning Modal
    cheatWarningModal: document.getElementById("cheat-warning-modal"),
    cheatWarningReason: document.getElementById("cheat-warning-reason"),
    cheatWarningCount: document.getElementById("cheat-warning-count"),
    btnResumeFullscreen: document.getElementById("btn-resume-fullscreen"),

    // Result View
    resultBanner: document.getElementById("result-banner"),
    resultSubmitReason: document.getElementById("result-submit-reason"),
    resultScore: document.getElementById("result-score"),
    resultPassBadge: document.getElementById("result-pass-badge"),
    resultName: document.getElementById("result-name"),
    resultEmail: document.getElementById("result-email"),
    resultTimestamp: document.getElementById("result-timestamp"),
    resultDuration: document.getElementById("result-duration"),
    resultViolations: document.getElementById("result-violations"),
    resultCorrect: document.getElementById("result-correct"),
    resultWrong: document.getElementById("result-wrong"),
    resultUnanswered: document.getElementById("result-unanswered"),
    sheetStatusBox: document.getElementById("sheet-status-box"),
    sheetStatusIcon: document.getElementById("sheet-status-icon"),
    sheetStatusTitle: document.getElementById("sheet-status-title"),
    sheetStatusMessage: document.getElementById("sheet-status-message"),
    btnRetrySheet: document.getElementById("btn-retry-sheet"),
    emailStatusBox: document.getElementById("email-status-box"),
    emailStatusIcon: document.getElementById("email-status-icon"),
    emailStatusTitle: document.getElementById("email-status-title"),
    emailStatusMessage: document.getElementById("email-status-message"),
    btnRetryEmail: document.getElementById("btn-retry-email"),
    btnPrintResult: document.getElementById("btn-print-result"),
    btnBackToLogin: document.getElementById("btn-back-to-login")
  };

  /* ===========================================================
   *  UTILITAS PENYIMPANAN (localStorage)
   * =========================================================== */
  function readStorage(key) {
    try {
      const raw = localStorage.getItem(key);
      return raw ? JSON.parse(raw) : null;
    } catch (e) {
      return null;
    }
  }

  function writeStorage(key, value) {
    try {
      localStorage.setItem(key, JSON.stringify(value));
    } catch (e) {
      console.warn("Gagal menyimpan ke localStorage:", e);
    }
  }

  function clearExamStorage() {
    localStorage.removeItem(KEYS.session);
    localStorage.removeItem(KEYS.progress);
    localStorage.removeItem(KEYS.result);
    // Catatan: KEYS.completedNims sengaja TIDAK dihapus agar 1 NIM hanya bisa ujian 1 kali
  }

  function getCompletedNims() {
    const key = KEYS.completedNims || "cbt_app_completed_nims_v1";
    const list = readStorage(key);
    return Array.isArray(list) ? list : [];
  }

  function hasCompletedExam(nim) {
    const clean = String(nim || "").replace(/\s+/g, "").trim();
    if (!clean) return false;
    return getCompletedNims().includes(clean);
  }

  function markNimCompleted(nim) {
    const clean = String(nim || "").replace(/\s+/g, "").trim();
    if (!clean) return;
    const key = KEYS.completedNims || "cbt_app_completed_nims_v1";
    const list = getCompletedNims();
    if (!list.includes(clean)) {
      list.push(clean);
      writeStorage(key, list);
    }
  }

  /* ===========================================================
   *  MUAT DATA SOAL (data/soal.json)
   * =========================================================== */
  async function loadQuestions() {
    try {
      const response = await fetch("./soal.json", { cache: "no-store" });
      if (!response.ok) throw new Error(`HTTP ${response.status}`);
      const data = await response.json();
      if (!data || !Array.isArray(data.questions) || data.questions.length === 0) {
        throw new Error("Format soal.json tidak valid.");
      }
      state.questions = data.questions;
      if (el.localFileNotice) el.localFileNotice.classList.add("hidden");
    } catch (err) {
      console.warn("Menggunakan soal bawaan karena data/soal.json tidak dapat diakses langsung:", err.message);
      state.questions = FALLBACK_QUESTIONS.slice();
      if (el.localFileNotice) el.localFileNotice.classList.remove("hidden");
    }

    if (CFG.shuffleQuestions) {
      shuffleArray(state.questions);
    }
    updateConfigLabels();
  }

  function shuffleArray(arr) {
    for (let i = arr.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [arr[i], arr[j]] = [arr[j], arr[i]];
    }
  }

  async function loadParticipants() {
    try {
      const response = await fetch("./peserta.json", { cache: "no-store" });
      if (!response.ok) throw new Error(`HTTP ${response.status}`);
      const data = await response.json();
      if (!data || !Array.isArray(data.participants) || data.participants.length === 0) {
        throw new Error("Format peserta.json tidak valid.");
      }
      state.participants = data.participants;
    } catch (err) {
      console.warn("Menggunakan daftar peserta bawaan karena data/peserta.json tidak dapat diakses langsung:", err.message);
      state.participants = FALLBACK_PARTICIPANTS.slice();
    }
  }

  function normalizeText(str) {
    return String(str || "")
      .toUpperCase()
      .replace(/[.,]/g, " ")
      .replace(/\s+/g, " ")
      .trim();
  }

  function findParticipantByNim(nim) {
    const cleanNim = String(nim || "").replace(/\s+/g, "").trim();
    if (!cleanNim) return null;
    return state.participants.find((p) => String(p.nim).trim() === cleanNim) || null;
  }

  function updateConfigLabels() {
    document.title = `${CFG.examTitle} - ${CFG.institutionName}`;
    el.loginExamTitle.textContent = CFG.examTitle;
    el.loginExamSubtitle.textContent = CFG.examSubtitle;
    el.headerExamTitle.textContent = CFG.examTitle;
    el.infoTotalQuestions.textContent = `${state.questions.length} Soal`;
    el.infoDuration.textContent = `${CFG.durationMinutes} Menit`;

    if (el.tokenFieldWrapper) {
      el.tokenFieldWrapper.classList.toggle("hidden", !CFG.requireToken);
    }
    if (el.loginFooterHint) {
      if (CFG.requireToken) {
        el.loginFooterHint.innerHTML = `Token demo: <span class="font-mono font-semibold text-slate-700 bg-slate-100 px-2 py-0.5 rounded-md">${CFG.validTokens.join(" / ")}</span>`;
      } else {
        el.loginFooterHint.innerHTML = `Login tanpa token • <strong>${state.participants.length} mahasiswa</strong> terdaftar (Kelas 1/2/A &amp; 1/2/B)`;
      }
    }
  }

  /* ===========================================================
   *  MANAJEMEN VIEW & PROTEKSI HALAMAN (AUTH GUARD)
   * =========================================================== */
  function showView(viewName) {
    el.viewLogin.classList.add("hidden");
    el.viewExam.classList.add("hidden");
    el.viewResult.classList.add("hidden");

    if (viewName === "login") {
      el.viewLogin.classList.remove("hidden");
      if (location.hash !== "#login") history.replaceState(null, "", "#login");
    } else if (viewName === "exam") {
      el.viewExam.classList.remove("hidden");
      if (location.hash !== "#ujian") history.replaceState(null, "", "#ujian");
    } else if (viewName === "result") {
      el.viewResult.classList.remove("hidden");
      if (location.hash !== "#hasil") history.replaceState(null, "", "#hasil");
    }
    window.scrollTo(0, 0);
  }

  /**
   * Proteksi halaman:
   * - Peserta tidak bisa langsung masuk ke #ujian tanpa sesi login valid
   * - Peserta tidak bisa masuk ke #hasil tanpa data hasil ujian
   */
  function enforceRouteGuard() {
    const hash = (location.hash || "").toLowerCase();

    if (state.result) {
      renderResultView(state.result, false);
      showView("result");
      return;
    }

    if (state.session && state.progress) {
      if (Date.now() >= state.progress.endTime) {
        submitExam(true);
        return;
      }
      startExamUI();
      showView("exam");
      return;
    }

    // Jika mencoba mengakses #ujian atau #hasil tanpa login
    if (hash === "#ujian" || hash === "#hasil") {
      showLoginError("Silakan login terlebih dahulu menggunakan NIM dan Nama Lengkap yang terdaftar.");
    }
    showView("login");
  }

  /* ===========================================================
   *  AUTENTIKASI (LOGIN)
   * =========================================================== */
  function showLoginError(msg) {
    el.loginErrorText.textContent = msg;
    el.loginError.classList.remove("hidden");
  }

  function hideLoginError() {
    el.loginError.classList.add("hidden");
  }

  function isSheetsConfigured() {
    return Boolean(
      CFG.googleSheets &&
      CFG.googleSheets.enabled &&
      CFG.googleSheets.webAppUrl &&
      /^https:\/\/script\.google\.com\//i.test(CFG.googleSheets.webAppUrl.trim())
    );
  }

  async function checkNimOnSheets(nim) {
    const url = `${CFG.googleSheets.webAppUrl.trim()}?action=check&nim=${encodeURIComponent(nim)}&_t=${Date.now()}`;
    const res = await fetch(url, { method: "GET", cache: "no-store" });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    return await res.json();
  }

  async function saveResultToSheets(result) {
    const payload = {
      action: "submit",
      nim: result.emailPeserta,
      nama: result.namaPeserta,
      kelas: result.kelas || "-",
      benar: result.benar,
      salah: result.salah,
      tidakDijawab: result.tidakDijawab,
      totalSoal: result.totalSoal,
      skorAkhir: result.skorAkhir,
      statusKelulusan: result.statusKelulusan,
      durasiPengerjaan: result.durasiPengerjaan,
      violations: result.violations || 0,
      submitReasonLabel: result.submitReasonLabel || (result.autoSubmitted ? "Waktu Habis (Otomatis)" : "Disubmit Peserta"),
      autoSubmitted: result.autoSubmitted
    };

    const res = await fetch(CFG.googleSheets.webAppUrl.trim(), {
      method: "POST",
      headers: { "Content-Type": "text/plain;charset=utf-8" },
      body: JSON.stringify(payload)
    });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    return await res.json();
  }

  async function dispatchSheetSave(result) {
    if (!el.sheetStatusBox) return;
    if (!isSheetsConfigured()) {
      el.sheetStatusBox.classList.add("hidden");
      return;
    }

    el.sheetStatusBox.className = "rounded-2xl border border-blue-200 bg-blue-50 p-4 flex items-start gap-3";
    el.sheetStatusIcon.className = "shrink-0 mt-0.5 text-blue-600";
    el.sheetStatusIcon.innerHTML = `<svg class="w-5 h-5 animate-spin" fill="none" viewBox="0 0 24 24"><circle class="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" stroke-width="4"></circle><path class="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8v8H4z"></path></svg>`;
    el.sheetStatusTitle.className = "text-sm font-bold text-blue-900";
    el.sheetStatusTitle.textContent = "Menyimpan nilai ke Google Sheets...";
    el.sheetStatusMessage.className = "text-xs text-blue-800 mt-0.5 leading-relaxed";
    el.sheetStatusMessage.textContent = "Sedang merekam hasil ujian Anda ke rekap nilai dosen.";
    el.btnRetrySheet.classList.add("hidden");

    try {
      const data = await saveResultToSheets(result);
      if (data && data.ok) {
        const status = { ok: true, mode: "saved", message: "Nilai Anda berhasil direkam otomatis ke Google Sheets dan NIM telah dikunci." };
        state.result.sheetStatus = status;
        writeStorage(KEYS.result, state.result);
        applySheetStatusUI(status);
      } else if (data && data.duplicate) {
        const status = { ok: true, mode: "saved", message: "NIM ini sudah tercatat sebelumnya di Google Sheets." };
        state.result.sheetStatus = status;
        writeStorage(KEYS.result, state.result);
        applySheetStatusUI(status);
      } else {
        throw new Error((data && data.error) || "Respons server tidak valid.");
      }
    } catch (err) {
      const status = { ok: false, mode: "error", message: `Gagal menyimpan ke Google Sheets: ${err.message}` };
      state.result.sheetStatus = status;
      writeStorage(KEYS.result, state.result);
      applySheetStatusUI(status);
    }
  }

  function applySheetStatusUI(status) {
    if (!el.sheetStatusBox || !status) return;
    if (status.mode === "saved") {
      el.sheetStatusBox.className = "rounded-2xl border border-emerald-200 bg-emerald-50 p-4 flex items-start gap-3";
      el.sheetStatusIcon.className = "shrink-0 mt-0.5 text-emerald-600";
      el.sheetStatusIcon.innerHTML = `<svg class="w-5 h-5" fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z"/></svg>`;
      el.sheetStatusTitle.className = "text-sm font-bold text-emerald-900";
      el.sheetStatusTitle.textContent = "Nilai Tersimpan di Google Sheets";
      el.sheetStatusMessage.className = "text-xs text-emerald-800 mt-0.5 leading-relaxed";
      el.sheetStatusMessage.textContent = status.message;
      el.btnRetrySheet.classList.add("hidden");
    } else {
      el.sheetStatusBox.className = "rounded-2xl border border-red-200 bg-red-50 p-4 flex items-start gap-3";
      el.sheetStatusIcon.className = "shrink-0 mt-0.5 text-red-600";
      el.sheetStatusIcon.innerHTML = `<svg class="w-5 h-5" fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" d="M12 8v4m0 4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z"/></svg>`;
      el.sheetStatusTitle.className = "text-sm font-bold text-red-900";
      el.sheetStatusTitle.textContent = "Gagal Menyimpan ke Google Sheets";
      el.sheetStatusMessage.className = "text-xs text-red-800 mt-0.5 leading-relaxed";
      el.sheetStatusMessage.textContent = status.message;
      el.btnRetrySheet.classList.remove("hidden");
    }
  }

  function setLoginButtonLoading(loading) {
    if (!el.btnLoginSubmit) return;
    el.btnLoginSubmit.disabled = loading;
    if (el.btnLoginSubmitLabel) {
      el.btnLoginSubmitLabel.textContent = loading ? "Memeriksa status NIM..." : "Mulai Ujian";
    }
  }

  async function handleLoginSubmit(e) {
    e.preventDefault();
    hideLoginError();

    const nim = el.inputEmail.value.replace(/\s+/g, "").trim();
    let nama = el.inputName.value.trim();
    let kelas = "-";
    const token = el.inputToken ? el.inputToken.value.trim().toUpperCase() : "";

    if (!nim) {
      showLoginError("Mohon masukkan NIM Anda.");
      el.inputEmail.focus();
      return;
    }

    if (CFG.allowRetake === false && hasCompletedExam(nim)) {
      showLoginError(`NIM ${nim} sudah menyelesaikan ujian sebelumnya dan tidak dapat mengulang kembali.`);
      el.inputEmail.focus();
      return;
    }

    if (CFG.requireRegisteredParticipant && state.participants.length > 0) {
      const matched = findParticipantByNim(nim);
      if (!matched) {
        showLoginError("NIM tidak ditemukan pada daftar peserta kelas ini. Periksa kembali angka NIM Anda.");
        el.inputEmail.focus();
        return;
      }

      if (nama && normalizeText(nama) !== normalizeText(matched.nama)) {
        showLoginError(`Nama tidak sesuai dengan NIM tersebut. Pastikan sesuai daftar hadir (${matched.nama}).`);
        el.inputName.focus();
        return;
      }

      // Gunakan penulisan nama resmi dari daftar hadir
      nama = matched.nama;
      kelas = matched.kelas || "-";
      el.inputName.value = matched.nama;
    }

    if (nama.length < 2) {
      showLoginError("Mohon masukkan Nama Lengkap minimal 2 karakter.");
      el.inputName.focus();
      return;
    }

    if (CFG.requireToken) {
      if (!token) {
        showLoginError("Mohon masukkan Token / Kode Ujian.");
        el.inputToken.focus();
        return;
      }
      const validTokensUpper = (CFG.validTokens || []).map((t) => String(t).trim().toUpperCase());
      if (!validTokensUpper.includes(token)) {
        showLoginError("Token / Kode Ujian tidak valid. Periksa kembali token Anda.");
        el.inputToken.focus();
        return;
      }
    }

    // Cek status NIM ke server Google Sheets (lintas HP/browser/Incognito)
    if (CFG.allowRetake === false && isSheetsConfigured()) {
      setLoginButtonLoading(true);
      try {
        const check = await checkNimOnSheets(nim);
        if (check && check.ok && check.completed) {
          markNimCompleted(nim);
          setLoginButtonLoading(false);
          showLoginError(`NIM ${nim} sudah menyelesaikan ujian sebelumnya (tercatat di server) dan tidak dapat mengulang kembali.`);
          el.inputEmail.focus();
          return;
        }
      } catch (err) {
        setLoginButtonLoading(false);
        showLoginError("Gagal memverifikasi status ujian ke server. Periksa koneksi internet Anda lalu coba lagi.");
        return;
      }
      setLoginButtonLoading(false);
    }

    const now = Date.now();
    const durationMs = CFG.durationMinutes * 60 * 1000;

    state.session = {
      nama,
      email: nim,
      kelas,
      token: CFG.requireToken ? token : "TANPA-TOKEN",
      loginAt: now
    };
    state.progress = {
      currentIndex: 0,
      answers: {},
      violations: 0,
      startTime: now,
      endTime: now + durationMs
    };
    state.result = null;

    writeStorage(KEYS.session, state.session);
    writeStorage(KEYS.progress, state.progress);
    localStorage.removeItem(KEYS.result);

    if (isAntiCheatEnabled() && CFG.antiCheat.requireFullscreen) {
      enterFullscreen();
    }

    startExamUI();
    showView("exam");
  }

  /* ===========================================================
   *  MODE ANTI-CURANG (FULLSCREEN, DETEKSI TAB, BLOKIR COPY)
   * =========================================================== */
  let lastViolationTime = 0;

  function isAntiCheatEnabled() {
    return Boolean(CFG.antiCheat && CFG.antiCheat.enabled);
  }

  function isExamActive() {
    return (
      !el.viewExam.classList.contains("hidden") &&
      state.session &&
      state.progress &&
      !state.result &&
      !state.isSubmitting
    );
  }

  function enterFullscreen() {
    try {
      const docEl = document.documentElement;
      if (!document.fullscreenElement && docEl.requestFullscreen) {
        docEl.requestFullscreen().catch(() => {});
      }
    } catch (e) {}
  }

  function exitFullscreen() {
    try {
      if (document.fullscreenElement && document.exitFullscreen) {
        document.exitFullscreen().catch(() => {});
      }
    } catch (e) {}
  }

  function updateViolationBadge() {
    if (!el.violationBadge || !state.progress) return;
    if (!isAntiCheatEnabled()) {
      el.violationBadge.classList.add("hidden");
      el.violationBadge.classList.remove("flex");
      return;
    }
    const count = Number(state.progress.violations || 0);
    const max = Number(CFG.antiCheat.maxViolations || 3);
    el.violationBadge.classList.remove("hidden");
    el.violationBadge.classList.add("flex");
    el.violationBadgeText.textContent = `${count}/${max}`;

    if (count >= max - 1 && count > 0) {
      el.violationBadge.className = "flex items-center gap-1.5 text-xs font-bold text-red-700 bg-red-50 border border-red-300 px-2.5 py-1.5 rounded-lg";
    } else if (count > 0) {
      el.violationBadge.className = "flex items-center gap-1.5 text-xs font-bold text-amber-800 bg-amber-50 border border-amber-300 px-2.5 py-1.5 rounded-lg";
    } else {
      el.violationBadge.className = "flex items-center gap-1.5 text-xs font-semibold text-slate-600 bg-slate-100 border border-slate-200 px-2.5 py-1.5 rounded-lg";
    }
  }

  function recordViolation(reason) {
    if (!isAntiCheatEnabled() || !isExamActive()) return;

    // Cooldown 1.5 detik agar event visibilitychange + blur + fullscreenchange
    // dari 1 aksi yang sama hanya dihitung 1 pelanggaran
    const now = Date.now();
    if (now - lastViolationTime < 1500) return;
    lastViolationTime = now;

    const max = Number(CFG.antiCheat.maxViolations || 3);
    state.progress.violations = Number(state.progress.violations || 0) + 1;
    writeStorage(KEYS.progress, state.progress);
    updateViolationBadge();

    if (state.progress.violations >= max) {
      if (el.cheatWarningModal) el.cheatWarningModal.classList.add("hidden");
      submitExam(true, `Batas pelanggaran tercapai (${state.progress.violations}/${max}) — ${reason}`);
      return;
    }

    if (el.cheatWarningModal) {
      el.cheatWarningReason.textContent = reason;
      el.cheatWarningCount.textContent = `${state.progress.violations} / ${max}`;
      el.cheatWarningModal.classList.remove("hidden");
    }
  }

  /* ===========================================================
   *  ANTARMUKA & LOGIKA UJIAN
   * =========================================================== */
  function startExamUI() {
    el.headerParticipantName.textContent = state.session.nama;
    el.headerParticipantEmail.textContent = state.session.email;
    renderCurrentQuestion();
    renderNavigationGrids();
    updateProgressSummary();
    updateViolationBadge();
    startTimer();
  }

  function getAnsweredCount() {
    return state.questions.reduce((acc, q) => {
      return acc + (state.progress.answers[q.id] ? 1 : 0);
    }, 0);
  }

  function renderCurrentQuestion() {
    const idx = state.progress.currentIndex;
    const total = state.questions.length;
    const q = state.questions[idx];
    if (!q) return;

    const selected = state.progress.answers[q.id] || null;

    // Header badge
    el.questionNumberBadge.textContent = `SOAL ${idx + 1} / ${total}`;
    el.questionCategoryBadge.textContent = q.category || "Umum";
    el.questionCategoryBadge.classList.toggle("hidden", !q.category);

    if (selected) {
      el.questionStatusChip.textContent = `Dijawab: ${selected}`;
      el.questionStatusChip.className = "text-xs font-semibold px-2.5 py-1 rounded-full bg-emerald-100 text-emerald-700";
      el.btnClearAnswer.classList.remove("hidden");
    } else {
      el.questionStatusChip.textContent = "Belum Dijawab";
      el.questionStatusChip.className = "text-xs font-semibold px-2.5 py-1 rounded-full bg-slate-100 text-slate-500";
      el.btnClearAnswer.classList.add("hidden");
    }

    // Question text
    el.questionText.textContent = q.question;

    // Options A-E
    el.optionsContainer.innerHTML = "";
    OPTION_KEYS.forEach((letter) => {
      const text = q.options && q.options[letter];
      if (!text) return;

      const isChecked = selected === letter;
      const label = document.createElement("label");
      label.className = [
        "option-card flex items-start gap-3.5 p-4 rounded-xl border-2 cursor-pointer transition select-none",
        isChecked
          ? "border-brand-600 bg-blue-50/70 shadow-sm shadow-blue-600/10"
          : "border-slate-200 bg-white hover:border-slate-300 hover:bg-slate-50/70"
      ].join(" ");

      const input = document.createElement("input");
      input.type = "radio";
      input.name = `question_${q.id}`;
      input.value = letter;
      input.checked = isChecked;
      input.className = "sr-only";
      input.addEventListener("change", () => selectAnswer(q.id, letter));

      const letterBadge = document.createElement("span");
      letterBadge.className = [
        "option-letter w-8 h-8 rounded-lg border flex items-center justify-center text-sm font-bold shrink-0 transition",
        isChecked
          ? "bg-brand-600 border-brand-600 text-white"
          : "bg-slate-50 border-slate-300 text-slate-700"
      ].join(" ");
      letterBadge.textContent = letter;

      const textSpan = document.createElement("span");
      textSpan.className = "text-sm sm:text-[15px] text-slate-800 leading-relaxed pt-1 flex-1";
      textSpan.textContent = text;

      label.appendChild(input);
      label.appendChild(letterBadge);
      label.appendChild(textSpan);
      el.optionsContainer.appendChild(label);
    });

    // Prev Button
    el.btnPrev.disabled = idx === 0;

    // Next / Finish Button
    const isLast = idx === total - 1;
    if (isLast) {
      el.btnNext.className = "inline-flex items-center gap-2 px-5 sm:px-6 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-sm font-semibold shadow-sm shadow-emerald-600/20 transition";
      el.btnNextLabel.textContent = "Selesai & Kumpulkan";
      el.btnNextIcon.innerHTML = `<path stroke-linecap="round" stroke-linejoin="round" d="M5 13l4 4L19 7" />`;
    } else {
      el.btnNext.className = "inline-flex items-center gap-2 px-5 sm:px-6 py-2.5 rounded-xl bg-brand-600 hover:bg-brand-700 text-white text-sm font-semibold shadow-sm shadow-blue-600/20 transition";
      el.btnNextLabel.textContent = "Selanjutnya";
      el.btnNextIcon.innerHTML = `<path stroke-linecap="round" stroke-linejoin="round" d="M9 5l7 7-7 7" />`;
    }
  }

  function selectAnswer(questionId, optionLetter) {
    state.progress.answers[questionId] = optionLetter;
    saveProgressWithIndicator();
    renderCurrentQuestion();
    renderNavigationGrids();
    updateProgressSummary();
  }

  function clearCurrentAnswer() {
    const q = state.questions[state.progress.currentIndex];
    if (!q) return;
    delete state.progress.answers[q.id];
    saveProgressWithIndicator();
    renderCurrentQuestion();
    renderNavigationGrids();
    updateProgressSummary();
  }

  function goToQuestion(index) {
    if (index < 0 || index >= state.questions.length) return;
    state.progress.currentIndex = index;
    writeStorage(KEYS.progress, state.progress);
    renderCurrentQuestion();
    renderNavigationGrids();
    closeMobileDrawer();
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  function saveProgressWithIndicator() {
    writeStorage(KEYS.progress, state.progress);
    if (!el.autosaveBadge) return;
    const textSpan = el.autosaveBadge.querySelector("span:last-child");
    if (textSpan) {
      textSpan.textContent = "Menyimpan...";
      clearTimeout(saveProgressWithIndicator._t);
      saveProgressWithIndicator._t = setTimeout(() => {
        textSpan.textContent = "Tersimpan otomatis";
      }, 600);
    }
  }

  function updateProgressSummary() {
    const answered = getAnsweredCount();
    const total = state.questions.length;
    const pct = total > 0 ? Math.round((answered / total) * 100) : 0;

    el.progressBarFill.style.width = `${pct}%`;
    el.sidebarProgressText.textContent = `${answered} / ${total}`;
    el.drawerProgressText.textContent = `${answered} dari ${total} soal terjawab`;
  }

  function renderNavigationGrids() {
    const buildGrid = (container) => {
      container.innerHTML = "";
      state.questions.forEach((q, idx) => {
        const isCurrent = idx === state.progress.currentIndex;
        const isAnswered = Boolean(state.progress.answers[q.id]);

        const btn = document.createElement("button");
        btn.type = "button";
        btn.textContent = String(idx + 1);
        btn.setAttribute("aria-label", `Ke soal nomor ${idx + 1}${isAnswered ? " (sudah dijawab)" : " (belum dijawab)"}`);

        let styleClass = "";
        if (isCurrent && isAnswered) {
          styleClass = "bg-emerald-500 text-white border-2 border-brand-600 ring-2 ring-brand-600/30 shadow-sm";
        } else if (isCurrent) {
          styleClass = "bg-brand-50 text-brand-700 border-2 border-brand-600 ring-2 ring-brand-600/20 font-extrabold";
        } else if (isAnswered) {
          styleClass = "bg-emerald-500 hover:bg-emerald-600 text-white border border-emerald-500";
        } else {
          styleClass = "bg-white hover:bg-slate-100 text-slate-700 border border-slate-300";
        }

        btn.className = `relative h-10 rounded-lg text-sm font-bold transition flex items-center justify-center ${styleClass}`;
        btn.addEventListener("click", () => goToQuestion(idx));
        container.appendChild(btn);
      });
    };

    buildGrid(el.questionGridDesktop);
    buildGrid(el.questionGridMobile);
  }

  /* ===========================================================
   *  COUNTDOWN TIMER
   * =========================================================== */
  function startTimer() {
    stopTimer();
    updateTimerDisplay();
    state.timerInterval = setInterval(updateTimerDisplay, 1000);
  }

  function stopTimer() {
    if (state.timerInterval) {
      clearInterval(state.timerInterval);
      state.timerInterval = null;
    }
  }

  function updateTimerDisplay() {
    if (!state.progress) return;
    const remainingMs = state.progress.endTime - Date.now();

    if (remainingMs <= 0) {
      el.timerDisplay.textContent = "00:00";
      stopTimer();
      if (!state.isSubmitting && !state.result) {
        submitExam(true);
      }
      return;
    }

    const totalSec = Math.ceil(remainingMs / 1000);
    const hours = Math.floor(totalSec / 3600);
    const mins = Math.floor((totalSec % 3600) / 60);
    const secs = totalSec % 60;

    const pad = (n) => String(n).padStart(2, "0");
    el.timerDisplay.textContent = hours > 0
      ? `${pad(hours)}:${pad(mins)}:${pad(secs)}`
      : `${pad(mins)}:${pad(secs)}`;

    // Peringatan visual jika waktu tersisa <= 2 menit
    if (totalSec <= 120) {
      el.timerBox.className = "flex items-center gap-2 px-3 sm:px-3.5 py-1.5 rounded-xl bg-red-600 text-white font-mono text-sm sm:text-base font-bold tracking-wider shadow-sm timer-warning";
    } else {
      el.timerBox.className = "flex items-center gap-2 px-3 sm:px-3.5 py-1.5 rounded-xl bg-slate-900 text-white font-mono text-sm sm:text-base font-bold tracking-wider shadow-sm transition-colors";
    }
  }

  /* ===========================================================
   *  MOBILE DRAWER
   * =========================================================== */
  function openMobileDrawer() {
    el.mobileDrawerOverlay.classList.remove("hidden");
    el.mobileDrawer.classList.remove("translate-x-full");
  }

  function closeMobileDrawer() {
    el.mobileDrawerOverlay.classList.add("hidden");
    el.mobileDrawer.classList.add("translate-x-full");
  }

  /* ===========================================================
   *  MODAL KONFIRMASI & SUBMIT UJIAN
   * =========================================================== */
  function openConfirmModal() {
    closeMobileDrawer();
    const answered = getAnsweredCount();
    const unanswered = state.questions.length - answered;

    el.modalAnsweredCount.textContent = String(answered);
    el.modalUnansweredCount.textContent = String(unanswered);
    el.modalWarningUnanswered.classList.toggle("hidden", unanswered === 0);

    el.confirmModal.classList.remove("hidden");
  }

  function closeConfirmModal() {
    el.confirmModal.classList.add("hidden");
  }

  function formatDuration(ms) {
    const totalSec = Math.max(1, Math.round(ms / 1000));
    const mins = Math.floor(totalSec / 60);
    const secs = totalSec % 60;
    if (mins === 0) return `${secs} detik`;
    return `${mins} menit ${secs} detik`;
  }

  function submitExam(autoSubmitted = false, customReasonLabel = "") {
    if (state.isSubmitting) return;
    state.isSubmitting = true;
    stopTimer();
    closeConfirmModal();
    closeMobileDrawer();
    if (el.cheatWarningModal) el.cheatWarningModal.classList.add("hidden");
    exitFullscreen();

    let benar = 0;
    let salah = 0;
    let tidakDijawab = 0;

    state.questions.forEach((q) => {
      const userAnswer = state.progress.answers[q.id];
      if (!userAnswer) {
        tidakDijawab++;
      } else if (String(userAnswer).toUpperCase() === String(q.answer).toUpperCase()) {
        benar++;
      } else {
        salah++;
      }
    });

    const totalSoal = state.questions.length;
    const skorAkhir = totalSoal > 0 ? Math.round((benar / totalSoal) * 100) : 0;
    const finishedAt = Date.now();
    const elapsedMs = Math.min(finishedAt - state.progress.startTime, CFG.durationMinutes * 60 * 1000);
    const statusKelulusan = skorAkhir >= CFG.passingScore ? "Lulus" : "Perlu Perbaikan";

    const waktuSelesaiFormatted = new Intl.DateTimeFormat("id-ID", {
      dateStyle: "long",
      timeStyle: "short"
    }).format(new Date(finishedAt));

    const violations = Number((state.progress && state.progress.violations) || 0);
    const submitReasonLabel = customReasonLabel
      ? customReasonLabel
      : (autoSubmitted ? "Waktu Habis (Otomatis)" : "Disubmit Peserta");

    state.result = {
      namaPeserta: state.session.nama,
      emailPeserta: state.session.email,
      kelas: state.session.kelas || "-",
      token: state.session.token,
      benar,
      salah,
      tidakDijawab,
      totalSoal,
      skorAkhir,
      statusKelulusan,
      autoSubmitted,
      violations,
      submitReasonLabel,
      waktuSelesaiFormatted,
      durasiPengerjaan: formatDuration(elapsedMs),
      emailStatus: null,
      sheetStatus: null
    };

    writeStorage(KEYS.result, state.result);
    markNimCompleted(state.session.email);
    localStorage.removeItem(KEYS.progress);

    renderResultView(state.result, true);
    showView("result");
    state.isSubmitting = false;
  }

  /* ===========================================================
   *  HALAMAN HASIL & PENGIRIMAN EMAIL
   * =========================================================== */
  function renderResultView(result, triggerEmail) {
    el.resultName.textContent = result.namaPeserta;
    el.resultEmail.textContent = result.emailPeserta;
    el.resultTimestamp.textContent = result.waktuSelesaiFormatted;
    el.resultDuration.textContent = result.durasiPengerjaan;
    el.resultCorrect.textContent = String(result.benar);
    el.resultWrong.textContent = String(result.salah);
    el.resultUnanswered.textContent = String(result.tidakDijawab);
    el.resultScore.textContent = String(result.skorAkhir);

    el.resultSubmitReason.textContent = result.submitReasonLabel && result.autoSubmitted
      ? result.submitReasonLabel
      : (result.autoSubmitted
        ? "Waktu ujian telah habis — jawaban Anda dikumpulkan secara otomatis."
        : "Terima kasih telah menyelesaikan ujian dengan baik.");

    if (el.resultViolations) {
      const v = Number(result.violations || 0);
      el.resultViolations.textContent = `${v} kali`;
      if (v > 0) {
        el.resultViolations.className = "text-xs font-bold px-2.5 py-1 rounded-full bg-red-100 text-red-700";
      } else {
        el.resultViolations.className = "text-xs font-bold px-2.5 py-1 rounded-full bg-emerald-100 text-emerald-700";
      }
    }

    const isPass = result.skorAkhir >= CFG.passingScore;
    if (isPass) {
      el.resultBanner.className = "bg-gradient-to-br from-emerald-600 to-teal-700 px-6 sm:px-10 py-8 text-center text-white";
      el.resultPassBadge.textContent = `✓ ${result.statusKelulusan} (KKM: ${CFG.passingScore})`;
      el.resultPassBadge.className = "mt-2.5 text-xs font-bold px-3 py-1 rounded-full bg-white text-emerald-700";
    } else {
      el.resultBanner.className = "bg-gradient-to-br from-brand-600 to-indigo-700 px-6 sm:px-10 py-8 text-center text-white";
      el.resultPassBadge.textContent = `${result.statusKelulusan} (KKM: ${CFG.passingScore})`;
      el.resultPassBadge.className = "mt-2.5 text-xs font-bold px-3 py-1 rounded-full bg-white text-brand-700";
    }

    if (triggerEmail) {
      dispatchSheetSave(result);
      dispatchResultEmail(result);
    } else {
      if (isSheetsConfigured()) {
        if (result.sheetStatus) applySheetStatusUI(result.sheetStatus);
        else dispatchSheetSave(result);
      }
      if (result.emailStatus) applyEmailStatusUI(result.emailStatus);
      else dispatchResultEmail(result);
    }
  }

  async function dispatchResultEmail(result) {
    // Tampilkan status loading
    el.emailStatusBox.className = "rounded-2xl border border-blue-200 bg-blue-50 p-4 flex items-start gap-3";
    el.emailStatusIcon.className = "shrink-0 mt-0.5 text-blue-600";
    el.emailStatusIcon.innerHTML = `
      <svg class="w-5 h-5 animate-spin" fill="none" viewBox="0 0 24 24">
        <circle class="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" stroke-width="4"></circle>
        <path class="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8v8H4z"></path>
      </svg>`;
    el.emailStatusTitle.className = "text-sm font-bold text-blue-900";
    el.emailStatusTitle.textContent = "Mengirim ringkasan hasil ke email...";
    el.emailStatusMessage.className = "text-xs text-blue-800 mt-0.5 leading-relaxed";
    el.emailStatusMessage.textContent = `Tujuan: ${CFG.resultRecipientEmail}`;
    el.btnRetryEmail.classList.add("hidden");

    const status = await window.CBTEmail.sendResult(result, CFG);
    state.result.emailStatus = status;
    writeStorage(KEYS.result, state.result);
    applyEmailStatusUI(status);
  }

  function applyEmailStatusUI(status) {
    if (status.mode === "sent") {
      el.emailStatusBox.className = "rounded-2xl border border-emerald-200 bg-emerald-50 p-4 flex items-start gap-3";
      el.emailStatusIcon.className = "shrink-0 mt-0.5 text-emerald-600";
      el.emailStatusIcon.innerHTML = `<svg class="w-5 h-5" fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z"/></svg>`;
      el.emailStatusTitle.className = "text-sm font-bold text-emerald-900";
      el.emailStatusTitle.textContent = "Email Hasil Terkirim";
      el.emailStatusMessage.className = "text-xs text-emerald-800 mt-0.5 leading-relaxed";
      el.emailStatusMessage.textContent = status.message;
      el.btnRetryEmail.classList.add("hidden");
    } else if (status.mode === "demo") {
      el.emailStatusBox.className = "rounded-2xl border border-amber-200 bg-amber-50 p-4 flex items-start gap-3";
      el.emailStatusIcon.className = "shrink-0 mt-0.5 text-amber-600";
      el.emailStatusIcon.innerHTML = `<svg class="w-5 h-5" fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" d="M13 16h-1v-4h-1m1-4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z"/></svg>`;
      el.emailStatusTitle.className = "text-sm font-bold text-amber-900";
      el.emailStatusTitle.textContent = "Pengiriman Email Menunggu Konfigurasi";
      el.emailStatusMessage.className = "text-xs text-amber-800 mt-0.5 leading-relaxed";
      el.emailStatusMessage.textContent = status.message;
      el.btnRetryEmail.classList.add("hidden");
    } else {
      el.emailStatusBox.className = "rounded-2xl border border-red-200 bg-red-50 p-4 flex items-start gap-3";
      el.emailStatusIcon.className = "shrink-0 mt-0.5 text-red-600";
      el.emailStatusIcon.innerHTML = `<svg class="w-5 h-5" fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" d="M12 8v4m0 4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z"/></svg>`;
      el.emailStatusTitle.className = "text-sm font-bold text-red-900";
      el.emailStatusTitle.textContent = "Gagal Mengirim Email Otomatis";
      el.emailStatusMessage.className = "text-xs text-red-800 mt-0.5 leading-relaxed";
      el.emailStatusMessage.textContent = status.message;
      el.btnRetryEmail.classList.remove("hidden");
    }
  }

  /* ===========================================================
   *  EVENT LISTENERS
   * =========================================================== */
  function bindEvents() {
    el.loginForm.addEventListener("submit", handleLoginSubmit);

    // Auto-isi Nama Lengkap saat peserta mengetik NIM yang terdaftar
    el.inputEmail.addEventListener("input", () => {
      const nim = el.inputEmail.value.replace(/\s+/g, "").trim();
      const matched = findParticipantByNim(nim);
      if (matched) {
        el.inputName.value = matched.nama;
        if (el.nimLookupHint) {
          el.nimLookupHint.textContent = `✓ NIM terdaftar atas nama ${matched.nama}`;
          el.nimLookupHint.className = "text-xs mt-1.5 font-medium text-emerald-700";
        }
        hideLoginError();
      } else if (nim.length >= 11 && CFG.requireRegisteredParticipant) {
        if (el.nimLookupHint) {
          el.nimLookupHint.textContent = "NIM belum ditemukan di daftar peserta.";
          el.nimLookupHint.className = "text-xs mt-1.5 font-medium text-red-600";
        }
      } else {
        if (el.nimLookupHint) {
          el.nimLookupHint.classList.add("hidden");
        }
      }
    });

    // Load custom soal.json manual (untuk mode file://)
    el.customJsonInput.addEventListener("change", (e) => {
      const file = e.target.files && e.target.files[0];
      if (!file) return;
      const reader = new FileReader();
      reader.onload = () => {
        try {
          const parsed = JSON.parse(String(reader.result));
          if (!parsed || !Array.isArray(parsed.questions) || parsed.questions.length === 0) {
            throw new Error("Struktur harus memiliki array 'questions'.");
          }
          state.questions = parsed.questions;
          updateConfigLabels();
          hideLoginError();
          alert(`Berhasil memuat ${parsed.questions.length} soal dari ${file.name}!`);
        } catch (err) {
          showLoginError(`File JSON tidak valid: ${err.message}`);
        }
      };
      reader.readAsText(file, "UTF-8");
    });

    // Navigasi soal
    el.btnPrev.addEventListener("click", () => goToQuestion(state.progress.currentIndex - 1));
    el.btnNext.addEventListener("click", () => {
      if (state.progress.currentIndex === state.questions.length - 1) {
        openConfirmModal();
      } else {
        goToQuestion(state.progress.currentIndex + 1);
      }
    });
    el.btnClearAnswer.addEventListener("click", clearCurrentAnswer);

    // Drawer mobile
    el.btnOpenDrawer.addEventListener("click", openMobileDrawer);
    el.btnCloseDrawer.addEventListener("click", closeMobileDrawer);
    el.mobileDrawerOverlay.addEventListener("click", closeMobileDrawer);

    // Submit buttons
    el.btnSubmitSidebar.addEventListener("click", openConfirmModal);
    el.btnSubmitDrawer.addEventListener("click", openConfirmModal);
    el.btnCancelSubmit.addEventListener("click", closeConfirmModal);
    el.btnConfirmSubmit.addEventListener("click", () => submitExam(false));

    // Logout & reset
    const confirmLogout = () => {
      if (confirm("Keluar dari sesi ujian? Progres jawaban saat ini akan dihapus.")) {
        stopTimer();
        clearExamStorage();
        state.session = null;
        state.progress = null;
        state.result = null;
        el.loginForm.reset();
        if (el.nimLookupHint) el.nimLookupHint.classList.add("hidden");
        closeMobileDrawer();
        showView("login");
      }
    };
    el.btnLogoutSidebar.addEventListener("click", confirmLogout);
    el.btnLogoutDrawer.addEventListener("click", confirmLogout);

    // Result actions
    if (el.btnRetrySheet) {
      el.btnRetrySheet.addEventListener("click", () => {
        if (state.result) dispatchSheetSave(state.result);
      });
    }
    el.btnRetryEmail.addEventListener("click", () => {
      if (state.result) dispatchResultEmail(state.result);
    });
    el.btnPrintResult.addEventListener("click", () => window.print());
    el.btnBackToLogin.addEventListener("click", () => {
      stopTimer();
      clearExamStorage();
      state.session = null;
      state.progress = null;
      state.result = null;
      el.loginForm.reset();
      if (el.nimLookupHint) el.nimLookupHint.classList.add("hidden");
      showView("login");
    });

    // Proteksi jika user mengubah hash URL secara manual
    window.addEventListener("hashchange", enforceRouteGuard);

    // Anti-Cheat: tombol kembali ke layar penuh setelah peringatan
    if (el.btnResumeFullscreen) {
      el.btnResumeFullscreen.addEventListener("click", () => {
        if (el.cheatWarningModal) el.cheatWarningModal.classList.add("hidden");
        if (isAntiCheatEnabled() && CFG.antiCheat.requireFullscreen) {
          enterFullscreen();
        }
      });
    }

    // Anti-Cheat: deteksi pindah tab / minimize / keluar aplikasi
    document.addEventListener("visibilitychange", () => {
      if (document.hidden && isExamActive()) {
        recordViolation("Anda terdeteksi pindah tab atau meninggalkan halaman ujian.");
      }
    });

    // Anti-Cheat: deteksi pindah jendela / split screen
    window.addEventListener("blur", () => {
      if (isExamActive()) {
        recordViolation("Anda terdeteksi membuka jendela atau aplikasi lain di luar ujian.");
      }
    });

    // Anti-Cheat: deteksi keluar dari mode layar penuh
    document.addEventListener("fullscreenchange", () => {
      if (!document.fullscreenElement && isExamActive() && CFG.antiCheat.requireFullscreen) {
        recordViolation("Anda terdeteksi keluar dari mode layar penuh (Fullscreen).");
      }
    });

    // Anti-Cheat: blokir klik kanan & copy-paste selama ujian berlangsung
    ["contextmenu", "copy", "cut", "paste"].forEach((evt) => {
      document.addEventListener(evt, (e) => {
        if (isAntiCheatEnabled() && CFG.antiCheat.blockCopyPaste && isExamActive()) {
          e.preventDefault();
        }
      });
    });

    // Pintasan keyboard saat mengerjakan ujian
    document.addEventListener("keydown", (e) => {
      if (el.viewExam.classList.contains("hidden")) return;

      // Blokir shortcut salin/inspect saat mode anti-curang aktif
      if (isAntiCheatEnabled() && CFG.antiCheat.blockCopyPaste && isExamActive()) {
        const lowerKey = e.key.toLowerCase();
        if (
          e.key === "F12" ||
          ((e.ctrlKey || e.metaKey) && ["c", "x", "v", "u", "s", "p", "a"].includes(lowerKey)) ||
          ((e.ctrlKey || e.metaKey) && e.shiftKey && ["i", "j", "c"].includes(lowerKey))
        ) {
          e.preventDefault();
          return;
        }
      }
      if (!el.confirmModal.classList.contains("hidden")) {
        if (e.key === "Escape") closeConfirmModal();
        return;
      }
      if (["INPUT", "TEXTAREA"].includes(document.activeElement.tagName)) return;

      const keyUpper = e.key.toUpperCase();
      if (OPTION_KEYS.includes(keyUpper)) {
        const q = state.questions[state.progress.currentIndex];
        if (q && q.options && q.options[keyUpper]) {
          selectAnswer(q.id, keyUpper);
        }
      } else if (e.key === "ArrowRight") {
        if (state.progress.currentIndex < state.questions.length - 1) {
          goToQuestion(state.progress.currentIndex + 1);
        }
      } else if (e.key === "ArrowLeft") {
        if (state.progress.currentIndex > 0) {
          goToQuestion(state.progress.currentIndex - 1);
        }
      }
    });
  }

  /* ===========================================================
   *  INISIALISASI APLIKASI
   * =========================================================== */
  async function init() {
    await Promise.all([loadQuestions(), loadParticipants()]);
    updateConfigLabels();
    state.session = readStorage(KEYS.session);
    state.progress = readStorage(KEYS.progress);
    state.result = readStorage(KEYS.result);
    bindEvents();
    enforceRouteGuard();
  }

  init();
})();
