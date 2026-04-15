const APP_MODE = "sheets";
const GOOGLE_SHEETS_CONFIG = window.GOOGLE_SHEETS_CONFIG || {};
const LOCAL_SESSION_KEY = "manj_admin_local_session_v1";

const state = {
  user: null,
  currentView: "dashboard",
  students: [],
  allStudents: [],
  visibleStudents: [],
  selectedStudent: null,
  pagination: { page: 1, totalPages: 1, total: 0, limit: 25 },
  isLoadingMore: false,
  filters: {
    search: "",
    program: "",
    sourceSheet: "",
    entryYear: "",
    academicStatus: "",
    validationStatus: "",
    sortBy: "updatedAt",
    sortDir: "desc"
  },
  charts: {
    year: null,
    program: null
  },
  programOptions: [],
  sourceSheetOptions: [],
  yearOptions: [],
  studentsLoaded: false,
  studentsLoading: false,
  studentRequestId: 0
};

const googleSheetsBootstrapCache = {
  data: null,
  timestamp: 0,
  promise: null
};

const dashboardSummaryCache = {
  data: null,
  timestamp: 0,
  promise: null
};

const sheetSyncState = {
  promise: null
};

const app = document.querySelector("#app");
const runtime = {
  sheetsMode: true
};
const MAHASANTRI_SHEET_NAMES = [
  "Program Tamhidiyah",
  "2017-2020",
  "2021-2022",
  "2022-2023",
  "2023-2024",
  "2024-2025",
  "Penerima Besiswa",
  "Data Mahasantri status Siswa",
];

const SOURCE_SHEET_LABELS = {};
const FIXED_PROGRAM_NAME = "Fiqh dan Ushul Fiqh (fiqh wa ushuluhu)";

function getLocalSession() {
  const raw = localStorage.getItem(LOCAL_SESSION_KEY);
  return raw ? JSON.parse(raw) : null;
}

function setLocalSession(user) {
  localStorage.setItem(LOCAL_SESSION_KEY, JSON.stringify(user));
}

function clearLocalSession() {
  localStorage.removeItem(LOCAL_SESSION_KEY);
}

function buildManualRawFields(payload) {
  return {
    nim: { label: "NIM", value: payload.nim || "" },
    nama_lengkap_mahasantri: { label: "Nama Lengkap Mahasantri", value: payload.fullName || "" },
    nomor_statistik_mahad_aly: { label: "Nomor Statistik Ma'had Aly", value: payload.statisticsNumber || "" },
    nik: { label: "NIK", value: payload.nik || "" },
    tempat_lahir: { label: "Tempat Lahir", value: payload.birthPlace || "" },
    tanggal_lahir: { label: "Tanggal Lahir", value: payload.birthDate || "" },
    jenis_kelamin: { label: "Jenis Kelamin", value: payload.gender || "" },
    asal_negara: { label: "Asal Negara", value: payload.countryOrigin || "" },
    tanggal_pertama_masuk_mahad_aly: { label: "Tanggal Pertama Masuk Ma'had Aly", value: payload.firstEntryDate || "" },
    alamat: { label: "Alamat", value: payload.address || "" },
    kab_kota: { label: "Kab./Kota", value: payload.city || "" },
    provinsi: { label: "Provinsi", value: payload.province || "" },
    jumlah_saudara: { label: "Jumlah Saudara", value: payload.siblingsCount || "" },
    anak_ke: { label: "Anak Ke", value: payload.childOrder || "" },
    email: { label: "Email", value: payload.email || "" },
    program_studi: { label: "Program Studi", value: payload.program || "" },
    tahun_masuk: { label: "Tahun Masuk", value: payload.entryYear || "" },
    status_akademik: { label: "Status Akademik", value: payload.academicStatus || "" },
    tanggal_mulai_aktif_cuti: { label: "Tanggal Mulai Aktif/Cuti", value: payload.activeStatusDate || "" },
    jenjang_pendidikan: { label: "Jenjang Pendidikan", value: payload.educationLevel || "" },
    takhasus: { label: "Takhasus", value: payload.takhasus || "" },
    kekhususan_konsentrasi: { label: "Kekhususan/Konsentrasi", value: payload.concentration || "" },
    semester_sedang_dijalani: { label: "Semester Yang Sedang Dijalani", value: payload.currentSemester || "" },
    asal_jenjang_pendidikan_sebelumnya: { label: "Asal Jenjang Pendidikan Sebelumnya", value: payload.previousEducationOrigin || "" },
    jenjang_pendidikan_sebelumnya_tingkat: { label: "Jenjang Pendidikan Sebelumnya - Tingkat", value: payload.previousSchoolLevel || "" },
    jenjang_pendidikan_sebelumnya_kelas: { label: "Jenjang Pendidikan Sebelumnya - Kelas", value: payload.previousSchoolClass || "" },
    jenjang_pendidikan_sebelumnya_tahun_masuk: { label: "Jenjang Pendidikan Sebelumnya - Tahun Masuk", value: payload.previousSchoolEntryYear || "" },
    jenjang_pendidikan_sebelumnya_fakultas: { label: "Jenjang Pendidikan Sebelumnya - Fakultas", value: payload.previousSchoolFaculty || "" },
    jenjang_pendidikan_sebelumnya_prodi: { label: "Jenjang Pendidikan Sebelumnya - Prodi", value: payload.previousSchoolProgram || "" },
    sumber_utama_biaya_pendidikan: { label: "Sumber Utama Biaya Pendidikan", value: payload.fundingSource || "" },
    rata_rata_penghasilan_orangtua_wali_per_bulan: { label: "Rata-Rata Penghasilan Orangtua/Wali per Bulan", value: payload.parentIncome || "" },
    nik_ayah_wali: { label: "NIK Ayah/Wali", value: payload.fatherNik || "" },
    nama_ayah_wali: { label: "Nama Ayah/Wali", value: payload.fatherName || "" },
    tempat_tanggal_lahir_ayah_wali: { label: "TEMPAT/TGL.LAHIR Ayah/Wali", value: payload.fatherBirthInfo || "" },
    nik_ibu_wali: { label: "NIK Ibu/Wali", value: payload.motherNik || "" },
    nama_ibu_wali: { label: "Nama Ibu/Wali", value: payload.motherName || "" },
    tempat_tanggal_lahir_ibu_wali: { label: "TEMPAT/TGL.LAHIR Ibu/Wali", value: payload.motherBirthInfo || "" },
    pekerjaan_ayah_wali: { label: "Pekerjaan Orangtua/Wali Ayah/Wali", value: payload.fatherJob || "" },
    pekerjaan_ibu_wali: { label: "Pekerjaan Orangtua/Wali Ibu/Wali", value: payload.motherJob || "" },
    pendidikan_ayah_wali: { label: "Pendidikan Orangtua/Wali Ayah/Wali", value: payload.fatherEducation || "" },
    pendidikan_ibu_wali: { label: "Pendidikan Orangtua/Wali Ibu/Wali", value: payload.motherEducation || "" },
    status_penerima_beasiswa: { label: "Status Penerima Beasiswa", value: payload.scholarshipStatus || "" },
    status_penerima_beasiswa_miskin: { label: "Status Penerima Beasiswa Mahasantri Miskin", value: payload.scholarshipPoor || "" },
    status_penerima_beasiswa_bidik_misi: { label: "Status Penerima Beasiswa Bidik Misi", value: payload.scholarshipBidikMisi || "" },
    sheet_sumber: { label: "Sheet Sumber", value: payload.sourceSheet || "" },
    catatan_administrasi: { label: "Catatan Administrasi", value: payload.adminNotes || "-" }
  };
}

function collectStudentFormPayload(formData, fallback = {}) {
  return {
    nim: formData.get("nim") || fallback.nim || "",
    fullName: formData.get("fullName") || fallback.fullName || "",
    statisticsNumber: formData.get("statisticsNumber") || fallback.statisticsNumber || "",
    nik: formData.get("nik") || fallback.nik || "",
    birthPlace: formData.get("birthPlace") || fallback.birthPlace || "",
    birthDate: formData.get("birthDate") || fallback.birthDate || "",
    gender: formData.get("gender") || fallback.gender || "Laki-laki",
    countryOrigin: formData.get("countryOrigin") || fallback.countryOrigin || "Indonesia",
    firstEntryDate: formData.get("firstEntryDate") || fallback.firstEntryDate || "",
    address: formData.get("address") || fallback.address || "",
    city: formData.get("city") || fallback.city || "",
    province: formData.get("province") || fallback.province || "",
    siblingsCount: formData.get("siblingsCount") || fallback.siblingsCount || "",
    childOrder: formData.get("childOrder") || fallback.childOrder || "",
    phone: formData.get("phone") || fallback.phone || "",
    email: formData.get("email") || fallback.email || "",
    program: formData.get("program") || fallback.program || FIXED_PROGRAM_NAME,
    entryYear: Number(formData.get("entryYear") || fallback.entryYear || new Date().getFullYear()),
    academicStatus: formData.get("academicStatus") || fallback.academicStatus || "Aktif",
    activeStatusDate: formData.get("activeStatusDate") || fallback.activeStatusDate || "",
    educationLevel: formData.get("educationLevel") || fallback.educationLevel || "",
    takhasus: formData.get("takhasus") || fallback.takhasus || "",
    concentration: formData.get("concentration") || fallback.concentration || "",
    currentSemester: formData.get("currentSemester") || fallback.currentSemester || "",
    previousEducationOrigin: formData.get("previousEducationOrigin") || fallback.previousEducationOrigin || "",
    previousSchoolLevel: formData.get("previousSchoolLevel") || fallback.previousSchoolLevel || "",
    previousSchoolClass: formData.get("previousSchoolClass") || fallback.previousSchoolClass || "",
    previousSchoolEntryYear: formData.get("previousSchoolEntryYear") || fallback.previousSchoolEntryYear || "",
    previousSchoolFaculty: formData.get("previousSchoolFaculty") || fallback.previousSchoolFaculty || "",
    previousSchoolProgram: formData.get("previousSchoolProgram") || fallback.previousSchoolProgram || "",
    fundingSource: formData.get("fundingSource") || fallback.fundingSource || "",
    parentIncome: formData.get("parentIncome") || fallback.parentIncome || "",
    fatherNik: formData.get("fatherNik") || fallback.fatherNik || "",
    fatherName: formData.get("fatherName") || fallback.fatherName || "",
    fatherBirthInfo: formData.get("fatherBirthInfo") || fallback.fatherBirthInfo || "",
    motherNik: formData.get("motherNik") || fallback.motherNik || "",
    motherName: formData.get("motherName") || fallback.motherName || "",
    motherBirthInfo: formData.get("motherBirthInfo") || fallback.motherBirthInfo || "",
    fatherJob: formData.get("fatherJob") || fallback.fatherJob || "",
    motherJob: formData.get("motherJob") || fallback.motherJob || "",
    fatherEducation: formData.get("fatherEducation") || fallback.fatherEducation || "",
    motherEducation: formData.get("motherEducation") || fallback.motherEducation || "",
    scholarshipStatus: formData.get("scholarshipStatus") || fallback.scholarshipStatus || "",
    scholarshipPoor: formData.get("scholarshipPoor") || fallback.scholarshipPoor || "",
    scholarshipBidikMisi: formData.get("scholarshipBidikMisi") || fallback.scholarshipBidikMisi || "",
    sourceSheet: formData.get("sourceSheet") || fallback.sourceSheet || "Manual Entry",
    adminNotes: formData.get("adminNotes") || fallback.adminNotes || ""
  };
}

function buildActorPayload(action) {
  const username = state.user?.username || "";
  const fullName = state.user?.fullName || username || "Sistem";
  return {
    action,
    username,
    fullName,
    label: username ? `${fullName} (${username})` : fullName,
    role: state.user?.role || "system"
  };
}

function formatActivityAction(action) {
  const labels = {
    create: "Tambah data",
    update: "Perbarui data",
    delete: "Hapus data",
    validate: "Validasi sheet",
    import: "Import Excel"
  };
  return labels[action] || "Aktivitas data";
}

function normalizeSourceSheetLabel(value) {
  const normalized = String(value || "").trim();
  return SOURCE_SHEET_LABELS[normalized] || normalized;
}

function looksLikeNim(value) {
  const normalized = String(value || "").trim();
  if (!normalized) return false;
  return /^[0-9]{8,}$/.test(normalized) || /^MANJ[0-9A-Z-]+$/i.test(normalized);
}

function normalizeStudentForApp(student) {
  const nim = String(student.nim || "").trim();
  const fullName = String(student.fullName || "").trim();
  const shouldSwap = !looksLikeNim(nim) && looksLikeNim(fullName);
  return {
    ...student,
    nim: shouldSwap ? fullName : nim,
    fullName: shouldSwap ? nim : fullName,
    sourceSheet: normalizeSourceSheetLabel(student.sourceSheet || "")
  };
}

function normalizeStudentCollection(students = []) {
  return students.map((student) => normalizeStudentForApp(student));
}

function sortSourceSheets(items = []) {
  const preferredOrder = [
    "Program Tamhidiyah",
    "2017-2020",
    "2021-2022",
    "2022-2023",
    "2023-2024",
    "2024-2025",
    "Penerima Besiswa",
    "Data Mahasantri status Siswa",
    "Manual Entry"
  ];
  const set = new Set(items);
  return [
    ...preferredOrder.filter((item) => set.has(item)),
    ...items.filter((item) => !preferredOrder.includes(item)).sort()
  ];
}

function fileToDataUrl(file) {
  return new Promise((resolve, reject) => {
    if (!file) return resolve("");
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result);
    reader.onerror = reject;
    reader.readAsDataURL(file);
  });
}

async function fileToBase64Payload(file) {
  if (!file || !file.size) return null;
  const buffer = await file.arrayBuffer();
  const bytes = new Uint8Array(buffer);
  let binary = "";
  const chunkSize = 0x8000;
  for (let index = 0; index < bytes.length; index += chunkSize) {
    binary += String.fromCharCode.apply(null, bytes.subarray(index, index + chunkSize));
  }
  return {
    fileName: file.name || "foto-mahasantri.jpg",
    mimeType: file.type || "image/jpeg",
    dataBase64: btoa(binary)
  };
}

async function uploadPhotoToGoogleDrive(file, studentMeta = {}) {
  const photoPayload = await fileToBase64Payload(file);
  if (!photoPayload) return "";
  const response = await callGoogleSheets("uploadphoto", {
    ...photoPayload,
    studentId: studentMeta.studentId || `mhs-${Date.now()}`,
    fullName: studentMeta.fullName || "Mahasantri"
  });
  return response.photo?.url || "";
}

function normalizeString(value) {
  return String(value ?? "").replace(/\s+/g, " ").trim();
}

function slugifyKey(value) {
  return normalizeString(value)
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "_")
    .replace(/^_+|_+$/g, "");
}

function sanitizeCellValue(value) {
  if (value == null) return "";
  if (typeof value === "object") {
    if (value.text) return normalizeString(value.text);
    if (value.result) return normalizeString(value.result);
  }
  return normalizeString(value);
}

function dedupeLabelSegments(value) {
  const normalized = normalizeString(value);
  if (!normalized) return "";
  const words = normalized.split(" ");
  const deduped = [];
  for (const word of words) {
    if (!deduped.length || deduped[deduped.length - 1].toLowerCase() !== word.toLowerCase()) {
      deduped.push(word);
    }
  }
  const joined = deduped.join(" ");
  const half = Math.floor(deduped.length / 2);
  if (half > 0) {
    const firstHalf = deduped.slice(0, half).join(" ").toLowerCase();
    const secondHalf = deduped.slice(half).join(" ").toLowerCase();
    if (firstHalf && firstHalf === secondHalf) {
      return deduped.slice(0, half).join(" ");
    }
  }
  return joined;
}

function collapseRepeatedPhrases(tokens) {
  const result = tokens.slice();
  const maxPhraseLength = Math.min(8, Math.floor(result.length / 2));
  for (let size = maxPhraseLength; size >= 1; size -= 1) {
    let index = 0;
    while (index + size < result.length) {
      const phrase = result.slice(index, index + size).join(" ").toLowerCase();
      let repeatCount = 1;
      while (index + size * (repeatCount + 1) <= result.length) {
        const nextPhrase = result.slice(index + size * repeatCount, index + size * (repeatCount + 1)).join(" ").toLowerCase();
        if (nextPhrase !== phrase) break;
        repeatCount += 1;
      }
      if (repeatCount > 1) {
        result.splice(index + size, size * (repeatCount - 1));
      } else {
        index += 1;
      }
    }
  }
  return result;
}

function prettifyWorkbookLabel(value) {
  const cleaned = dedupeLabelSegments(value);
  if (!cleaned) return "";
  const collapsedTokens = collapseRepeatedPhrases(cleaned.split(" "));
  const output = [];
  for (const token of collapsedTokens) {
    const lower = token.toLowerCase();
    const last = output[output.length - 1];
    if (last && last.toLowerCase() === lower) continue;
    output.push(token);
  }
  let text = output.join(" ");
  const compactPatterns = [
    [/^NO(\s+NO)*$/i, "No"],
    [/^Data Diri Mahasantri\s+/i, ""],
    [/^Aktivitas Belajar Mahasantri\s+/i, ""],
    [/^Informasi Orangtua\/Wali Mahasantri\s+/i, ""],
    [/^Informasi Beasiswa\s+/i, ""],
    [/^Informasi Alamat Tempat Tinggal Mahasantri\s+/i, ""]
  ];
  compactPatterns.forEach(([pattern, replacement]) => {
    text = text.replace(pattern, replacement);
  });
  return normalizeString(text);
}

function buildSheetHeaderMap(rows) {
  const groupHeader = rows[0] || [];
  const mainHeader = rows[1] || [];
  const midHeader = rows[2] || [];
  const subHeader = rows[3] || [];
  return Array.from({ length: Math.max(groupHeader.length, mainHeader.length, midHeader.length, subHeader.length) }, (_, index) => {
    const group = sanitizeCellValue(groupHeader[index]);
    const primary = sanitizeCellValue(mainHeader[index]);
    const tertiary = sanitizeCellValue(midHeader[index]);
    const secondary = sanitizeCellValue(subHeader[index]);
    const combined = [group, primary, tertiary, secondary].filter(Boolean).join(" ");
    return {
      index,
      label: combined || `Kolom ${index + 1}`,
      key: slugifyKey(combined || `kolom_${index + 1}`)
    };
  });
}

function findHeaderIndex(headerMap, patterns = []) {
  const normalizedPatterns = patterns.map((pattern) => normalizeString(pattern).toLowerCase());
  const matched = headerMap.find(({ label }) => {
    const normalized = normalizeString(label).toLowerCase();
    return normalizedPatterns.some((pattern) => normalized.includes(pattern));
  });
  return matched ? matched.index : -1;
}

function getRowValueByHeader(row, headerMap, patterns = [], fallback = "") {
  const index = findHeaderIndex(headerMap, patterns);
  if (index < 0) return fallback;
  return sanitizeCellValue(row[index] ?? fallback);
}

function parseGender(value) {
  const normalized = normalizeString(value).toLowerCase();
  if (["1", "l", "lk", "laki-laki", "laki laki", "male"].includes(normalized)) return "Laki-laki";
  if (["0", "p", "pr", "perempuan", "female"].includes(normalized)) return "Perempuan";
  return normalized.includes("perempuan") ? "Perempuan" : "Laki-laki";
}

function parseAcademicStatus(value, sheetName) {
  const normalized = normalizeString(value).toLowerCase();
  if (normalized.includes("lulus")) return "Lulus";
  if (normalized.includes("cuti")) return "Cuti";
  if (normalized.includes("nonaktif")) return "Nonaktif";
  if (normalized.includes("aktif") || normalized === "1" || normalized === "4") return "Aktif";
  if (sheetName === "Data Mahasantri status Siswa") return "Aktif";
  return "Aktif";
}

function buildIsoDate(day, month, year) {
  const d = Number(day);
  const m = Number(month);
  const y = Number(year);
  if (!d || !m || !y) return "";
  return `${String(y).padStart(4, "0")}-${String(m).padStart(2, "0")}-${String(d).padStart(2, "0")}`;
}

function parseEntryYear(sheetName, row, headerMap) {
  const fromSheet = sheetName.match(/(\d{4})/);
  const candidates = [
    getRowValueByHeader(row, headerMap, ["tahun masuk"]),
    getRowValueByHeader(row, headerMap, ["tanggal pertama masuk ma'had aly thn"]),
    getRowValueByHeader(row, headerMap, ["tanggal mulai aktif/cuti thn"]),
    fromSheet?.[1]
  ];
  for (const value of candidates) {
    const year = Number(String(value || "").match(/\d{4}/)?.[0]);
    if (year >= 2000 && year <= 2100) return year;
  }
  return new Date().getFullYear();
}

function parseProgram(row, headerMap) {
  const candidates = [
    getRowValueByHeader(row, headerMap, ["takhasus"]),
    getRowValueByHeader(row, headerMap, ["kekhususan/konsentrasi"]),
    getRowValueByHeader(row, headerMap, ["prodi"]),
    FIXED_PROGRAM_NAME
  ];
  for (const candidate of candidates) {
    const value = normalizeString(candidate);
    if (value && !/^\d+(\.\d+)?$/.test(value) && value !== "-") {
      return value;
    }
  }
  return "Belum Ditentukan";
}

function buildRawFields(row, headerMap) {
  const rawFields = {};
  headerMap.forEach(({ key, label, index }) => {
    const value = sanitizeCellValue(row[index]);
    if (!value) return;
    const uniqueKey = rawFields[key] == null ? key : `${key}_${index + 1}`;
    rawFields[uniqueKey] = {
      label: dedupeLabelSegments(label),
      value
    };
  });
  return rawFields;
}

function extractWorkbookSections(rows) {
  const sectionStarts = [];
  rows.forEach((row, index) => {
    const normalized = row.map((cell) => normalizeLabel(cell)).filter(Boolean);
    if (normalized.includes("no") && normalized.some((cell) => cell.includes("data diri mahasantri"))) {
      sectionStarts.push(index);
    }
  });
  if (!sectionStarts.length) {
    return [{ startIndex: 0, rows }];
  }
  return sectionStarts.map((startIndex, index) => ({
    startIndex,
    rows: rows.slice(startIndex, sectionStarts[index + 1] ?? rows.length)
  }));
}

function normalizeWorkbookRows(rows, sheetName, startIndex = 0) {
  const headerMap = buildSheetHeaderMap(rows);
  return rows
    .slice(4)
    .map((row, recordIndex) => {
      const statisticsNumber = getRowValueByHeader(row, headerMap, ["nomor statistik ma'had aly"]);
      const nim = getRowValueByHeader(row, headerMap, ["nomor induk mahasantri", "(nim)"]);
      const fullName = getRowValueByHeader(row, headerMap, ["nama lengkap mahasantri"]);
      if (!fullName) return null;
      if (
        /nomor induk|data diri|mahasantri|nim/i.test(nim) ||
        /nama lengkap|data diri|mahasantri/i.test(fullName)
      ) {
        return null;
      }
      const rawFields = buildRawFields(row, headerMap);
      const birthDay = getRowValueByHeader(row, headerMap, ["tanggal lahir tgl"]);
      const birthMonth = getRowValueByHeader(row, headerMap, ["tanggal lahir bln"]);
      const birthYear = getRowValueByHeader(row, headerMap, ["tanggal lahir thn"]);
      const entryDay = getRowValueByHeader(row, headerMap, ["tanggal pertama masuk ma'had aly tgl"]);
      const entryMonth = getRowValueByHeader(row, headerMap, ["tanggal pertama masuk ma'had aly bln"]);
      const entryYear = getRowValueByHeader(row, headerMap, ["tanggal pertama masuk ma'had aly thn"]);
      const activeDay = getRowValueByHeader(row, headerMap, ["tanggal mulai aktif/cuti tgl"]);
      const activeMonth = getRowValueByHeader(row, headerMap, ["tanggal mulai aktif/cuti bln"]);
      const activeYear = getRowValueByHeader(row, headerMap, ["tanggal mulai aktif/cuti thn"]);
      const addressParts = [
        getRowValueByHeader(row, headerMap, ["alamat"]),
        getRowValueByHeader(row, headerMap, ["kab./kota"]),
        getRowValueByHeader(row, headerMap, ["provinsi"])
      ].filter((value) => value && value !== "0");
      return {
        id: `mhs-${Date.now()}-${Math.round(Math.random() * 1e6)}`,
        nim,
        fullName,
        statisticsNumber,
        nik: getRowValueByHeader(row, headerMap, ["nomor induk kependudukan", " nik "], ""),
        birthPlace: getRowValueByHeader(row, headerMap, ["tempat lahir"]) || "-",
        birthDate: buildIsoDate(birthDay, birthMonth, birthYear) || new Date().toISOString().slice(0, 10),
        gender: parseGender(getRowValueByHeader(row, headerMap, ["jenis kelamin"])),
        address: addressParts.join(", ") || "-",
        phone: "-",
        email: `${(nim || fullName).toLowerCase().replace(/[^a-z0-9]/g, "") || `row${startIndex + recordIndex + 5}`}@manj.local`,
        program: parseProgram(row, headerMap),
        entryYear: parseEntryYear(sheetName, row, headerMap),
        academicStatus: parseAcademicStatus(getRowValueByHeader(row, headerMap, ["status keaktifan"]), sheetName),
        photoUrl: "",
        validationStatus: "Belum Validasi",
        locked: false,
        sourceSheet: normalizeSourceSheetLabel(sheetName),
        sourceRowNumber: startIndex + recordIndex + 5,
        rawFields,
        countryOrigin: getRowValueByHeader(row, headerMap, ["asal negara"]),
        firstEntryDate: buildIsoDate(entryDay, entryMonth, entryYear),
        city: getRowValueByHeader(row, headerMap, ["kab./kota"]),
        province: getRowValueByHeader(row, headerMap, ["provinsi"]),
        siblingsCount: getRowValueByHeader(row, headerMap, ["jumlah saudara"]),
        childOrder: getRowValueByHeader(row, headerMap, ["anak ke"]),
        activeStatusDate: buildIsoDate(activeDay, activeMonth, activeYear),
        educationLevel: getRowValueByHeader(row, headerMap, ["jenjang pendidikan"]),
        takhasus: getRowValueByHeader(row, headerMap, ["takhasus"]),
        concentration: getRowValueByHeader(row, headerMap, ["kekhususan/konsentrasi"]),
        currentSemester: getRowValueByHeader(row, headerMap, ["semester yang sedang dijalani"]),
        previousEducationOrigin: getRowValueByHeader(row, headerMap, ["asal jenjang pendidikan sebelumnya"]),
        previousSchoolLevel: getRowValueByHeader(row, headerMap, ["tingkat"]),
        previousSchoolClass: getRowValueByHeader(row, headerMap, ["kelas"]),
        previousSchoolEntryYear: getRowValueByHeader(row, headerMap, ["tahun masuk"]),
        previousSchoolFaculty: getRowValueByHeader(row, headerMap, ["fakultas"]),
        previousSchoolProgram: getRowValueByHeader(row, headerMap, ["prodi"]),
        fundingSource: getRowValueByHeader(row, headerMap, ["sumber utama biaya pendidikan"]),
        parentIncome: getRowValueByHeader(row, headerMap, ["rata-rata penghasilan"]),
        fatherNik: getRowValueByHeader(row, headerMap, ["ayah/wali nik"]),
        fatherName: getRowValueByHeader(row, headerMap, ["ayah/wali"], ""),
        fatherBirthInfo: getRowValueByHeader(row, headerMap, ["ayah/wali tempat/tgl.lahir"]),
        motherNik: getRowValueByHeader(row, headerMap, ["ibu/wali nik"]),
        motherName: getRowValueByHeader(row, headerMap, ["ibu/wali"], ""),
        motherBirthInfo: getRowValueByHeader(row, headerMap, ["ibu/wali tempat/tgl.lahir"]),
        fatherJob: getRowValueByHeader(row, headerMap, ["pekerjaan orangtua/wali ayah/wali"]),
        motherJob: getRowValueByHeader(row, headerMap, ["pekerjaan orangtua/wali ibu/wali"]),
        fatherEducation: getRowValueByHeader(row, headerMap, ["pendidikan orangtua/wali ayah/wali"]),
        motherEducation: getRowValueByHeader(row, headerMap, ["pendidikan orangtua/wali ibu/wali"]),
        scholarshipStatus: getRowValueByHeader(row, headerMap, ["status penerima beasiswa"]),
        scholarshipPoor: getRowValueByHeader(row, headerMap, ["status penerima beasiswa mahasantri miskin"]),
        scholarshipBidikMisi: getRowValueByHeader(row, headerMap, ["status penerima beasiswa bidik misi"]),
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
        validatedAt: null,
        validatedBy: null
      };
    })
    .filter(Boolean);
}

function parseMahasantriWorkbook(workbook) {
  const imported = [];
  for (const sheetName of MAHASANTRI_SHEET_NAMES) {
    const sheet = workbook.Sheets[sheetName];
    if (!sheet) continue;
    const rows = XLSX.utils.sheet_to_json(sheet, { header: 1, defval: "" });
    for (const section of extractWorkbookSections(rows)) {
      for (const student of normalizeWorkbookRows(section.rows, sheetName, section.startIndex)) {
        imported.push(student);
      }
    }
  }
  return imported;
}

function buildDashboardPayload(students, logs = []) {
  const sourceSheetSummaryMap = students.reduce((acc, student) => {
    const key = normalizeSourceSheetLabel(student.sourceSheet || "Manual Entry");
    acc[key] = (acc[key] || 0) + 1;
    return acc;
  }, {});
  const stats = {
    total: students.length,
    aktif: students.filter((item) => item.academicStatus === "Aktif").length,
    lulus: students.filter((item) => item.academicStatus === "Lulus").length,
    cuti: students.filter((item) => item.academicStatus === "Cuti").length
  };
  const yearlyMap = students.reduce((acc, student) => {
    acc[student.entryYear] = (acc[student.entryYear] || 0) + 1;
    return acc;
  }, {});
  const programMap = students.reduce((acc, student) => {
    acc[student.program] = (acc[student.program] || 0) + 1;
    return acc;
  }, {});
  const sourceSheetSummary = sortSourceSheets(Object.keys(sourceSheetSummaryMap)).map((name) => ({
    name,
    count: sourceSheetSummaryMap[name]
  }));
  return {
    stats,
    yearlyChart: Object.entries(yearlyMap).map(([year, value]) => ({ year, value })),
    programChart: Object.entries(programMap).map(([program, value]) => ({ program, value })),
    pendingValidation: sourceSheetSummary,
    pendingBySourceSheet: sourceSheetSummary,
    activities: (logs.length
      ? logs
          .slice()
          .sort((a, b) => new Date(b.createdAt || b.updatedAt || 0) - new Date(a.createdAt || a.updatedAt || 0))
          .slice(0, 5)
          .map((log) => ({
            id: log.id || `${log.studentId}-${log.createdAt}`,
            title: `${formatActivityAction(log.action)}: ${log.studentName || "Mahasantri"}`,
            description: `${log.actor || "Sistem"} • ${log.role || "system"} • ${normalizeSourceSheetLabel(log.sourceSheet || "Manual Entry")}`,
            time: log.createdAt || new Date().toISOString()
          }))
      : students
          .slice()
          .sort((a, b) => new Date(b.updatedAt) - new Date(a.updatedAt))
          .slice(0, 5)
          .map((student) => ({
            id: student.id,
            title: `${student.fullName} diperbarui`,
            description: `${student.program} • ${student.academicStatus} • ${normalizeSourceSheetLabel(student.sourceSheet || "Manual Entry")}`,
            time: student.updatedAt
          })))
  };
}

function filterAndPaginateStudents(students, params) {
  const page = Number(params.page || 1);
  const limit = Number(params.limit || 10);
  const sortBy = params.sortBy || "updatedAt";
  const sortDir = params.sortDir === "asc" ? 1 : -1;
  const search = (params.search || "").toLowerCase();

  const filtered = students
    .filter((student) => {
      const matchSearch =
        !search ||
        [
          student.nim,
          student.fullName,
          student.program,
          student.email,
          student.sourceSheet,
          student.academicStatus,
          student.validationStatus
        ]
          .join(" ")
          .toLowerCase()
          .includes(search);
      const matchProgram = !params.program || student.program === params.program;
      const matchSourceSheet = !params.sourceSheet || student.sourceSheet === params.sourceSheet;
      const matchYear = !params.entryYear || String(student.entryYear) === String(params.entryYear);
      const matchStatus = !params.academicStatus || student.academicStatus === params.academicStatus;
      return matchSearch && matchProgram && matchSourceSheet && matchYear && matchStatus;
    })
    .sort((a, b) => {
      const left = a[sortBy] ?? "";
      const right = b[sortBy] ?? "";
      if (left < right) return -1 * sortDir;
      if (left > right) return 1 * sortDir;
      return 0;
    });

  return {
    data: filtered.slice((page - 1) * limit, page * limit),
    filterOptions: {
      programs: [...new Set(students.map((student) => student.program))].sort(),
      sourceSheets: sortSourceSheets([...new Set(students.map((student) => student.sourceSheet).filter(Boolean))]),
      entryYears: [...new Set(students.map((student) => student.entryYear).filter(Boolean))].sort((a, b) => Number(b) - Number(a))
    },
    pagination: {
      total: filtered.length,
      page,
      limit,
      totalPages: Math.max(1, Math.ceil(filtered.length / limit))
    }
  };
}

async function callGoogleSheets(action, payload = {}, method = "POST") {
  if (!GOOGLE_SHEETS_CONFIG.apiBaseUrl) {
    throw new Error("Google Sheets belum dikonfigurasi.");
  }

  if (method === "GET") {
    const params = new URLSearchParams({ action, ...payload });
    const response = await fetch(`${GOOGLE_SHEETS_CONFIG.apiBaseUrl}?${params.toString()}`);
    const data = await response.json();
    if (!data.ok) throw new Error(data.message || "Gagal membaca Google Sheets.");
    return data;
  }

  const response = await fetch(GOOGLE_SHEETS_CONFIG.apiBaseUrl, {
    method: "POST",
    headers: { "Content-Type": "text/plain;charset=utf-8" },
    body: JSON.stringify({ action, ...payload })
  });
  const data = await response.json();
  if (!data.ok) throw new Error(data.message || "Gagal menyimpan ke Google Sheets.");
  return data;
}

function invalidateGoogleSheetsBootstrapCache() {
  googleSheetsBootstrapCache.data = null;
  googleSheetsBootstrapCache.timestamp = 0;
  googleSheetsBootstrapCache.promise = null;
  dashboardSummaryCache.data = null;
  dashboardSummaryCache.timestamp = 0;
  dashboardSummaryCache.promise = null;
}

async function getGoogleSheetsBootstrap(force = false) {
  const isFresh =
    googleSheetsBootstrapCache.data &&
    Date.now() - googleSheetsBootstrapCache.timestamp < 15000;
  if (!force && isFresh) {
    return googleSheetsBootstrapCache.data;
  }
  if (!force && googleSheetsBootstrapCache.promise) {
    return googleSheetsBootstrapCache.promise;
  }
  googleSheetsBootstrapCache.promise = callGoogleSheets("bootstrap", {}, "GET")
    .then((data) => {
      googleSheetsBootstrapCache.data = data;
      googleSheetsBootstrapCache.timestamp = Date.now();
      googleSheetsBootstrapCache.promise = null;
      return data;
    })
    .catch((error) => {
      googleSheetsBootstrapCache.promise = null;
      throw error;
    });
  return googleSheetsBootstrapCache.promise;
}

async function getGoogleSheetsDashboardSummary(force = false) {
  const isFresh =
    dashboardSummaryCache.data &&
    Date.now() - dashboardSummaryCache.timestamp < 20000;
  if (!force && isFresh) {
    return dashboardSummaryCache.data;
  }
  if (!force && dashboardSummaryCache.promise) {
    return dashboardSummaryCache.promise;
  }
  dashboardSummaryCache.promise = callGoogleSheets("dashboardsummary", {}, "GET")
    .then((data) => {
      dashboardSummaryCache.data = data;
      dashboardSummaryCache.timestamp = Date.now();
      dashboardSummaryCache.promise = null;
      return data;
    })
    .catch(async () => {
      const bootstrap = await getGoogleSheetsBootstrap(force);
      const students = normalizeStudentCollection(Array.isArray(bootstrap.data?.students) ? bootstrap.data.students : []);
      const logs = Array.isArray(bootstrap.data?.logs) ? bootstrap.data.logs : [];
      const fallback = { ok: true, data: buildDashboardPayload(students, logs) };
      dashboardSummaryCache.data = fallback;
      dashboardSummaryCache.timestamp = Date.now();
      dashboardSummaryCache.promise = null;
      return fallback;
    });
  return dashboardSummaryCache.promise;
}

async function getGoogleSheetStudents() {
  const data = await getGoogleSheetsBootstrap();
  return Array.isArray(data.data?.students) ? data.data.students : [];
}

async function getAllStudentsForCurrentMode(force = false) {
  if (!force && Array.isArray(state.allStudents) && state.allStudents.length) {
    return normalizeStudentCollection(state.allStudents.slice());
  }
  if (force) {
    const data = await getGoogleSheetsBootstrap(true);
    const students = normalizeStudentCollection(Array.isArray(data.data?.students) ? data.data.students : []);
    state.allStudents = students.slice();
    return students;
  }
  const students = normalizeStudentCollection(await getGoogleSheetStudents());
  state.allStudents = students.slice();
  return students;
}

async function googleSheetsApiFetch(endpoint, options = {}) {
  const method = (options.method || "GET").toUpperCase();
  const currentUser = getLocalSession();

  if (endpoint === "/auth/me") {
    if (!currentUser) throw new Error("Belum login.");
    return { user: currentUser };
  }

  if (endpoint === "/auth/login" && method === "POST") {
    const credentials = JSON.parse(options.body || "{}");
    const data = await callGoogleSheets("authlogin", {
      username: credentials.username,
      password: credentials.password
    });
    const safeUser = data.user;
    setLocalSession(safeUser);
    getGoogleSheetsDashboardSummary(true).catch(() => null);
    return { message: "Login berhasil.", user: safeUser };
  }

  if (endpoint === "/auth/register" && method === "POST") {
    const payload = JSON.parse(options.body || "{}");
    const data = await callGoogleSheets("authregister", payload);
    return data;
  }

  if (endpoint === "/auth/logout" && method === "POST") {
    clearLocalSession();
    return { message: "Logout berhasil." };
  }

  if (!currentUser) throw new Error("Sesi login tidak tersedia atau sudah berakhir.");

  if (endpoint === "/dashboard/summary") {
    const data = await getGoogleSheetsDashboardSummary();
    return data.data || buildDashboardPayload([], []);
  }

  if (endpoint.startsWith("/students/export/")) {
    const students = await getGoogleSheetStudents();
    const type = endpoint.includes("/excel") ? "excel" : "pdf";
    const params = Object.fromEntries(new URLSearchParams(endpoint.split("?")[1] || ""));
    const result = filterAndPaginateStudents(students, { ...params, page: 1, limit: students.length || 1 });
    if (type === "excel") {
      const csv = [
        ["NIM", "Nama Lengkap", "Program Studi", "Tahun Masuk", "Status Akademik", "Sheet Sumber"],
        ...result.data.map((student) => [
          student.nim,
          student.fullName,
          student.program,
          student.entryYear,
          student.academicStatus,
          normalizeSourceSheetLabel(student.sourceSheet || "Manual Entry")
        ])
      ]
        .map((row) => row.map((value) => `"${String(value).replace(/"/g, '""')}"`).join(","))
        .join("\n");
      return new Response(new Blob([csv], { type: "text/csv" }));
    }
    const printable = `
      <html><head><title>Laporan Mahasantri</title></head>
      <body style="font-family: Arial, sans-serif; padding: 24px;">
      <h2>Laporan Data Mahasantri Ma'had Aly Nurul Jadid</h2>
      <table border="1" cellspacing="0" cellpadding="8" style="border-collapse: collapse; width: 100%;">
      <tr><th>NIM</th><th>Nama</th><th>Prodi</th><th>Status</th><th>Sheet</th></tr>
      ${result.data
        .map(
          (student) =>
            `<tr><td>${student.nim}</td><td>${student.fullName}</td><td>${student.program}</td><td>${student.academicStatus}</td><td>${normalizeSourceSheetLabel(student.sourceSheet || "Manual Entry")}</td></tr>`
        )
        .join("")}
      </table></body></html>`;
    return new Response(new Blob([printable], { type: "text/html" }));
  }

  if (endpoint.startsWith("/students/import") && method === "POST") {
    const formData = options.body;
    const file = formData.get("file");
    if (!file) throw new Error("File Excel wajib diunggah.");
    let imported = [];
    if (/\.(xlsx|xls)$/i.test(file.name) && window.XLSX) {
      const buffer = await file.arrayBuffer();
      const workbook = XLSX.read(buffer, { type: "array" });
      imported = parseMahasantriWorkbook(workbook);
    } else {
      const text = await file.text();
      const lines = text.split(/\r?\n/).filter(Boolean);
      const headers = lines.shift().split(",").map((item) => item.trim());
      imported = lines
        .map((line) => line.split(","))
        .map((cols) => Object.fromEntries(headers.map((header, index) => [header, cols[index] || ""])))
        .filter((row) => row.NIM || row.Nama)
        .map((row) => ({
          id: `mhs-${Date.now()}-${Math.round(Math.random() * 1e4)}`,
          nim: String(row.NIM || "").trim(),
          fullName: String(row.Nama || "").trim(),
          birthPlace: String(row.TTL || "").split(",")[0]?.trim() || "-",
          birthDate: new Date().toISOString().slice(0, 10),
          gender: "Laki-laki",
          address: String(row.Alamat || "").trim(),
          phone: "-",
          email: `${String(row.NIM || Date.now()).toLowerCase()}@manj.local`,
          program: String(row.Prodi || "").trim(),
          entryYear: Number(row["Tahun Masuk"] || new Date().getFullYear()),
          academicStatus: "Aktif",
          photoUrl: "",
          validationStatus: "Belum Validasi",
          locked: false,
          createdAt: new Date().toISOString(),
          updatedAt: new Date().toISOString(),
          validatedAt: null,
          validatedBy: null
        }))
        .filter((student) => student.nim && student.fullName);
    }
    const existing = await getGoogleSheetStudents();
    imported = imported.filter((student) => !existing.some((item) => item.nim === student.nim));
    if (imported.length) {
      await callGoogleSheets("bulkupsert", {
        type: "students",
        records: imported,
        actor: buildActorPayload("import")
      });
      invalidateGoogleSheetsBootstrapCache();
    }
    return { message: `${imported.length} data berhasil diimport.`, imported };
  }

  if (endpoint.startsWith("/students?")) {
    const students = await getGoogleSheetStudents();
    return filterAndPaginateStudents(students, Object.fromEntries(new URLSearchParams(endpoint.split("?")[1] || "")));
  }

  if (endpoint === "/students" && method === "POST") {
    const formData = options.body;
    const now = new Date().toISOString();
    const photo = await fileToDataUrl(formData.get("photo"));
    const basePayload = collectStudentFormPayload(formData);
    const student = {
      id: `mhs-${Date.now()}-${Math.round(Math.random() * 1e4)}`,
      ...basePayload,
      photoUrl: photo,
      validationStatus: "Belum Validasi",
      locked: false,
      sourceSheet: basePayload.sourceSheet || "Manual Entry",
      sourceRowNumber: "",
      rawFields: buildManualRawFields(basePayload),
      createdAt: now,
      updatedAt: now,
      validatedAt: null,
      validatedBy: null
    };
    await callGoogleSheets("upsert", {
      type: "students",
      record: student,
      actor: buildActorPayload("create")
    });
    invalidateGoogleSheetsBootstrapCache();
    return { message: "Data mahasantri berhasil ditambahkan.", data: student };
  }

  const validateMatch = endpoint.match(/^\/students\/([^/]+)\/validate$/);
  if (validateMatch && method === "POST") {
    const students = await getGoogleSheetStudents();
    const student = students.find((item) => item.id === validateMatch[1]);
    if (!student) throw new Error("Data mahasantri tidak ditemukan.");
    const updated = {
      ...student,
      validationStatus: "Tervalidasi",
      locked: true,
      updatedAt: new Date().toISOString(),
      validatedAt: new Date().toISOString(),
      validatedBy: currentUser.fullName
    };
    await callGoogleSheets("upsert", {
      type: "students",
      record: updated,
      actor: buildActorPayload("validate")
    });
    invalidateGoogleSheetsBootstrapCache();
    return { message: "Sheet berhasil divalidasi dan dikunci.", data: updated };
  }

  if (endpoint === "/students/validate-bulk" && method === "POST") {
    const payload = JSON.parse(options.body || "{}");
    const mode = payload.mode;
    const value = String(payload.value || "").trim();
    if (!["sourceSheet", "entryYear", "filtered"].includes(mode)) {
      throw new Error("Parameter validasi massal tidak lengkap.");
    }
    const students = await getGoogleSheetStudents();
    const filtered =
      mode === "filtered"
        ? filterAndPaginateStudents(students, {
            ...(payload.filters || {}),
            page: 1,
            limit: students.length || 1
          }).data
        : students.filter((student) =>
            mode === "sourceSheet"
              ? String(student.sourceSheet || "") === value
              : String(student.entryYear || "") === value
          );
    const matched = filtered
      .filter((student) => student.validationStatus !== "Tervalidasi")
      .map((student) => ({
        ...student,
        validationStatus: "Tervalidasi",
        locked: true,
        updatedAt: new Date().toISOString(),
        validatedAt: new Date().toISOString(),
        validatedBy: currentUser.fullName
      }));
    if (matched.length) {
      await callGoogleSheets("bulkupsert", {
        type: "students",
        records: matched,
        actor: buildActorPayload("validate")
      });
      invalidateGoogleSheetsBootstrapCache();
    }
    return {
      message: `${matched.length} data berhasil divalidasi massal.`,
      updated: matched.length
    };
  }

  const studentMatch = endpoint.match(/^\/students\/([^/?]+)$/);
  if (studentMatch && method === "PUT") {
    const students = await getGoogleSheetStudents();
    const student = students.find((item) => item.id === studentMatch[1]);
    if (!student) throw new Error("Data mahasantri tidak ditemukan.");
    if (student.locked && currentUser.role !== "atasan") {
      throw new Error("Data terkunci setelah validasi dan tidak bisa diedit staf.");
    }
    const formData = options.body;
    const photoFile = formData.get("photo");
    const photo = photoFile && photoFile.size ? await fileToDataUrl(photoFile) : student.photoUrl;
    const basePayload = collectStudentFormPayload(formData, {
      ...student,
      adminNotes: student.rawFields?.catatan_administrasi?.value || ""
    });
    const updated = {
      ...student,
      ...basePayload,
      photoUrl: photo,
      rawFields: {
        ...(student.rawFields || {}),
        ...buildManualRawFields(basePayload)
      },
      updatedAt: new Date().toISOString()
    };
    await callGoogleSheets("upsert", {
      type: "students",
      record: updated,
      actor: buildActorPayload("update")
    });
    invalidateGoogleSheetsBootstrapCache();
    return { message: "Data mahasantri berhasil diperbarui.", data: updated };
  }

  if (studentMatch && method === "DELETE") {
    const students = await getGoogleSheetStudents();
    const student = students.find((item) => item.id === studentMatch[1]);
    if (!student) throw new Error("Data mahasantri tidak ditemukan.");
    if (student.locked && currentUser.role !== "atasan") {
      throw new Error("Data tervalidasi dan terkunci tidak bisa dihapus staf.");
    }
    await callGoogleSheets("delete", {
      type: "students",
      id: studentMatch[1],
      sourceSheet: student.sourceSheet || "",
      studentName: student.fullName || "",
      actor: buildActorPayload("delete")
    });
    invalidateGoogleSheetsBootstrapCache();
    return { message: "Data mahasantri berhasil dihapus." };
  }

  throw new Error("Endpoint Google Sheets tidak tersedia.");
}

async function apiFetch(endpoint, options = {}) {
  return googleSheetsApiFetch(endpoint, options);
}

async function syncWithGoogleSheets(options = {}) {
  const {
    silent = false,
    reloadStudents = true,
    successMessage = "Data aplikasi berhasil divalidasi dan disinkronkan dengan Google Sheet."
  } = options;

  if (sheetSyncState.promise) {
    return sheetSyncState.promise;
  }

  const syncTask = (async () => {
    setValidationButtonState(true, "Menyinkronkan...");
    try {
      state.allStudents = [];
      invalidateGoogleSheetsBootstrapCache();
      await getAllStudentsForCurrentMode(true);
      await loadDashboard();

      if (reloadStudents && (state.studentsLoaded || state.currentView === "students")) {
        state.pagination.page = 1;
        state.visibleStudents = [];
        await loadStudents();
      }

      if (!silent) {
        showToast(successMessage);
      }
    } catch (error) {
      showToast(error.message || "Sinkronisasi dengan Google Sheet gagal.", "error");
      throw error;
    } finally {
      setValidationButtonState(false);
      sheetSyncState.promise = null;
    }
  })();

  sheetSyncState.promise = syncTask;
  return syncTask;
}

function showToast(message, type = "success") {
  const toast = document.querySelector("#toast");
  if (!toast) return;
  toast.textContent = message;
  toast.className = `toast ${type}`;
  toast.style.animation = "none";
  toast.classList.remove("hidden");
  void toast.offsetWidth;
  toast.style.animation = "";
  clearTimeout(showToast.timer);
  showToast.timer = setTimeout(() => toast.classList.add("hidden"), 3200);
}

function animateElements(selector, className = "reveal-card") {
  document.querySelectorAll(selector).forEach((element, index) => {
    element.style.setProperty("--reveal-index", index);
    element.classList.remove(className);
    void element.offsetWidth;
    element.classList.add(className);
  });
}

function animateView(viewSelector) {
  const section = document.querySelector(viewSelector);
  if (!section) return;
  section.classList.remove("view-transition");
  void section.offsetWidth;
  section.classList.add("view-transition");
}

function updateStickyLayoutOffset() {
  const header = document.querySelector("#app header");
  const shell = document.querySelector("#app .top-shell");
  const root = document.documentElement;
  if (!header || !root) return;
  const headerRect = header.getBoundingClientRect();
  const shellRect = shell ? shell.getBoundingClientRect() : headerRect;
  const visibleBottom = Math.max(headerRect.bottom, shellRect.bottom);
  const offset = Math.ceil(visibleBottom - headerRect.top + 14);
  root.style.setProperty("--app-header-offset", `${offset}px`);
}

function renderLogin() {
  document.body.classList.remove("students-view-active");
  app.innerHTML = document.querySelector("#login-template").innerHTML;
  const form = document.querySelector("#login-form");
  const registerForm = document.querySelector("#register-form");
  const messageEl = document.querySelector("#login-message");
  const submitButton = form.querySelector('button[type="submit"]');
  const registerButton = registerForm.querySelector('button[type="submit"]');
  const showLoginButton = document.querySelector("#show-login-button");
  const showRegisterButton = document.querySelector("#show-register-button");

  function switchAuthMode(mode) {
    const isLogin = mode === "login";
    form.classList.toggle("hidden", !isLogin);
    registerForm.classList.toggle("hidden", isLogin);
    showLoginButton.classList.toggle("active", isLogin);
    showRegisterButton.classList.toggle("active", !isLogin);
    messageEl.classList.add("hidden");
  }

  showLoginButton?.addEventListener("click", () => switchAuthMode("login"));
  showRegisterButton?.addEventListener("click", () => switchAuthMode("register"));

  form.addEventListener("submit", async (event) => {
    event.preventDefault();
    const formData = new FormData(form);
    if (submitButton) {
      submitButton.disabled = true;
      submitButton.textContent = "Menghubungkan...";
    }
    messageEl.className = "mt-4 rounded-2xl bg-brand-sky px-4 py-3 text-sm text-brand-navy";
    messageEl.textContent = "Sedang menghubungkan ke sistem data...";
    messageEl.classList.remove("hidden");
    try {
      const data = await apiFetch("/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(Object.fromEntries(formData.entries()))
      });
      state.user = data.user;
      renderDashboardShell();
      showToast("Login berhasil.");
      requestAnimationFrame(() => {
        syncWithGoogleSheets({
          silent: true,
          reloadStudents: false
        })
          .then(() => {
            showToast("Dashboard siap digunakan dan otomatis tervalidasi dengan Google Sheet.");
          })
          .catch((error) => {
            showToast(error.message || "Gagal memuat dashboard.", "error");
          });
      });
    } catch (error) {
      messageEl.className = "mt-4 rounded-2xl bg-rose-50 px-4 py-3 text-sm text-rose-700";
      messageEl.textContent = error.message;
      messageEl.classList.remove("hidden");
    } finally {
      if (submitButton) {
        submitButton.disabled = false;
        submitButton.textContent = "Masuk ke Dashboard";
      }
    }
  });

  registerForm.addEventListener("submit", async (event) => {
    event.preventDefault();
    const formData = new FormData(registerForm);
    const payload = Object.fromEntries(formData.entries());
    if (payload.password !== payload.confirmPassword) {
      messageEl.className = "mt-4 rounded-2xl bg-rose-50 px-4 py-3 text-sm text-rose-700";
      messageEl.textContent = "Konfirmasi password tidak sama.";
      messageEl.classList.remove("hidden");
      return;
    }
    if (registerButton) {
      registerButton.disabled = true;
      registerButton.textContent = "Mendaftarkan...";
    }
    messageEl.className = "mt-4 rounded-2xl bg-brand-sky px-4 py-3 text-sm text-brand-navy";
    messageEl.textContent = "Sedang membuat akun...";
    messageEl.classList.remove("hidden");
    try {
      const data = await apiFetch("/auth/register", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload)
      });
      messageEl.className = "mt-4 rounded-2xl bg-brand-mint px-4 py-3 text-sm text-brand-green";
      messageEl.textContent = data.message || "Akun berhasil dibuat. Silakan login.";
      messageEl.classList.remove("hidden");
      registerForm.reset();
      form.elements.username.value = payload.username || "";
      switchAuthMode("login");
    } catch (error) {
      messageEl.className = "mt-4 rounded-2xl bg-rose-50 px-4 py-3 text-sm text-rose-700";
      messageEl.textContent = error.message;
      messageEl.classList.remove("hidden");
    } finally {
      if (registerButton) {
        registerButton.disabled = false;
        registerButton.textContent = "Daftar Sekarang";
      }
    }
  });
}

function renderDashboardShell() {
  document.body.classList.remove("students-view-active");
  app.innerHTML = document.querySelector("#dashboard-template").innerHTML;
  updateStickyLayoutOffset();
  document.querySelector("#user-name").textContent = state.user.fullName;
  document.querySelector("#user-role").textContent =
    state.user.role === "atasan" ? "Koordinator Administrasi" : "Staf Administrasi";

  document.querySelectorAll("[data-view]").forEach((button) => {
    button.addEventListener("click", () => switchView(button.dataset.view));
  });

  document.querySelector("#logout-button").addEventListener("click", handleLogout);
  document.querySelector("#add-button").addEventListener("click", () => openStudentModal());
  document.querySelector("#close-modal").addEventListener("click", closeStudentModal);
  document.querySelector("#cancel-modal").addEventListener("click", closeStudentModal);
  document.querySelector("#student-form").addEventListener("submit", handleStudentSubmit);
  document.querySelector("#import-button").addEventListener("click", openImportModal);
  document.querySelector("#close-import-modal").addEventListener("click", closeImportModal);
  document.querySelector("#cancel-import").addEventListener("click", closeImportModal);
  document.querySelector("#close-detail-modal")?.addEventListener("click", closeStudentDetail);
  document.querySelector("#import-form").addEventListener("submit", handleImportSubmit);
  document.querySelector("#search-input").addEventListener("input", debounce(handleFilterChange, 180));
  document.querySelector("#source-filter")?.addEventListener("change", handleFilterChange);
  document.querySelector("#year-filter")?.addEventListener("change", handleFilterChange);
  document.querySelector("#status-filter").addEventListener("change", handleFilterChange);
  document.querySelector("#actions-menu-button")?.addEventListener("click", toggleActionsMenu);
  document.querySelector("#actions-menu-panel")?.addEventListener("click", handleActionsMenuClick);
  document.querySelector("#clear-filters-button")?.addEventListener("click", resetStudentFilters);
  document.querySelector("#validate-general-button")?.addEventListener("click", handleSheetSync);
  document.querySelector("#export-excel-button")?.addEventListener("click", () => handleExport("excel"));
  document.addEventListener("click", handleDocumentActionsMenuClick);
  syncValidationButtonVisibility();

  document.querySelectorAll(".sortable").forEach((header) => {
    header.addEventListener("click", () => {
      const field = header.dataset.sort;
      state.filters.sortDir =
        state.filters.sortBy === field && state.filters.sortDir === "asc" ? "desc" : "asc";
      state.filters.sortBy = field;
      state.pagination.page = 1;
      loadStudents();
    });
  });

  if (state.user.role !== "staf") {
    document.querySelector("#add-button").textContent = "Tambah / Koreksi Data";
  }

  window.removeEventListener("resize", updateStickyLayoutOffset);
  window.addEventListener("resize", updateStickyLayoutOffset);
}

function toggleActionsMenu(event) {
  event?.stopPropagation();
  const panel = document.querySelector("#actions-menu-panel");
  if (!panel) return;
  panel.classList.toggle("hidden");
}

function closeActionsMenu() {
  document.querySelector("#actions-menu-panel")?.classList.add("hidden");
}

function handleActionsMenuClick(event) {
  event.stopPropagation();
  const trigger = event.target.closest("[data-menu-action]");
  if (!trigger) return;
  closeActionsMenu();
}

function handleDocumentActionsMenuClick(event) {
  const menu = document.querySelector("#actions-menu");
  if (!menu) return;
  if (!menu.contains(event.target)) {
    closeActionsMenu();
  }
}

function setValidationButtonState(isLoading, label = "Validasi Sheets") {
  const button = document.querySelector("#validate-general-button");
  if (!button) return;

  button.disabled = isLoading;
  button.classList.toggle("opacity-60", isLoading);
  button.classList.toggle("cursor-not-allowed", isLoading);
  button.innerHTML = `
    <svg class="sync-btn-icon ${isLoading ? "spin" : ""}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
      <path d="M21 12a9 9 0 1 1-2.64-6.36"></path>
      <path d="M21 3v6h-6"></path>
    </svg>
    <span class="desktop-only">${label}</span>
  `;
}

function syncValidationButtonVisibility() {
  const button = document.querySelector("#validate-general-button");
  if (!button) return;
  button.classList.toggle("hidden", state.currentView !== "students");
}

function setStudentsLoadingState(isLoading, message = "Memuat data mahasantri...") {
  const loader = document.querySelector("#table-loader");
  const meta = document.querySelector("#table-meta");
  const clearButton = document.querySelector("#clear-filters-button");
  const filterInputs = [
    "#search-input",
    "#source-filter",
    "#year-filter",
    "#status-filter",
  ];

  if (loader) {
    loader.textContent = isLoading ? message : loader.textContent;
    loader.classList.remove("hidden");
  }

  if (meta && isLoading && !state.visibleStudents.length) {
    meta.textContent = "Menyiapkan data mahasantri...";
  }

  filterInputs.forEach((selector) => {
    const element = document.querySelector(selector);
    if (!element) return;
    element.disabled = isLoading;
  });

  if (clearButton) {
    clearButton.disabled = isLoading;
  }
}

function switchView(viewName) {
  state.currentView = viewName;
  document.body.classList.toggle("students-view-active", viewName === "students");
  updateStickyLayoutOffset();
  document.querySelectorAll("[data-view]").forEach((button) => {
    button.classList.toggle("active", button.dataset.view === viewName);
  });
  document.querySelector("#dashboard-view").classList.toggle("hidden", viewName !== "dashboard");
  document.querySelector("#students-view").classList.toggle("hidden", viewName !== "students");
  syncValidationButtonVisibility();
  animateView(viewName === "dashboard" ? "#dashboard-view" : "#students-view");
  if (viewName === "students" && !state.studentsLoaded && !state.studentsLoading) {
    state.studentsLoading = true;
    showToast("Memuat data mahasantri...");
    loadStudents()
      .then(() => {
        state.studentsLoaded = true;
      })
      .catch((error) => {
        showToast(error.message || "Gagal memuat data mahasantri.", "error");
      })
      .finally(() => {
        state.studentsLoading = false;
      });
  }
}

async function handleLogout() {
  await apiFetch("/auth/logout", { method: "POST" });
  state.user = null;
  document.body.classList.remove("students-view-active");
  renderLogin();
}

async function loadDashboard() {
  const data = await apiFetch("/dashboard/summary");
  renderStatCards(data.stats);
  renderPendingList(data.pendingValidation);
  renderPendingSheetSummary(data.pendingBySourceSheet || []);
  renderActivities(data.activities);
  requestAnimationFrame(() => renderCharts(data.yearlyChart, data.programChart));
}

function renderStatCards(stats) {
  const cards = [
    { title: "Total Mahasantri", value: stats.total, tone: "linear-gradient(135deg, #0d5cab, #2563eb)", icon: "🎓", note: "Data induk terpusat" },
    { title: "Mahasantri Aktif", value: stats.aktif, tone: "linear-gradient(135deg, #12805c, #10b981)", icon: "🟢", note: "Status akademik aktif" },
    { title: "Mahasantri Lulus", value: stats.lulus, tone: "linear-gradient(135deg, #0284c7, #38bdf8)", icon: "📘", note: "Riwayat kelulusan" },
    { title: "Mahasantri Cuti", value: stats.cuti, tone: "linear-gradient(135deg, #f59e0b, #f97316)", icon: "⏸️", note: "Dalam masa cuti" }
  ];

  document.querySelector("#stat-cards").innerHTML = cards
    .map(
      (card) => `
        <article class="reveal-card stat-card">
          <div class="stat-card-top">
            <div>
              <p class="stat-card-title">${card.title}</p>
              <p class="stat-card-value">${card.value}</p>
            </div>
            <div class="stat-card-badge" style="background:${card.tone}">${card.icon}</div>
          </div>
          <div class="stat-card-meta">${card.note}</div>
        </article>`
    )
    .join("");
  animateElements("#stat-cards .reveal-card", "reveal-card");
}

function renderPendingList(items) {
  const total = items.reduce((sum, item) => sum + Number(item.count || 0), 0);
  document.querySelector("#pending-count").textContent = `${total} data`;
  document.querySelector("#pending-list").innerHTML = items.length
    ? items
        .slice(0, 5)
        .map(
          (item) => `
            <div class="rounded-2xl border border-rose-100 bg-rose-50 px-4 py-3">
              <div class="flex items-center justify-between gap-3">
                <div>
                  <p class="font-semibold text-slate-800">${item.name}</p>
                  <p class="text-sm text-slate-500">${item.count} data mahasantri</p>
                </div>
                <span class="status-pill validated">${item.count} data</span>
              </div>
            </div>`
        )
        .join("")
    : `<div class="rounded-2xl bg-brand-mint px-4 py-4 text-sm text-brand-green">Belum ada data mahasantri yang ditampilkan.</div>`;
}

function renderPendingSheetSummary(items) {
  const container = document.querySelector("#pending-sheet-summary");
  if (!container) return;
  container.innerHTML = items.length
    ? items
        .map(
          (item) => `
            <div class="reveal-card rounded-2xl border border-slate-100 bg-white px-4 py-3">
              <div class="flex items-center justify-between gap-3">
                <p class="text-sm font-semibold text-slate-700">${item.name}</p>
                <span class="status-pill pending">${item.count} belum validasi</span>
              </div>
            </div>`
        )
        .join("")
    : `<div class="rounded-2xl bg-slate-50 px-4 py-4 text-sm text-slate-500">Tidak ada data tertunda per sheet.</div>`;
  animateElements("#pending-sheet-summary .reveal-card", "reveal-card");
}

function renderActivities(items) {
  document.querySelector("#activity-list").innerHTML = items.length
    ? items
        .map(
          (item) => `
            <div class="reveal-card rounded-2xl border border-slate-100 bg-slate-50 px-4 py-3">
              <p class="font-semibold text-slate-800">${item.title}</p>
              <p class="mt-1 text-sm text-slate-500">${item.description}</p>
              <p class="mt-2 text-xs font-semibold uppercase tracking-[0.16em] text-slate-400">${formatDateTime(item.time)}</p>
            </div>`
        )
        .join("")
    : `<div class="rounded-2xl bg-slate-50 px-4 py-4 text-sm text-slate-500">Belum ada aktivitas.</div>`;
  animateElements("#activity-list .reveal-card", "reveal-card");
}

function renderCharts(yearlyData, programData) {
  if (state.charts.year) state.charts.year.destroy();
  if (state.charts.program) state.charts.program.destroy();

  const yearCtx = document.querySelector("#year-chart");
  const programCtx = document.querySelector("#program-chart");

  state.charts.year = new Chart(yearCtx, {
    type: "bar",
    data: {
      labels: yearlyData.map((item) => item.year),
      datasets: [
        {
          label: "Mahasantri",
          data: yearlyData.map((item) => item.value),
          backgroundColor: ["#34d399", "#10b981", "#22c55e", "#059669", "#047857"],
          borderRadius: 16,
          borderSkipped: false,
          hoverBackgroundColor: ["#6ee7b7", "#34d399", "#4ade80", "#10b981", "#059669"],
          maxBarThickness: 46
        }
      ]
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      animation: {
        duration: 700,
        easing: "easeOutQuart"
      },
      plugins: {
        legend: { display: false },
        tooltip: {
          backgroundColor: "rgba(15, 23, 42, 0.9)",
          titleColor: "#f8fafc",
          bodyColor: "#dcfce7",
          displayColors: false,
          padding: 12
        }
      },
      scales: {
        x: {
          grid: { display: false, drawBorder: false },
          ticks: { color: "#4b5563", font: { weight: "600" } }
        },
        y: {
          beginAtZero: true,
          ticks: { precision: 0, color: "#6b7280" },
          grid: { color: "rgba(16, 185, 129, 0.12)", drawBorder: false }
        }
      }
    }
  });

  state.charts.program = new Chart(programCtx, {
    type: "doughnut",
    data: {
      labels: programData.map((item) => item.program),
      datasets: [
        {
          data: programData.map((item) => item.value),
          backgroundColor: ["#10b981", "#34d399", "#6ee7b7", "#059669", "#047857", "#a7f3d0"],
          borderColor: "#ffffff",
          borderWidth: 4,
          hoverOffset: 12,
          spacing: 3
        }
      ]
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      cutout: "68%",
      animation: {
        duration: 780,
        easing: "easeOutQuart"
      },
      plugins: {
        legend: {
          position: "bottom",
          labels: {
            usePointStyle: true,
            pointStyle: "circle",
            padding: 16,
            color: "#374151",
            font: {
              size: 12,
              weight: "600"
            }
          }
        },
        tooltip: {
          backgroundColor: "rgba(15, 23, 42, 0.9)",
          titleColor: "#f8fafc",
          bodyColor: "#dcfce7",
          padding: 12
        }
      }
    }
  });
}

async function loadStudents() {
  const requestId = ++state.studentRequestId;
  state.studentsLoading = true;
  setStudentsLoadingState(true, state.isLoadingMore ? "Memuat data berikutnya..." : "Memuat data mahasantri...");

  try {
    const cachedStudents = await getAllStudentsForCurrentMode();
    const data = cachedStudents
      ? filterAndPaginateStudents(cachedStudents, {
          page: 1,
          limit: cachedStudents.length || 1,
          ...Object.fromEntries(Object.entries(state.filters).filter(([, value]) => value))
        })
      : await apiFetch(`/students?${new URLSearchParams({
          page: 1,
          limit: 1000,
          ...Object.fromEntries(Object.entries(state.filters).filter(([, value]) => value))
        }).toString()}`);

    if (requestId !== state.studentRequestId) return;

    state.allStudents = cachedStudents || state.allStudents;
    state.students = data.data;
    state.visibleStudents = data.data.slice();
    state.pagination = data.pagination;
    state.sourceSheetOptions = data.filterOptions?.sourceSheets || [];
    state.yearOptions = data.filterOptions?.entryYears || [];
    state.studentsLoaded = true;
    renderStudentsTable();
    updateSourceFilterOptions();
    updateYearFilterOptions();
    renderActiveFilterSummary();
    updateStudentTableMeta();
  } finally {
    if (requestId === state.studentRequestId) {
      state.studentsLoading = false;
      setStudentsLoadingState(false);
      updateStudentTableMeta();
    }
  }
}

function renderStudentsTable() {
  const body = document.querySelector("#student-table-body");
  body.innerHTML = state.visibleStudents.length
    ? state.visibleStudents
        .map(
          (student, index) => `
            <tr class="reveal-row hover:bg-slate-50" style="--reveal-index:${index}">
              <td class="table-td student-name-cell">
                <div class="student-name-block">
                  <img src="${student.photoUrl || "https://placehold.co/80x80/e2e8f0/334155?text=Foto"}" alt="${student.fullName}" class="student-photo" />
                  <div class="student-meta">
                    <p class="name text-slate-900">${student.fullName}</p>
                    <p class="subline mt-1 text-[0.8rem] text-slate-500">${student.phone || "-"}</p>
                    <p class="student-tag">${normalizeSourceSheetLabel(student.sourceSheet || "Manual Entry")}</p>
                  </div>
                </div>
              </td>
              <td class="table-td text-[0.84rem] font-semibold text-slate-700">${student.nim}</td>
              <td class="table-td">
                <div class="truncate font-semibold text-slate-700">${student.program}</div>
                <div class="mt-1 text-[0.73rem] text-slate-500">Baris sumber: ${student.sourceRowNumber || "-"}</div>
              </td>
              <td class="table-td text-[0.84rem] text-slate-700">${student.entryYear}</td>
              <td class="table-td text-[0.84rem] text-slate-700">${student.academicStatus}</td>
              <td class="table-td">
                <div class="table-actions">
                  <button class="secondary-btn !px-4 !py-2 action-detail" data-id="${student.id}">Detail</button>
                  <button class="secondary-btn !px-4 !py-2 action-edit ${student.locked && state.user?.role === "staf" ? "opacity-50 cursor-not-allowed" : ""}" data-id="${student.id}" ${student.locked && state.user?.role === "staf" ? "disabled" : ""}>Edit</button>
                  <button class="secondary-btn !px-4 !py-2 action-delete ${student.locked && state.user?.role === "staf" ? "opacity-50 cursor-not-allowed" : ""}" data-id="${student.id}" ${student.locked && state.user?.role === "staf" ? "disabled" : ""}>Hapus</button>
                </div>
              </td>
            </tr>`
        )
        .join("")
    : `<tr><td colspan="6" class="px-5 py-10 text-center text-sm text-slate-500">Belum ada data mahasantri yang sesuai filter.</td></tr>`;
  animateElements("#student-table-body .reveal-row", "reveal-row");

  body.querySelectorAll(".action-edit").forEach((button) => {
    button.addEventListener("click", () => {
      const student = state.visibleStudents.find((item) => item.id === button.dataset.id);
      if (student) openStudentModal(student);
    });
  });
  body.querySelectorAll(".action-detail").forEach((button) => {
    button.addEventListener("click", () => {
      const student = state.visibleStudents.find((item) => item.id === button.dataset.id);
      if (student) openStudentDetail(student);
    });
  });
  body.querySelectorAll(".action-delete").forEach((button) => {
    button.addEventListener("click", () => handleDeleteStudent(button.dataset.id));
  });
}

function renderActiveFilterSummary() {
  const summary = document.querySelector("#active-filter-summary");
  if (!summary) return;

  const entries = [
    ["Pencarian", state.filters.search],
    ["Sheet", state.filters.sourceSheet],
    ["Angkatan", state.filters.entryYear],
    ["Status", state.filters.academicStatus],
  ].filter(([, value]) => value);

  summary.innerHTML = entries.length
    ? entries
        .map(
          ([label, value]) =>
            `<span class="inline-flex items-center gap-2 rounded-full bg-slate-100 px-3 py-1.5 text-xs font-semibold text-slate-600">${label}: <span class="text-slate-800">${value}</span></span>`
        )
        .join("")
    : `<span class="text-xs font-medium text-slate-400">Belum ada filter aktif.</span>`;
}

function updateSourceFilterOptions() {
  const select = document.querySelector("#source-filter");
  if (!select) return;
  const sourceSheets = sortSourceSheets(state.sourceSheetOptions || []);
  select.innerHTML = `<option value="">Semua Sheet Sumber</option>${sourceSheets
    .map((sheet) => `<option value="${sheet}">${sheet}</option>`)
    .join("")}`;
  select.value = state.filters.sourceSheet;
}

function updateYearFilterOptions() {
  const select = document.querySelector("#year-filter");
  if (!select) return;
  const years = state.yearOptions || [];
  select.innerHTML = `<option value="">Semua Angkatan</option>${years
    .map((year) => `<option value="${year}">${year}</option>`)
    .join("")}`;
  select.value = state.filters.entryYear;
}

function updateStudentTableMeta() {
  const meta = document.querySelector("#table-meta");
  const loader = document.querySelector("#table-loader");
  if (meta) {
    meta.textContent = state.studentsLoading && !state.visibleStudents.length
      ? "Menyiapkan data mahasantri..."
      : `Menampilkan ${state.visibleStudents.length} dari ${state.pagination.total} data`;
  }
  if (loader) {
    if (state.studentsLoading && !state.isLoadingMore) {
      loader.textContent = "Menerapkan filter dan menyusun data...";
      loader.classList.remove("hidden");
    } else {
      loader.textContent = state.visibleStudents.length ? "Semua data sudah ditampilkan" : "";
      loader.classList.toggle("hidden", !state.visibleStudents.length);
    }
  }
}

function normalizeDateInputValue(value) {
  if (!value) return "";
  const normalized = String(value).trim();
  if (/^\d{4}-\d{2}-\d{2}$/.test(normalized)) return normalized;
  const isoMatch = normalized.match(/^(\d{4}-\d{2}-\d{2})/);
  if (isoMatch) return isoMatch[1];
  const parsed = new Date(normalized);
  if (Number.isNaN(parsed.getTime())) return "";
  return parsed.toISOString().slice(0, 10);
}

function ensureSelectHasOption(select, value) {
  if (!select || !value) return;
  const normalizedValue = String(value);
  const exists = Array.from(select.options).some((option) => option.value === normalizedValue);
  if (!exists) {
    const option = document.createElement("option");
    option.value = normalizedValue;
    option.textContent = normalizedValue;
    select.appendChild(option);
  }
}

function openStudentModal(student = null) {
  const modal = document.querySelector("#student-modal");
  const form = document.querySelector("#student-form");
  document.querySelector("#modal-title").textContent = student ? "Edit Data" : "Tambah Data";
  form.reset();

  if (form.elements.program) {
    form.elements.program.value = FIXED_PROGRAM_NAME;
  }
  if (form.elements.countryOrigin) {
    form.elements.countryOrigin.value = "Indonesia";
  }
  if (form.elements.sourceSheet) {
    form.elements.sourceSheet.value = "Manual Entry";
  }
  if (form.elements.adminNotes) {
    form.elements.adminNotes.value = "";
  }
  if (!student) {
    if (form.elements.entryYear) {
      form.elements.entryYear.value = new Date().getFullYear();
    }
    if (form.elements.academicStatus) {
      form.elements.academicStatus.value = "Aktif";
    }
  }

  if (student) {
    Object.entries(student).forEach(([key, value]) => {
      if (form.elements[key] && key !== "photo") {
        if (["birthDate", "firstEntryDate", "activeStatusDate"].includes(key)) {
          form.elements[key].value = normalizeDateInputValue(value);
        } else {
          form.elements[key].value = value ?? "";
        }
      }
    });
    if (form.elements.program && !form.elements.program.value) {
      form.elements.program.value = FIXED_PROGRAM_NAME;
    }
    if (form.elements.sourceSheet) {
      const sourceValue = normalizeSourceSheetLabel(student.sourceSheet || "Manual Entry");
      ensureSelectHasOption(form.elements.sourceSheet, sourceValue);
      form.elements.sourceSheet.value = sourceValue;
    }
    if (form.elements.adminNotes) {
      form.elements.adminNotes.value = student.rawFields?.catatan_administrasi?.value || "";
    }
    if (form.elements.birthDate && !form.elements.birthDate.value) {
      form.elements.birthDate.value = normalizeDateInputValue(student.rawFields?.tanggal_lahir?.value || student.birthDate || "");
    }
    if (form.elements.firstEntryDate && !form.elements.firstEntryDate.value) {
      form.elements.firstEntryDate.value = normalizeDateInputValue(student.rawFields?.tanggal_pertama_masuk_mahad_aly?.value || student.firstEntryDate || "");
    }
    if (form.elements.activeStatusDate && !form.elements.activeStatusDate.value) {
      form.elements.activeStatusDate.value = normalizeDateInputValue(student.rawFields?.tanggal_mulai_aktif_cuti?.value || student.activeStatusDate || "");
    }
  }

  modal.classList.remove("hidden");
}

function closeStudentModal() {
  document.querySelector("#student-modal").classList.add("hidden");
}

function openImportModal() {
  document.querySelector("#import-modal").classList.remove("hidden");
}

function closeImportModal() {
  document.querySelector("#import-modal").classList.add("hidden");
}

function openStudentDetail(student) {
  state.selectedStudent = student;
  const modal = document.querySelector("#student-detail-modal");
  const summary = document.querySelector("#student-detail-summary");
  const rawFields = Object.values(student.rawFields || {}).map((field) => ({
    ...field,
    label: prettifyWorkbookLabel(field.label || "")
  }));
  summary.innerHTML = `
    <div class="grid gap-3 md:grid-cols-2">
      <div class="rounded-2xl bg-slate-50 p-4">
        <p class="text-xs font-bold uppercase tracking-[0.18em] text-slate-400">Identitas</p>
        <p class="mt-3 text-lg font-bold text-slate-800">${student.fullName}</p>
        <p class="mt-1 text-sm text-slate-500">${student.nim} • ${student.program}</p>
        <p class="mt-1 text-sm text-slate-500">${student.birthPlace}, ${student.birthDate}</p>
      </div>
      <div class="rounded-2xl bg-slate-50 p-4">
        <p class="text-xs font-bold uppercase tracking-[0.18em] text-slate-400">Sumber Data</p>
        <p class="mt-3 text-base font-bold text-slate-800">${student.sourceSheet || "Manual Entry"}</p>
        <p class="mt-1 text-sm text-slate-500">Baris Excel: ${student.sourceRowNumber || "-"}</p>
        <p class="mt-1 text-sm text-slate-500">Status: ${student.academicStatus}</p>
      </div>
    </div>
    <div class="mt-5 grid gap-3 md:grid-cols-2 xl:grid-cols-3">
      ${rawFields
        .map(
          (field) => `
            <div class="rounded-2xl border border-slate-100 bg-white p-4">
              <p class="text-xs font-bold uppercase tracking-[0.14em] text-slate-400">${field.label}</p>
              <p class="mt-2 text-sm leading-6 text-slate-700">${field.value}</p>
            </div>`
        )
        .join("")}
    </div>
  `;
  modal.classList.remove("hidden");
}

function closeStudentDetail() {
  document.querySelector("#student-detail-modal")?.classList.add("hidden");
}

async function handleStudentSubmit(event) {
  event.preventDefault();
  const form = event.currentTarget;
  const formData = new FormData(form);
  const id = formData.get("id");

  try {
    await apiFetch(`/students${id ? `/${id}` : ""}`, {
      method: id ? "PUT" : "POST",
      body: formData
    });
    closeStudentModal();
    await syncWithGoogleSheets({ silent: true });
    showToast(id ? "Data berhasil diperbarui." : "Data berhasil ditambahkan.");
  } catch (error) {
    showToast(error.message, "error");
  }
}

async function handleDeleteStudent(id) {
  if (!window.confirm("Hapus data mahasantri ini?")) return;
  try {
    await apiFetch(`/students/${id}`, { method: "DELETE" });
    await syncWithGoogleSheets({ silent: true });
    showToast("Data berhasil dihapus.");
  } catch (error) {
    showToast(error.message, "error");
  }
}

async function handleBulkValidate(mode) {
  const value = mode === "sourceSheet"
    ? document.querySelector("#source-filter")?.value
    : document.querySelector("#year-filter")?.value;
  if (!value) {
    showToast(
      mode === "sourceSheet"
        ? "Pilih sheet sumber terlebih dahulu."
        : "Pilih angkatan terlebih dahulu.",
      "error"
    );
    return;
  }
  const label = mode === "sourceSheet" ? `sheet ${value}` : `angkatan ${value}`;
  if (!window.confirm(`Validasi dan kunci semua data pada ${label}?`)) return;
  setValidationButtonState(true, "Memvalidasi...");
  try {
    const data = await apiFetch("/students/validate-bulk", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ mode, value })
    });
    await syncWithGoogleSheets({ silent: true });
    showToast(data.message || "Validasi massal berhasil.");
  } catch (error) {
    showToast(error.message, "error");
  } finally {
    setValidationButtonState(false);
  }
}

async function handleSheetSync() {
  try {
    await syncWithGoogleSheets();
  } catch (error) {
    console.error(error);
  }
}

async function handleImportSubmit(event) {
  event.preventDefault();
  const form = event.currentTarget;
  try {
    const data = await apiFetch("/students/import", {
      method: "POST",
      body: new FormData(form)
    });
    closeImportModal();
    await syncWithGoogleSheets({ silent: true });
    showToast(data.message);
  } catch (error) {
    showToast(error.message, "error");
  }
}

async function handleExport(type) {
  try {
    if (type === "excel") {
      await exportWorkbookExcel();
      return;
    }
    const params = new URLSearchParams(
      Object.fromEntries(Object.entries(state.filters).filter(([, value]) => value))
    );
    const response = await apiFetch(`/students/export/${type}?${params.toString()}`);
    const blob = await response.blob();
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement("a");
    anchor.href = url;
    anchor.download = type === "excel" ? "laporan-mahasantri.csv" : "laporan-mahasantri.pdf";
    anchor.click();
    URL.revokeObjectURL(url);
  } catch (error) {
    showToast(error.message, "error");
  }
}

function handleFilterChange() {
  state.filters.search = document.querySelector("#search-input").value.trim();
  state.filters.sourceSheet = document.querySelector("#source-filter")?.value || "";
  state.filters.entryYear = document.querySelector("#year-filter")?.value || "";
  state.filters.academicStatus = document.querySelector("#status-filter").value;
  state.pagination.page = 1;
  state.visibleStudents = [];
  renderActiveFilterSummary();
  loadStudents();
}

function resetStudentFilters() {
  state.filters.search = "";
  state.filters.sourceSheet = "";
  state.filters.entryYear = "";
  state.filters.academicStatus = "";
  state.pagination.page = 1;
  state.visibleStudents = [];

  const search = document.querySelector("#search-input");
  const source = document.querySelector("#source-filter");
  const year = document.querySelector("#year-filter");
  const status = document.querySelector("#status-filter");

  if (search) search.value = "";
  if (source) source.value = "";
  if (year) year.value = "";
  if (status) status.value = "";
  renderActiveFilterSummary();
  loadStudents();
}

function debounce(fn, delay) {
  let timer;
  return (...args) => {
    clearTimeout(timer);
    timer = setTimeout(() => fn(...args), delay);
  };
}

function formatDateTime(value) {
  return new Intl.DateTimeFormat("id-ID", {
    dateStyle: "medium",
    timeStyle: "short"
  }).format(new Date(value));
}

function escapeHtml(value) {
  return String(value ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function normalizeLabel(value) {
  return normalizeString(value).toLowerCase();
}

function findRawFieldValue(student, patterns = [], fallback = "") {
  const entries = Object.values(student.rawFields || {});
  const normalizedPatterns = patterns.map((pattern) => normalizeLabel(pattern));
  for (const field of entries) {
    const target = `${normalizeLabel(field.label)} ${normalizeLabel(field.value)}`;
    if (normalizedPatterns.some((pattern) => target.includes(pattern))) {
      return field.value ?? fallback;
    }
  }
  return fallback;
}

function buildRawDate(student, prefix, fallback = "") {
  const day = findRawFieldValue(student, [`${prefix} tgl`]);
  const month = findRawFieldValue(student, [`${prefix} bln`]);
  const year = findRawFieldValue(student, [`${prefix} thn`]);
  if (day || month || year) {
    return [day, month, year].filter(Boolean).join("/");
  }
  return fallback;
}

function getRawFieldValueByLabels(student, labels = [], fallback = "") {
  const entries = Object.values(student.rawFields || {});
  const normalizedLabels = labels.map((label) => normalizeLabel(label));
  for (const field of entries) {
    const current = normalizeLabel(field.label);
    if (normalizedLabels.includes(current)) {
      return field.value ?? fallback;
    }
  }
  return getRawFieldValueByDescriptor(student, labels, fallback);
}

function getRawFieldValueByDescriptor(student, labels = [], fallback = "") {
  const entries = Object.values(student.rawFields || {});
  const normalizedLabels = labels.map((label) => normalizeLabel(label)).filter(Boolean);
  for (const field of entries) {
    const fieldLabel = normalizeLabel(field.label);
    if (!fieldLabel) continue;
    if (
      normalizedLabels.some(
        (label) =>
          fieldLabel.includes(label) ||
          label.includes(fieldLabel)
      )
    ) {
      return field.value ?? fallback;
    }
  }
  return fallback;
}

function parseDateParts(value) {
  const normalized = String(value || "").trim();
  if (!normalized) return ["", "", ""];
  if (/^\d{4}-\d{2}-\d{2}$/.test(normalized)) {
    const [year, month, day] = normalized.split("-");
    return [String(Number(day)), String(Number(month)), year];
  }
  const match = normalized.match(/^(\d{1,2})[\/.\-](\d{1,2})[\/.\-](\d{2,4})$/);
  if (match) return [match[1], match[2], match[3]];
  return ["", "", ""];
}

function getRawDateParts(student, prefix, fallback = "") {
  const day = getRawFieldValueByLabels(student, [`${prefix} tgl`]);
  const month = getRawFieldValueByLabels(student, [`${prefix} bln`]);
  const year = getRawFieldValueByLabels(student, [`${prefix} thn`]);
  if (day || month || year) return [day, month, year];
  const singleValue = getRawFieldValueByLabels(student, [prefix], fallback);
  return parseDateParts(singleValue || fallback);
}

function buildColumn(label, getter, width = 14) {
  return { label, getter, width };
}

function getRowNumber(student, index) {
  return getRawFieldValueByLabels(student, ["no"], student.sourceRowNumber || index + 1);
}

const WORKBOOK_TEMPLATE_DATA = window.WORKBOOK_TEMPLATE_DATA || {};
const WORKBOOK_TEMPLATE_BASE64 = window.WORKBOOK_TEMPLATE_BASE64 || "";
const EXPORT_WORKBOOK_SHEET_ORDER = [
  "Program Tamhidiyah",
  "2017-2020",
  "2021-2022",
  "2022-2023",
  "2023-2024",
  "2024-2025",
  "Penerima Besiswa",
  "Data Mahasantri status Siswa"
];
const EXCEL_HEADER_FILL = "FFFFFF00";
const EXCEL_HEADER_FONT = "FFFFFFFF";
const EXCEL_BORDER_COLOR = "FF000000";

function getExportSheetName(student) {
  return normalizeSourceSheetLabel(student.sourceSheet || "Manual Entry");
}

function isScholarshipRecipient(student) {
  const scholarship = [
    getRawFieldValueByLabels(student, ["Status Penerima Beasiswa"], student.scholarshipStatus || ""),
    getRawFieldValueByLabels(student, ["Status Penerima Beasiswa Mahasantri Miskin"], student.scholarshipPoor || ""),
    getRawFieldValueByLabels(student, ["Status Penerima Beasiswa Bidik Misi"], student.scholarshipBidikMisi || ""),
    getRawFieldValueByLabels(student, ["Status Penerima Beasiswa Lain"], "")
  ]
    .map((value) => String(value || "").trim().toLowerCase())
    .filter(Boolean);
  return scholarship.some((value) => !["0", "-", "tidak", "tidak ada", "false"].includes(value));
}

function getWorkbookTemplate(sheetName) {
  return WORKBOOK_TEMPLATE_DATA[sheetName] || null;
}

function getWorkbookExportGroups(students) {
  const normalizedStudents = students.map((student) => normalizeStudentForApp(student));
  return EXPORT_WORKBOOK_SHEET_ORDER.map((sheetName) => ({
    sheetName,
    template: getWorkbookTemplate(sheetName),
    rows: normalizedStudents.filter((student) => getExportSheetName(student) === sheetName)
  })).filter((group) => group.template);
}

function expandWorkbookHeaderRows(template) {
  const rows = (template.rows || []).map((row) => row.slice());
  (template.merges || []).forEach((merge) => {
    const label = rows[merge.s.r]?.[merge.s.c] ?? "";
    for (let r = merge.s.r; r <= merge.e.r; r += 1) {
      for (let c = merge.s.c; c <= merge.e.c; c += 1) {
        if (!rows[r]) rows[r] = [];
        rows[r][c] = rows[r][c] || label;
      }
    }
  });
  return rows;
}

function getColumnDescriptor(template, colIndex) {
  const expanded = template._expandedRows || (template._expandedRows = expandWorkbookHeaderRows(template));
  const labels = expanded
    .map((row) => String(row?.[colIndex] || "").trim())
    .filter(Boolean)
    .filter((label, index, array) => array.indexOf(label) === index);
  return labels;
}

function getColumnHeaderCell(template, rowIndex, colIndex) {
  const covered = (template.merges || []).find(
    (merge) =>
      rowIndex >= merge.s.r &&
      rowIndex <= merge.e.r &&
      colIndex >= merge.s.c &&
      colIndex <= merge.e.c
  );
  if (covered) {
    if (covered.s.r !== rowIndex || covered.s.c !== colIndex) return null;
    return {
      label: template.rows?.[rowIndex]?.[colIndex] || "",
      rowspan: covered.e.r - covered.s.r + 1,
      colspan: covered.e.c - covered.s.c + 1
    };
  }
  const label = template.rows?.[rowIndex]?.[colIndex] || "";
  if (!label) return null;
  return { label, rowspan: 1, colspan: 1 };
}

function descriptorIncludes(labels, pattern) {
  const normalized = normalizeLabel(pattern);
  return labels.some((label) => normalizeLabel(label).includes(normalized));
}

function getWorkbookColumnValue(student, labels, index, sheetName) {
  const text = labels.map((label) => normalizeLabel(label)).join(" | ");
  const has = (pattern) => text.includes(normalizeLabel(pattern));

  if (!labels.length) return "";
  if (has("nirm")) return getRawFieldValueByDescriptor(student, labels, "");
  if (sheetName === "Penerima Besiswa" && labels.length === 1 && has("status")) {
    return getRawFieldValueByLabels(student, ["Status Keaktifan"], student.academicStatus || "");
  }
  if (has("no") && !has("no. kk")) return getRowNumber(student, index);
  if (has("nomor statistik ma'had aly")) return getRawFieldValueByLabels(student, ["Nomor Statistik Ma'had Aly"], student.statisticsNumber || "");
  if (has("nomor induk kependudukan") || (has("nik") && !has("ayah/wali") && !has("ibu/wali"))) {
    return getRawFieldValueByLabels(student, ["Nomor Induk Kependudukan (NIK)", "NIK"], student.nik || "");
  }
  if (has("nama lengkap mahasantri")) return getRawFieldValueByLabels(student, ["Nama Lengkap Mahasantri"], student.fullName || "");
  if (has("nomor induk") && has("mahasantri")) return getRawFieldValueByLabels(student, ["Nomor Induk Mahasantri (NIM)", "NIM"], student.nim || "");
  if (has("tempat lahir") && !has("ayah/wali") && !has("ibu/wali")) return getRawFieldValueByLabels(student, ["Tempat Lahir"], student.birthPlace || "");
  if (has("tanggal lahir") && has("tgl")) return getRawDateParts(student, "Tanggal Lahir", student.birthDate || "")[0];
  if (has("tanggal lahir") && has("bln")) return getRawDateParts(student, "Tanggal Lahir", student.birthDate || "")[1];
  if (has("tanggal lahir") && has("thn")) return getRawDateParts(student, "Tanggal Lahir", student.birthDate || "")[2];
  if (has("jenis kelamin")) return getRawFieldValueByLabels(student, ["Jenis Kelamin"], student.gender || "");
  if (has("asal negara")) return getRawFieldValueByLabels(student, ["Asal Negara"], student.countryOrigin || "");
  if (has("tanggal pertama masuk ma'had aly") && has("tgl")) return getRawDateParts(student, "Tanggal Pertama Masuk Ma'had Aly", student.firstEntryDate || "")[0];
  if (has("tanggal pertama masuk ma'had aly") && has("bln")) return getRawDateParts(student, "Tanggal Pertama Masuk Ma'had Aly", student.firstEntryDate || "")[1];
  if (has("tanggal pertama masuk ma'had aly") && has("thn")) return getRawDateParts(student, "Tanggal Pertama Masuk Ma'had Aly", student.firstEntryDate || "")[2];
  if (has("status keaktifan")) return getRawFieldValueByLabels(student, ["Status Keaktifan"], student.academicStatus || "");
  if (has("tanggal mulai aktif/cuti") && has("tgl")) return getRawDateParts(student, "Tanggal Mulai Aktif/Cuti", student.activeStatusDate || "")[0];
  if (has("tanggal mulai aktif/cuti") && has("bln")) return getRawDateParts(student, "Tanggal Mulai Aktif/Cuti", student.activeStatusDate || "")[1];
  if (has("tanggal mulai aktif/cuti") && has("thn")) return getRawDateParts(student, "Tanggal Mulai Aktif/Cuti", student.activeStatusDate || "")[2];
  if (has("jumlah saudara")) return getRawFieldValueByLabels(student, ["Jumlah Saudara"], student.siblingsCount || "");
  if (has("anak ke")) return getRawFieldValueByLabels(student, ["Anak Ke"], student.childOrder || "");
  if (has("jenjang pendidikan") && !has("selain di ma'had aly") && !has("orangtua/wali")) return getRawFieldValueByLabels(student, ["Jenjang Pendidikan"], student.educationLevel || "");
  if (has("takhasus")) return getRawFieldValueByLabels(student, ["Takhasus"], student.takhasus || "");
  if (has("kekhususan/konsentrasi")) return getRawFieldValueByLabels(student, ["Kekhususan/Konsentrasi"], student.concentration || "");
  if (has("semester yang sedang dijalani")) return getRawFieldValueByLabels(student, ["Semester Yang Sedang Dijalani"], student.currentSemester || "");
  if (has("asal jenjang pendidikan sebelumnya")) return getRawFieldValueByLabels(student, ["Asal Jenjang Pendidikan Sebelumnya"], student.previousEducationOrigin || "");
  if (has("indeks prestasi kumulatif")) return getRawFieldValueByLabels(student, ["Indeks Prestasi Kumulatif (IPK)"], "");
  if (has("tingkat")) return getRawFieldValueByLabels(student, ["Jenjang Pendidikan Sebelumnya - Tingkat", "TINGKAT"], student.previousSchoolLevel || "");
  if (has("kelas")) return getRawFieldValueByLabels(student, ["Jenjang Pendidikan Sebelumnya - Kelas", "KELAS"], student.previousSchoolClass || "");
  if (has("tahun masuk")) {
    if (has("jenjang penddikan selain di ma'had aly") || has("sltp/slta") || has("perguruan tinggi")) {
      return getRawFieldValueByLabels(student, ["Jenjang Pendidikan Sebelumnya - Tahun Masuk", "TAHUN MASUK"], student.previousSchoolEntryYear || "");
    }
    return getRawFieldValueByLabels(student, ["TAHUN MASUK"], "");
  }
  if (has("fakultas")) return getRawFieldValueByLabels(student, ["Jenjang Pendidikan Sebelumnya - Fakultas", "FAKULTAS"], student.previousSchoolFaculty || "");
  if (has("prodi")) return getRawFieldValueByLabels(student, ["Jenjang Pendidikan Sebelumnya - Prodi", "PRODI"], student.previousSchoolProgram || "");
  if (has("no. kk") || has("no kk")) return getRawFieldValueByLabels(student, ["NO. KK", "No. KK"], "");
  if (has("sumber utama biaya pendidikan")) return getRawFieldValueByLabels(student, ["Sumber Utama Biaya Pendidikan"], student.fundingSource || "");
  if (has("rata-rata penghasilan")) return getRawFieldValueByLabels(student, ["Rata-Rata Penghasilan Orangtua/Wali per Bulan"], student.parentIncome || "");
  if (has("status penerima beasiswa mahasantri miskin")) return getRawFieldValueByLabels(student, ["Status Penerima Beasiswa Mahasantri Miskin"], student.scholarshipPoor || "");
  if (has("status penerima beasiswa") && has("bidik misi")) return getRawFieldValueByLabels(student, ["Status Penerima Beasiswa Bidik Misi"], student.scholarshipBidikMisi || "");
  if (has("status penerima beasiswa lain")) return getRawFieldValueByLabels(student, ["Status Penerima Beasiswa Lain"], "");
  if (has("status penerima beasiswa")) return getRawFieldValueByLabels(student, ["Status Penerima Beasiswa", "Status Penerima Beasiswa Lain"], student.scholarshipStatus || "");
  if (has("alamat")) return getRawFieldValueByLabels(student, ["Alamat"], student.address || "");
  if (has("kab./kota")) return getRawFieldValueByLabels(student, ["Kab./Kota"], student.city || "");
  if (has("provinsi")) return getRawFieldValueByLabels(student, ["Provinsi"], student.province || "");

  if (has("nama orangtua/wali") || has("ayah/wali") || has("ibu/wali")) {
    if ((has("nik") && has("ayah/wali")) || (has("nik") && descriptorIncludes(labels, "ayah/wali"))) {
      return getRawFieldValueByLabels(student, ["NIK Ayah/Wali"], student.fatherNik || "");
    }
    if ((has("nik") && has("ibu/wali")) || (has("nik") && descriptorIncludes(labels, "ibu/wali"))) {
      return getRawFieldValueByLabels(student, ["NIK Ibu/Wali"], student.motherNik || "");
    }
    if (has("tempat/tgl.lahir") && has("ayah/wali")) return getRawFieldValueByLabels(student, ["TEMPAT/TGL.LAHIR Ayah/Wali"], student.fatherBirthInfo || "");
    if (has("tempat/tgl.lahir") && has("ibu/wali")) return getRawFieldValueByLabels(student, ["TEMPAT/TGL.LAHIR Ibu/Wali"], student.motherBirthInfo || "");
    if (has("pekerjaan") && has("ayah/wali")) return getRawFieldValueByLabels(student, ["Pekerjaan Orangtua/Wali Ayah/Wali"], student.fatherJob || "");
    if (has("pekerjaan") && has("ibu/wali")) return getRawFieldValueByLabels(student, ["Pekerjaan Orangtua/Wali Ibu/Wali"], student.motherJob || "");
    if (has("pendidikan") && has("ayah/wali")) return getRawFieldValueByLabels(student, ["Pendidikan Orangtua/Wali Ayah/Wali"], student.fatherEducation || "");
    if (has("pendidikan") && has("ibu/wali")) return getRawFieldValueByLabels(student, ["Pendidikan Orangtua/Wali Ibu/Wali"], student.motherEducation || "");
    if (has("ayah/wali")) return getRawFieldValueByLabels(student, ["Nama Orangtua/Wali Ayah/Wali", "Nama Ayah/Wali"], student.fatherName || "");
    if (has("ibu/wali")) return getRawFieldValueByLabels(student, ["Nama Orangtua/Wali Ibu/Wali", "Nama Ibu/Wali"], student.motherName || "");
  }

  return getRawFieldValueByDescriptor(student, labels, "");
}

function buildWorkbookBodyRow(template, sheetName, student, index) {
  const row = Array(template.colCount).fill("");
  for (let col = 0; col < template.colCount; col += 1) {
    row[col] = String(getWorkbookColumnValue(student, getColumnDescriptor(template, col), index, sheetName) ?? "");
  }
  return row;
}

function buildWorkbookSheetMatrix(template, sheetName, rows) {
  const header = (template.rows || []).map((row) => row.slice());
  const body = rows.map((student, index) => buildWorkbookBodyRow(template, sheetName, student, index));
  return {
    aoa: [...header, ...body],
    merges: template.merges || [],
    cols: (template.widths || []).map((width) => ({ wch: Math.max(6, Math.round(width || 10)) }))
  };
}

function decodeBase64Workbook(base64) {
  const binary = atob(base64);
  const length = binary.length;
  const bytes = new Uint8Array(length);
  for (let index = 0; index < length; index += 1) {
    bytes[index] = binary.charCodeAt(index);
  }
  return bytes.buffer;
}

function downloadExactWorkbookTemplate(base64, fileName) {
  const buffer = decodeBase64Workbook(base64);
  const blob = new Blob(
    [buffer],
    {
      type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
    }
  );
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = fileName;
  document.body.appendChild(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function setWorksheetCellValue(worksheet, rowIndex, colIndex, value) {
  const ref = XLSX.utils.encode_cell({ r: rowIndex, c: colIndex });
  const normalized = value == null ? "" : value;
  const existingCell = worksheet[ref];
  const nextType = typeof normalized === "number" && !Number.isNaN(normalized) ? "n" : "s";
  if (existingCell) {
    existingCell.v = normalized;
    existingCell.t = nextType;
    delete existingCell.w;
    delete existingCell.f;
    return;
  }
  worksheet[ref] = { t: nextType, v: normalized };
}

function rewriteWorkbookSheetData(worksheet, template, sheetName, rows) {
  const headerRows = (template.rows || []).length;
  const totalCols = template.colCount || 0;
  const range = XLSX.utils.decode_range(worksheet["!ref"] || `A1:${XLSX.utils.encode_cell({ r: headerRows, c: Math.max(totalCols - 1, 0) })}`);
  const bodyStartRow = headerRows;
  const bodyEndRow = bodyStartRow + rows.length - 1;
  const clearUntilRow = Math.max(range.e.r, bodyEndRow);

  for (let rowIndex = bodyStartRow; rowIndex <= clearUntilRow; rowIndex += 1) {
    for (let colIndex = 0; colIndex < totalCols; colIndex += 1) {
      setWorksheetCellValue(worksheet, rowIndex, colIndex, "");
    }
  }

  rows.forEach((student, index) => {
    const rowValues = buildWorkbookBodyRow(template, sheetName, student, index);
    rowValues.forEach((value, colIndex) => {
      setWorksheetCellValue(worksheet, bodyStartRow + index, colIndex, value);
    });
  });

  const endRow = Math.max(headerRows - 1, bodyEndRow);
  worksheet["!ref"] = XLSX.utils.encode_range({
    s: { r: 0, c: 0 },
    e: { r: endRow, c: Math.max(totalCols - 1, 0) }
  });
}

function getWorkbookHeaderCellStyle(sheetName) {
  const baseFontSize = sheetName === "Penerima Besiswa" ? 12 : 9;
  return {
    font: {
      bold: true,
      color: { rgb: EXCEL_HEADER_FONT },
      sz: baseFontSize,
      name: "Arial"
    },
    fill: {
      patternType: "solid",
      fgColor: { rgb: EXCEL_HEADER_FILL },
      bgColor: { rgb: EXCEL_HEADER_FILL }
    },
    alignment: {
      horizontal: "center",
      vertical: "center",
      wrapText: true
    },
    border: {
      top: { style: "thin", color: { rgb: EXCEL_BORDER_COLOR } },
      right: { style: "thin", color: { rgb: EXCEL_BORDER_COLOR } },
      bottom: { style: "thin", color: { rgb: EXCEL_BORDER_COLOR } },
      left: { style: "thin", color: { rgb: EXCEL_BORDER_COLOR } }
    }
  };
}

function getWorkbookBodyCellStyle() {
  return {
    alignment: {
      vertical: "top",
      wrapText: true
    },
    border: {
      top: { style: "thin", color: { rgb: EXCEL_BORDER_COLOR } },
      right: { style: "thin", color: { rgb: EXCEL_BORDER_COLOR } },
      bottom: { style: "thin", color: { rgb: EXCEL_BORDER_COLOR } },
      left: { style: "thin", color: { rgb: EXCEL_BORDER_COLOR } }
    }
  };
}

function applyWorkbookExcelStyles(worksheet, template, sheetName, rowCount) {
  if (!window.XLSX?.utils?.encode_cell) return;
  const headerStyle = getWorkbookHeaderCellStyle(sheetName);
  const bodyStyle = getWorkbookBodyCellStyle();
  const headerRows = (template.rows || []).length;
  const totalCols = template.colCount || 0;

  for (let rowIndex = 0; rowIndex < headerRows; rowIndex += 1) {
    for (let colIndex = 0; colIndex < totalCols; colIndex += 1) {
      const ref = XLSX.utils.encode_cell({ r: rowIndex, c: colIndex });
      if (!worksheet[ref]) continue;
      worksheet[ref].s = headerStyle;
    }
  }

  for (let rowIndex = headerRows; rowIndex < headerRows + rowCount; rowIndex += 1) {
    for (let colIndex = 0; colIndex < totalCols; colIndex += 1) {
      const ref = XLSX.utils.encode_cell({ r: rowIndex, c: colIndex });
      if (!worksheet[ref]) continue;
      worksheet[ref].s = bodyStyle;
    }
  }
}

async function getStudentsForWorkbookExport() {
  const cachedStudents = await getAllStudentsForCurrentMode(true);
  if (cachedStudents) {
    state.allStudents = cachedStudents.map((student) => normalizeStudentForApp(student));
    return state.allStudents;
  }
  const response = await apiFetch("/students?page=1&limit=5000");
  const normalized = (response.data || []).map((student) => normalizeStudentForApp(student));
  state.allStudents = normalized;
  return normalized;
}

async function exportWorkbookExcel() {
  if (!window.XLSX) {
    throw new Error("Library Excel belum tersedia di aplikasi.");
  }

  const students = await getStudentsForWorkbookExport();
  const groups = getWorkbookExportGroups(students);
  let workbook = null;

  if (WORKBOOK_TEMPLATE_BASE64) {
    const templateBuffer = decodeBase64Workbook(WORKBOOK_TEMPLATE_BASE64);
    workbook = XLSX.read(templateBuffer, {
      type: "array",
      cellStyles: true,
      cellDates: true
    });
    groups.forEach(({ sheetName, template, rows }) => {
      const worksheet = workbook.Sheets[sheetName];
      if (!worksheet || !template) return;
      rewriteWorkbookSheetData(worksheet, template, sheetName, rows);
      applyWorkbookExcelStyles(worksheet, template, sheetName, rows.length);
    });
  } else {
    workbook = XLSX.utils.book_new();
    groups.forEach(({ sheetName, template, rows }) => {
      const { aoa, merges, cols } = buildWorkbookSheetMatrix(template, sheetName, rows);
      const worksheet = XLSX.utils.aoa_to_sheet(aoa);
      worksheet["!merges"] = merges;
      worksheet["!cols"] = cols;
      applyWorkbookExcelStyles(worksheet, template, sheetName, rows.length);
      XLSX.utils.book_append_sheet(workbook, worksheet, sheetName.slice(0, 31));
    });
  }

  XLSX.writeFile(workbook, "Data Mahasantri Ma'had Aly NJ.xlsx");
}

async function boot() {
  state.user = null;
  clearLocalSession();
  renderLogin();
}

boot();
