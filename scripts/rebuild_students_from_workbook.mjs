import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import ExcelJS from "../backend/node_modules/exceljs/excel.js";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const WORKBOOK_PATH = "/Users/syahrullah/Downloads/01. Data Mahasantri Ma'had Aly NJ.xlsx";
const OUTPUT_PATH = path.join(ROOT, "backend", "data", "students.json");

const MAHASANTRI_SHEET_NAMES = [
  "Program Tamhidiyah",
  "2017-2020",
  "2021-2022",
  "2022-2023",
  "2023-2024",
  "2024-2025",
  "Penerima Besiswa",
  "Data Mahasantri status Siswa"
];

const FIXED_PROGRAM_NAME = "Fiqh dan Ushul Fiqh (fiqh wa ushuluhu)";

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
    if (value.result != null) return normalizeString(value.result);
  }
  return normalizeString(value);
}

function normalizeLabel(value) {
  return sanitizeCellValue(value).toLowerCase();
}

function buildSheetHeaderMap(rows) {
  const groupHeader = rows[0] || [];
  const mainHeader = rows[1] || [];
  const midHeader = rows[2] || [];
  const subHeader = rows[3] || [];
  return Array.from(
    { length: Math.max(groupHeader.length, mainHeader.length, midHeader.length, subHeader.length) },
    (_, index) => {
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
    }
  );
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
  return FIXED_PROGRAM_NAME;
}

function buildRawFields(row, headerMap) {
  const rawFields = {};
  headerMap.forEach(({ key, label, index }) => {
    const value = sanitizeCellValue(row[index]);
    if (!value) return;
    const uniqueKey = rawFields[key] == null ? key : `${key}_${index + 1}`;
    rawFields[uniqueKey] = { label, value };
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
  if (!sectionStarts.length) return [{ startIndex: 0, rows }];
  return sectionStarts.map((startIndex, index) => ({
    startIndex,
    rows: rows.slice(startIndex, sectionStarts[index + 1] ?? rows.length)
  }));
}

function normalizeWorkbookRows(rows, sheetName, startIndex = 0) {
  const headerMap = buildSheetHeaderMap(rows);
  const now = new Date().toISOString();
  return rows
    .slice(4)
    .map((row, recordIndex) => {
      const nim = getRowValueByHeader(row, headerMap, ["nomor induk mahasantri", "(nim)"]);
      const fullName = getRowValueByHeader(row, headerMap, ["nama lengkap mahasantri"]);
      if (!fullName) return null;
      if (/nomor induk|data diri|mahasantri|nim/i.test(nim) || /nama lengkap|data diri|mahasantri/i.test(fullName)) {
        return null;
      }

      const rowNumber = startIndex + recordIndex + 5;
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
        id: `mhs-${slugifyKey(sheetName)}-${rowNumber}`,
        nim,
        fullName,
        statisticsNumber: getRowValueByHeader(row, headerMap, ["nomor statistik ma'had aly"]),
        nik: getRowValueByHeader(row, headerMap, ["nomor induk kependudukan", " nik "], ""),
        birthPlace: getRowValueByHeader(row, headerMap, ["tempat lahir"]) || "-",
        birthDate: buildIsoDate(birthDay, birthMonth, birthYear) || new Date().toISOString().slice(0, 10),
        gender: parseGender(getRowValueByHeader(row, headerMap, ["jenis kelamin"])),
        address: addressParts.join(", ") || "-",
        phone: "-",
        email: `${(nim || fullName).toLowerCase().replace(/[^a-z0-9]/g, "") || `row${rowNumber}`}@manj.local`,
        program: parseProgram(row, headerMap),
        entryYear: parseEntryYear(sheetName, row, headerMap),
        academicStatus: parseAcademicStatus(getRowValueByHeader(row, headerMap, ["status keaktifan"]), sheetName),
        photoUrl: "",
        validationStatus: "Belum Validasi",
        locked: false,
        sourceSheet: sheetName,
        sourceRowNumber: rowNumber,
        rawFields: buildRawFields(row, headerMap),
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
        createdAt: now,
        updatedAt: now,
        validatedAt: null,
        validatedBy: null
      };
    })
    .filter(Boolean);
}

function worksheetToRows(worksheet) {
  const rows = [];
  worksheet.eachRow({ includeEmpty: true }, (row, rowNumber) => {
    const cells = [];
    const max = row.actualCellCount || row.cellCount || 0;
    for (let i = 1; i <= max; i += 1) {
      const cell = row.getCell(i);
      let rawValue = "";
      try {
        rawValue = cell.value;
      } catch (error) {
        rawValue = "";
      }
      if (rawValue && typeof rawValue === "object" && rawValue.text != null) {
        cells.push(sanitizeCellValue(rawValue.text));
      } else {
        cells.push(sanitizeCellValue(rawValue));
      }
    }
    rows[rowNumber - 1] = cells;
  });
  return rows;
}

async function main() {
  const workbook = new ExcelJS.Workbook();
  await workbook.xlsx.readFile(WORKBOOK_PATH);

  const students = [];
  for (const sheetName of MAHASANTRI_SHEET_NAMES) {
    const worksheet = workbook.getWorksheet(sheetName);
    if (!worksheet) continue;
    const rows = worksheetToRows(worksheet);
    for (const section of extractWorkbookSections(rows)) {
      students.push(...normalizeWorkbookRows(section.rows, sheetName, section.startIndex));
    }
  }

  fs.writeFileSync(OUTPUT_PATH, JSON.stringify(students, null, 2) + "\n", "utf8");

  const counts = students.reduce((acc, student) => {
    acc[student.sourceSheet] = (acc[student.sourceSheet] || 0) + 1;
    return acc;
  }, {});

  console.log(JSON.stringify({ total: students.length, counts }, null, 2));
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
