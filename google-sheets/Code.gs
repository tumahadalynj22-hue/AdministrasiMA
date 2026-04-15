const SPREADSHEET_ID = "1UYLFDkClIbnOoMqpygjURcKyqSJZgQl3fdI0VXUyH3Q";
const PHOTO_FOLDER_ID = "1psmV2o4hsn9b4W98rMvRUxg9oQGk8DOK";
const DEFAULT_PROGRAM_NAME = "Fiqh dan Ushul Fiqh (fiqh wa ushuluhu)";

const MASTER_SHEETS = {
  students: {
    name: "Master Mahasantri",
    headers: [
      "id",
      "nim",
      "fullName",
      "birthPlace",
      "birthDate",
      "gender",
      "address",
      "phone",
      "email",
      "program",
      "entryYear",
      "academicStatus",
      "photoUrl",
      "validationStatus",
      "locked",
      "sourceSheet",
      "sourceRowNumber",
      "rawFieldsJson",
      "createdAt",
      "updatedAt",
      "validatedAt",
      "validatedBy"
    ]
  },
  activityLogs: {
    name: "Aktivitas",
    headers: ["id", "action", "studentId", "studentName", "actor", "role", "sourceSheet", "createdAt"]
  },
  users: {
    name: "Users",
    headers: ["id", "username", "passwordHash", "fullName", "role", "active", "createdAt", "updatedAt"]
  }
};

const SOURCE_SHEETS = [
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

const SOURCE_SHEET_ALIASES = {};

const SOURCE_SHEET_BASE_HEADERS = [
  "id",
  "nim",
  "fullName",
  "program",
  "academicStatus",
  "validationStatus",
  "locked",
  "sourceRowNumber",
  "updatedAt"
];

function doGet(e) {
  try {
    const action = String((e && e.parameter && e.parameter.action) || "bootstrap").toLowerCase();

    if (action === "bootstrap") {
      ensureSheets_();
      const students = getAllMasterStudents_();
      return json_({
        ok: true,
        data: {
          students,
          sourceSheets: buildSourceSheetSummary_(students),
          logs: getAll_("activityLogs")
        }
      });
    }

    if (action === "ping") {
      return json_({
        ok: true,
        message: "Google Sheets bridge online",
        spreadsheetId: SPREADSHEET_ID
      });
    }

    if (action === "stats") {
      ensureSheets_();
      const students = getAllMasterStudents_();
      const logs = getAll_("activityLogs");
      return json_({
        ok: true,
        data: {
          studentCount: students.length,
          logCount: logs.length,
          sourceSheets: buildSourceSheetSummary_(students)
        }
      });
    }

    return json_({ ok: false, message: "Action GET tidak dikenal." });
  } catch (error) {
    return json_({ ok: false, message: error.message });
  }
}

function doPost(e) {
  try {
    const body = JSON.parse((e && e.postData && e.postData.contents) || "{}");
    const action = String(body.action || "").toLowerCase();

    if (action === "upsert") {
      ensureSheets_();
      validateType_(body.type);
      const saved = upsertStudentRecord_(body.record || {}, body.actor || {});
      return json_({ ok: true, record: saved, message: "Data tersimpan." });
    }

    if (action === "bulkupsert") {
      ensureSheets_();
      validateType_(body.type);
      const records = Array.isArray(body.records) ? body.records : [];
      const saved = bulkUpsertStudentRecords_(records, body.actor || {});
      return json_({ ok: true, records: saved, message: "Data batch tersimpan." });
    }

    if (action === "delete") {
      ensureSheets_();
      validateType_(body.type);
      deleteStudentRecord_(body.id, body.sourceSheet || "");
      appendLog_(normalizeActivityLog_({
        action: "delete",
        studentId: body.id,
        studentName: body.studentName || "",
        actor: resolveActorName_(body.actor || {}),
        role: body.actor && body.actor.role ? body.actor.role : "system",
        sourceSheet: body.sourceSheet || ""
      }));
      return json_({ ok: true, message: "Data dihapus." });
    }

    if (action === "resetstudents") {
      ensureSheets_();
      clearStudentData_(Boolean(body.clearLogs));
      return json_({ ok: true, message: "Data mahasantri berhasil dikosongkan." });
    }

    if (action === "cleanupunusedsheets") {
      ensureSheets_();
      const deleted = cleanupUnusedSheets_();
      return json_({ ok: true, deleted: deleted, message: "Sheet tidak terpakai berhasil dibersihkan." });
    }

    if (action === "authlogin") {
      ensureUserSheet_();
      const user = authenticateUser_(String(body.username || ""), String(body.password || ""));
      return json_({ ok: true, user: user, message: "Login berhasil." });
    }

    if (action === "authregister") {
      ensureUserSheet_();
      const user = registerUser_(body);
      return json_({ ok: true, user: user, message: "Akun berhasil dibuat. Silakan login." });
    }

    if (action === "uploadphoto") {
      const uploaded = uploadStudentPhoto_(body);
      return json_({ ok: true, photo: uploaded, message: "Foto berhasil diunggah." });
    }

    return json_({ ok: false, message: "Action POST tidak dikenal." });
  } catch (error) {
    return json_({ ok: false, message: error.message });
  }
}

function ensureSheets_() {
  const ss = SpreadsheetApp.openById(SPREADSHEET_ID);

  Object.keys(MASTER_SHEETS).forEach(function(key) {
    const meta = MASTER_SHEETS[key];
    let sheet = ss.getSheetByName(meta.name);
    if (!sheet) sheet = ss.insertSheet(meta.name);
    ensureHeaders_(sheet, meta.headers);
  });

  SOURCE_SHEETS.forEach(function(name) {
    let sheet = ss.getSheetByName(name);
    const legacyName = getLegacySourceSheetName_(name);
    if (!sheet && legacyName) {
      sheet = ss.getSheetByName(legacyName);
      if (sheet) {
        try {
          sheet.setName(name);
        } catch (error) {}
      }
    }
    if (!sheet) sheet = ss.insertSheet(name);
    const headers = getSourceSheetHeaders_(sheet);
    ensureHeaders_(sheet, headers.length ? headers : SOURCE_SHEET_BASE_HEADERS);
  });
}

function ensureUserSheet_() {
  const ss = SpreadsheetApp.openById(SPREADSHEET_ID);
  const meta = MASTER_SHEETS.users;
  let sheet = ss.getSheetByName(meta.name);
  if (!sheet) sheet = ss.insertSheet(meta.name);
  ensureHeaders_(sheet, meta.headers);
}

function uploadStudentPhoto_(payload) {
  if (!PHOTO_FOLDER_ID) {
    throw new Error("Folder foto Google Drive belum dikonfigurasi.");
  }
  const base64 = String(payload.dataBase64 || "");
  if (!base64) {
    throw new Error("Data foto tidak ditemukan.");
  }

  const mimeType = String(payload.mimeType || "image/jpeg");
  const extension = getFileExtensionByMimeType_(mimeType);
  const safeStudentId = String(payload.studentId || "mahasantri").replace(/[^a-zA-Z0-9_-]/g, "-");
  const safeName = String(payload.fullName || "foto-mahasantri")
    .trim()
    .replace(/[^a-zA-Z0-9 _-]/g, "")
    .replace(/\s+/g, "-")
    .toLowerCase();
  const fileName = (safeStudentId || "mahasantri") + "-" + (safeName || "foto") + "-" + new Date().getTime() + "." + extension;
  const folder = DriveApp.getFolderById(PHOTO_FOLDER_ID);
  const blob = Utilities.newBlob(Utilities.base64Decode(base64), mimeType, fileName);
  const file = folder.createFile(blob);
  file.setSharing(DriveApp.Access.ANYONE_WITH_LINK, DriveApp.Permission.VIEW);

  return {
    fileId: file.getId(),
    fileName: file.getName(),
    url: "https://drive.google.com/uc?export=view&id=" + file.getId()
  };
}

function getFileExtensionByMimeType_(mimeType) {
  const normalized = String(mimeType || "").toLowerCase();
  if (normalized === "image/png") return "png";
  if (normalized === "image/webp") return "webp";
  if (normalized === "image/gif") return "gif";
  return "jpg";
}

function ensureHeaders_(sheet, headers) {
  const existing = sheet.getRange(1, 1, 1, headers.length).getValues()[0];
  const mismatch = headers.some(function(header, index) {
    return existing[index] !== header;
  });
  if (mismatch) {
    sheet.getRange(1, 1, 1, headers.length).setValues([headers]);
    sheet.setFrozenRows(1);
  }
}

function validateType_(type) {
  if (type !== "students") {
    throw new Error("Type data tidak dikenali.");
  }
}

function getSheetByName_(name) {
  const ss = SpreadsheetApp.openById(SPREADSHEET_ID);
  const normalizedName = resolveSourceSheetName_(name);
  let sheet = ss.getSheetByName(normalizedName);
  if (!sheet) {
    const legacyName = getLegacySourceSheetName_(normalizedName);
    if (legacyName) {
      sheet = ss.getSheetByName(legacyName);
      if (sheet) {
        try {
          sheet.setName(normalizedName);
        } catch (error) {}
      }
    }
  }
  if (!sheet) throw new Error("Sheet tidak ditemukan: " + name);
  return sheet;
}

function getSheet_(type) {
  return getSheetByName_(MASTER_SHEETS[type].name);
}

function authenticateUser_(username, password) {
  const normalizedUsername = String(username || "").trim().toLowerCase();
  const passwordHash = sha256Hex_(String(password || ""));
  const users = getRowsAsObjects_(getSheet_("users"));
  const matched = users.find(function(user) {
    return String(user.username || "").trim().toLowerCase() === normalizedUsername &&
      String(user.passwordHash || "") === passwordHash &&
      String(user.active || "true").toLowerCase() !== "false";
  });
  if (!matched) {
    throw new Error("Username atau password tidak sesuai.");
  }
  return {
    id: String(matched.id || ""),
    username: String(matched.username || ""),
    fullName: String(matched.fullName || matched.username || ""),
    role: String(matched.role || "staf")
  };
}

function registerUser_(payload) {
  const username = String(payload.username || "").trim().toLowerCase();
  const password = String(payload.password || "");
  const confirmPassword = String(payload.confirmPassword || "");
  const fullName = String(payload.fullName || "").trim();
  if (!username || !password || !fullName) {
    throw new Error("Nama lengkap, username, dan password wajib diisi.");
  }
  if (password !== confirmPassword) {
    throw new Error("Konfirmasi password tidak sama.");
  }
  const sheet = getSheet_("users");
  const users = getRowsAsObjects_(sheet);
  const exists = users.some(function(user) {
    return String(user.username || "").trim().toLowerCase() === username;
  });
  if (exists) {
    throw new Error("Username sudah digunakan.");
  }
  const now = new Date().toISOString();
  const record = {
    id: "user-" + new Date().getTime(),
    username: username,
    passwordHash: sha256Hex_(password),
    fullName: fullName,
    role: "staf",
    active: "true",
    createdAt: now,
    updatedAt: now
  };
  const headers = MASTER_SHEETS.users.headers;
  sheet.appendRow(headers.map(function(header) {
    return record[header] == null ? "" : record[header];
  }));
  return {
    id: record.id,
    username: record.username,
    fullName: record.fullName,
    role: record.role
  };
}

function getAll_(type) {
  const sheet = getSheet_(type);
  return getRowsAsObjects_(sheet);
}

function getRowsAsObjects_(sheet) {
  const values = sheet.getDataRange().getValues();
  if (values.length <= 1) return [];
  const headers = values[0];
  return values.slice(1).filter(function(row) {
    return row.join("") !== "";
  }).map(function(row) {
    const item = {};
    headers.forEach(function(header, index) {
      item[header] = row[index];
    });
    return item;
  });
}

function getAllMasterStudents_() {
  ensureMasterStudentsIntegrity_();
  return getRowsAsObjects_(getSheet_("students"), true).map(function(item) {
    return {
      id: String(item.id || ""),
      nim: String(item.nim || ""),
      fullName: String(item.fullName || ""),
      birthPlace: String(item.birthPlace || ""),
      birthDate: String(item.birthDate || ""),
      gender: String(item.gender || ""),
      address: String(item.address || ""),
      phone: String(item.phone || ""),
      email: String(item.email || ""),
      program: String(item.program || ""),
      entryYear: Number(item.entryYear || 0),
      academicStatus: String(item.academicStatus || "Aktif"),
      photoUrl: String(item.photoUrl || ""),
      validationStatus: String(item.validationStatus || "Belum Validasi"),
      locked: String(item.locked).toLowerCase() === "true",
      sourceSheet: resolveSourceSheetName_(String(item.sourceSheet || "")),
      sourceRowNumber: String(item.sourceRowNumber || ""),
      rawFields: parseJsonSafe_(item.rawFieldsJson),
      createdAt: String(item.createdAt || ""),
      updatedAt: String(item.updatedAt || ""),
      validatedAt: String(item.validatedAt || ""),
      validatedBy: String(item.validatedBy || "")
    };
  });
}

function ensureMasterStudentsIntegrity_() {
  const sheet = getSheet_("students");
  const values = sheet.getDataRange().getValues();
  if (values.length <= 1) return;

  const headers = values[0];
  const indexMap = {};
  headers.forEach(function(header, index) {
    indexMap[header] = index;
  });

  const now = new Date().toISOString();

  for (var rowIndex = 1; rowIndex < values.length; rowIndex++) {
    const row = values[rowIndex];
    const hasContent = row.some(function(cell) {
      return String(cell || "").trim() !== "";
    });
    if (!hasContent) continue;

    let changed = false;
    function ensureValue(key, value) {
      const colIndex = indexMap[key];
      if (colIndex == null) return;
      if (String(row[colIndex] || "").trim() === "") {
        row[colIndex] = value;
        changed = true;
      }
    }

    ensureValue("id", "mhs-master-" + (rowIndex + 1));
    ensureValue("program", DEFAULT_PROGRAM_NAME);
    ensureValue("academicStatus", "Aktif");
    ensureValue("validationStatus", "Belum Validasi");
    ensureValue("locked", "false");
    ensureValue("sourceSheet", "Manual Entry");
    ensureValue("rawFieldsJson", "{}");
    ensureValue("createdAt", now);
    ensureValue("updatedAt", now);

    if (changed) {
      sheet.getRange(rowIndex + 1, 1, 1, headers.length).setValues([row]);
    }
  }
}

function buildSourceSheetSummary_(students) {
  const map = {};
  students.forEach(function(student) {
    const key = resolveSourceSheetName_(student.sourceSheet || "Manual Entry");
    map[key] = (map[key] || 0) + 1;
  });
  return Object.keys(map).sort().map(function(name) {
    return { name: name, count: map[name] };
  });
}

function upsertStudentRecord_(record, actor) {
  const normalized = normalizeStudentRecord_(record);
  const existedBefore = findStudentRowIndex_(getSheet_("students"), normalized.id) >= 2;
  upsertMasterStudent_(normalized);
  upsertSourceStudent_(normalized);
  appendLog_(normalizeActivityLog_({
    action: normalized.validationStatus === "Tervalidasi" && normalized.validatedBy ? "validate" : (existedBefore ? "update" : "create"),
    studentId: normalized.id,
    studentName: normalized.fullName,
    actor: resolveActorName_(actor || {}, normalized.validatedBy || "Staf Administrasi"),
    role: actor && actor.role ? actor.role : (normalized.validatedBy ? "atasan" : "staf"),
    sourceSheet: normalized.sourceSheet
  }));
  return normalized;
}

function bulkUpsertStudentRecords_(records, actor) {
  const normalizedRecords = records.map(function(record) {
    return normalizeStudentRecord_(record || {});
  });
  if (!normalizedRecords.length) return [];

  const masterSheet = getSheet_("students");
  const masterHeaders = MASTER_SHEETS.students.headers;
  const masterRowIndex = buildRowIndex_(masterSheet);
  const existedMap = {};
  const masterUpdates = [];
  const masterAppends = [];

  normalizedRecords.forEach(function(student) {
    existedMap[student.id] = masterRowIndex[student.id] >= 2;
    const rowValues = masterHeaders.map(function(header) {
      return student[header] == null ? "" : student[header];
    });
    if (masterRowIndex[student.id] >= 2) {
      masterUpdates.push({ row: masterRowIndex[student.id], values: rowValues });
    } else {
      masterAppends.push(rowValues);
    }
  });

  applyRowUpdates_(masterSheet, masterUpdates, masterHeaders.length);
  appendRows_(masterSheet, masterAppends, masterHeaders.length);

  const groupedBySheet = {};
  normalizedRecords.forEach(function(student) {
    const sheetName = resolveSourceSheetName_(student.sourceSheet || "Manual Entry");
    if (!groupedBySheet[sheetName]) groupedBySheet[sheetName] = [];
    groupedBySheet[sheetName].push(student);
  });

  Object.keys(groupedBySheet).forEach(function(sheetName) {
    bulkUpsertSourceSheet_(sheetName, groupedBySheet[sheetName]);
  });

  const logs = normalizedRecords.map(function(student) {
    return normalizeActivityLog_({
      action: student.validationStatus === "Tervalidasi" && student.validatedBy ? "validate" : (existedMap[student.id] ? "update" : "create"),
      studentId: student.id,
      studentName: student.fullName,
      actor: resolveActorName_(actor || {}, student.validatedBy || "Staf Administrasi"),
      role: actor && actor.role ? actor.role : (student.validatedBy ? "atasan" : "staf"),
      sourceSheet: student.sourceSheet
    });
  });
  appendActivityLogs_(logs);

  return normalizedRecords;
}

function upsertMasterStudent_(student) {
  const sheet = getSheet_("students");
  const headers = MASTER_SHEETS.students.headers;
  const targetRow = findStudentRowIndex_(sheet, student.id);
  const rowValues = headers.map(function(header) {
    return student[header] == null ? "" : student[header];
  });

  if (targetRow >= 2) {
    sheet.getRange(targetRow, 1, 1, headers.length).setValues([rowValues]);
  } else {
    sheet.appendRow(rowValues);
  }
}

function upsertSourceStudent_(student) {
  const sheetName = resolveSourceSheetName_(student.sourceSheet || "Manual Entry");
  const sheet = getSheetByName_(sheetName);
  const rawFields = parseJsonSafe_(student.rawFieldsJson);
  const dynamicHeaders = Object.keys(rawFields);
  const headers = getSourceSheetHeaders_(sheet);
  const mergedHeaders = headers.length
    ? headers.slice()
    : SOURCE_SHEET_BASE_HEADERS.slice();

  dynamicHeaders.forEach(function(key) {
    if (mergedHeaders.indexOf(key) === -1) {
      mergedHeaders.push(key);
    }
  });

  ensureHeaders_(sheet, mergedHeaders);

  const rowData = {
    id: student.id,
    nim: student.nim,
    fullName: student.fullName,
    program: student.program,
    academicStatus: student.academicStatus,
    validationStatus: student.validationStatus,
    locked: student.locked,
    sourceRowNumber: student.sourceRowNumber,
    updatedAt: student.updatedAt
  };

  dynamicHeaders.forEach(function(key) {
    rowData[key] = rawFields[key] && rawFields[key].value ? rawFields[key].value : "";
  });

  const targetRow = findStudentRowIndex_(sheet, student.id);
  const rowValues = mergedHeaders.map(function(header) {
    return rowData[header] == null ? "" : rowData[header];
  });

  if (targetRow >= 2) {
    sheet.getRange(targetRow, 1, 1, mergedHeaders.length).setValues([rowValues]);
  } else {
    sheet.appendRow(rowValues);
  }
}

function bulkUpsertSourceSheet_(sheetName, students) {
  if (!students.length) return;
  const sheet = getSheetByName_(sheetName);
  const existingHeaders = getSourceSheetHeaders_(sheet);
  const mergedHeaders = existingHeaders.length ? existingHeaders.slice() : SOURCE_SHEET_BASE_HEADERS.slice();

  students.forEach(function(student) {
    const rawFields = parseJsonSafe_(student.rawFieldsJson);
    Object.keys(rawFields).forEach(function(key) {
      if (mergedHeaders.indexOf(key) === -1) {
        mergedHeaders.push(key);
      }
    });
  });

  ensureHeaders_(sheet, mergedHeaders);
  const rowIndex = buildRowIndex_(sheet);
  const updates = [];
  const appends = [];

  students.forEach(function(student) {
    const rawFields = parseJsonSafe_(student.rawFieldsJson);
    const rowData = {
      id: student.id,
      nim: student.nim,
      fullName: student.fullName,
      program: student.program,
      academicStatus: student.academicStatus,
      validationStatus: student.validationStatus,
      locked: student.locked,
      sourceRowNumber: student.sourceRowNumber,
      updatedAt: student.updatedAt
    };

    Object.keys(rawFields).forEach(function(key) {
      rowData[key] = rawFields[key] && rawFields[key].value ? rawFields[key].value : "";
    });

    const rowValues = mergedHeaders.map(function(header) {
      return rowData[header] == null ? "" : rowData[header];
    });

    if (rowIndex[student.id] >= 2) {
      updates.push({ row: rowIndex[student.id], values: rowValues });
    } else {
      appends.push(rowValues);
    }
  });

  applyRowUpdates_(sheet, updates, mergedHeaders.length);
  appendRows_(sheet, appends, mergedHeaders.length);
}

function deleteStudentRecord_(id, sourceSheet) {
  deleteRowById_(getSheet_("students"), id);
  if (sourceSheet) {
    deleteRowById_(getSheetByName_(resolveSourceSheetName_(sourceSheet)), id);
    return;
  }
  SOURCE_SHEETS.forEach(function(name) {
    deleteRowById_(getSheetByName_(name), id);
  });
}

function deleteRowById_(sheet, id) {
  const targetRow = findStudentRowIndex_(sheet, id);
  if (targetRow >= 2) {
    sheet.deleteRow(targetRow);
  }
}

function findStudentRowIndex_(sheet, id) {
  const values = sheet.getDataRange().getValues();
  if (values.length <= 1) return -1;
  const headers = values[0];
  const idIndex = headers.indexOf("id");
  if (idIndex === -1) return -1;
  for (var i = 1; i < values.length; i++) {
    if (String(values[i][idIndex] || "") === String(id || "")) {
      return i + 1;
    }
  }
  return -1;
}

function buildRowIndex_(sheet) {
  const values = sheet.getDataRange().getValues();
  if (values.length <= 1) return {};
  const headers = values[0];
  const idIndex = headers.indexOf("id");
  if (idIndex === -1) return {};
  const map = {};
  for (var i = 1; i < values.length; i++) {
    const id = String(values[i][idIndex] || "");
    if (id) {
      map[id] = i + 1;
    }
  }
  return map;
}

function getSourceSheetHeaders_(sheet) {
  const lastColumn = Math.max(sheet.getLastColumn(), SOURCE_SHEET_BASE_HEADERS.length);
  return sheet.getRange(1, 1, 1, lastColumn).getValues()[0].filter(function(value) {
    return String(value || "") !== "";
  });
}

function normalizeStudentRecord_(record) {
  const now = new Date().toISOString();
  return {
    id: String(record.id || ("mhs-" + new Date().getTime())),
    nim: String(record.nim || ""),
    fullName: String(record.fullName || ""),
    birthPlace: String(record.birthPlace || ""),
    birthDate: String(record.birthDate || ""),
    gender: String(record.gender || ""),
    address: String(record.address || ""),
    phone: String(record.phone || ""),
    email: String(record.email || ""),
    program: String(record.program || ""),
    entryYear: String(record.entryYear || ""),
    academicStatus: String(record.academicStatus || "Aktif"),
    photoUrl: String(record.photoUrl || ""),
    validationStatus: String(record.validationStatus || "Belum Validasi"),
    locked: String(Boolean(record.locked)),
    sourceSheet: resolveSourceSheetName_(String(record.sourceSheet || "Manual Entry")),
    sourceRowNumber: String(record.sourceRowNumber || ""),
    rawFieldsJson: JSON.stringify(record.rawFields || {}),
    createdAt: String(record.createdAt || now),
    updatedAt: String(record.updatedAt || now),
    validatedAt: String(record.validatedAt || ""),
    validatedBy: String(record.validatedBy || "")
  };
}

function resolveSourceSheetName_(name) {
  const normalized = String(name || "").trim();
  return SOURCE_SHEET_ALIASES[normalized] || normalized;
}

function getLegacySourceSheetName_(name) {
  const target = String(name || "").trim();
  return Object.keys(SOURCE_SHEET_ALIASES).find(function(key) {
    return SOURCE_SHEET_ALIASES[key] === target;
  }) || "";
}

function normalizeActivityLog_(record) {
  return {
    id: String(record.id || ("log-" + new Date().getTime())),
    action: String(record.action || ""),
    studentId: String(record.studentId || ""),
    studentName: String(record.studentName || ""),
    actor: String(record.actor || "Sistem"),
    role: String(record.role || "system"),
    sourceSheet: String(record.sourceSheet || ""),
    createdAt: String(record.createdAt || new Date().toISOString())
  };
}

function appendLog_(record) {
  const normalized = normalizeActivityLog_(record);
  const sheet = getSheet_("activityLogs");
  const headers = MASTER_SHEETS.activityLogs.headers;
  sheet.appendRow(headers.map(function(header) {
    return normalized[header] == null ? "" : normalized[header];
  }));
}

function appendActivityLogs_(records) {
  if (!records || !records.length) return;
  const sheet = getSheet_("activityLogs");
  const headers = MASTER_SHEETS.activityLogs.headers;
  const rows = records.map(function(record) {
    const normalized = normalizeActivityLog_(record);
    return headers.map(function(header) {
      return normalized[header] == null ? "" : normalized[header];
    });
  });
  appendRows_(sheet, rows, headers.length);
}

function resolveActorName_(actor, fallback) {
  if (actor && actor.label) return String(actor.label);
  if (actor && actor.fullName && actor.username) {
    return String(actor.fullName) + " (" + String(actor.username) + ")";
  }
  if (actor && actor.fullName) return String(actor.fullName);
  if (actor && actor.username) return String(actor.username);
  return String(fallback || "Sistem");
}

function sha256Hex_(value) {
  const bytes = Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, value, Utilities.Charset.UTF_8);
  return bytes.map(function(byte) {
    const normalized = byte < 0 ? byte + 256 : byte;
    return ('0' + normalized.toString(16)).slice(-2);
  }).join('');
}

function parseJsonSafe_(value) {
  if (!value) return {};
  try {
    return JSON.parse(value);
  } catch (error) {
    return {};
  }
}

function clearStudentData_(clearLogs) {
  clearSheetDataRows_(getSheet_("students"), MASTER_SHEETS.students.headers);
  SOURCE_SHEETS.forEach(function(name) {
    const sheet = getSheetByName_(name);
    const headers = getSourceSheetHeaders_(sheet);
    clearSheetDataRows_(sheet, headers.length ? headers : SOURCE_SHEET_BASE_HEADERS);
  });
  if (clearLogs) {
    clearSheetDataRows_(getSheet_("activityLogs"), MASTER_SHEETS.activityLogs.headers);
  }
}

function clearSheetDataRows_(sheet, headers) {
  const lastRow = sheet.getLastRow();
  const lastColumn = Math.max(sheet.getLastColumn(), headers.length);
  sheet.clearContents();
  sheet.getRange(1, 1, 1, headers.length).setValues([headers]);
  if (lastColumn > headers.length) {
    sheet.getRange(1, headers.length + 1, 1, lastColumn - headers.length).clearContent();
  }
  if (lastRow > 1) {
    sheet.getRange(2, 1, lastRow - 1, lastColumn).clearContent();
  }
  sheet.setFrozenRows(1);
}

function applyRowUpdates_(sheet, updates, columnCount) {
  if (!updates || !updates.length) return;
  updates.sort(function(a, b) {
    return a.row - b.row;
  });
  updates.forEach(function(item) {
    sheet.getRange(item.row, 1, 1, columnCount).setValues([item.values]);
  });
}

function appendRows_(sheet, rows, columnCount) {
  if (!rows || !rows.length) return;
  const startRow = Math.max(sheet.getLastRow(), 1) + 1;
  sheet.getRange(startRow, 1, rows.length, columnCount).setValues(rows);
}

function cleanupUnusedSheets_() {
  const ss = SpreadsheetApp.openById(SPREADSHEET_ID);
  const reserved = Object.keys(MASTER_SHEETS).map(function(key) {
    return MASTER_SHEETS[key].name;
  }).concat(SOURCE_SHEETS);
  const deleted = [];

  ss.getSheets().forEach(function(sheet) {
    const name = sheet.getName();
    if (reserved.indexOf(name) !== -1) return;
    ss.deleteSheet(sheet);
    deleted.push(name);
  });

  return deleted;
}

function json_(payload) {
  return ContentService
    .createTextOutput(JSON.stringify(payload))
    .setMimeType(ContentService.MimeType.JSON);
}
