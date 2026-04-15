import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const CONFIG_PATH = path.join(ROOT, "config.js");
const DATA_PATH = path.join(ROOT, "backend", "data", "students.json");

function loadConfig() {
  const raw = fs.readFileSync(CONFIG_PATH, "utf8");
  const apiBaseUrlMatch = raw.match(/apiBaseUrl:\s*"([^"]+)"/);
  if (!apiBaseUrlMatch) {
    throw new Error("apiBaseUrl tidak ditemukan di app/config.js");
  }
  return { apiBaseUrl: apiBaseUrlMatch[1] };
}

function loadStudents() {
  const students = JSON.parse(fs.readFileSync(DATA_PATH, "utf8"));
  if (!Array.isArray(students) || !students.length) {
    throw new Error("Dataset students.json kosong.");
  }
  return students;
}

async function getJson(url) {
  return withRetry(async () => {
    const response = await fetch(url, { redirect: "follow" });
    const json = await response.json();
    if (!json.ok) {
      throw new Error(json.message || `Request gagal: ${url}`);
    }
    return json;
  }, `GET ${url}`);
}

async function postJson(url, payload) {
  return withRetry(async () => {
    const response = await fetch(url, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
      redirect: "follow"
    });
    const json = await response.json();
    if (!json.ok) {
      throw new Error(json.message || `Request gagal: ${payload.action}`);
    }
    return json;
  }, `POST ${payload.action}`);
}

function chunk(items, size) {
  const chunks = [];
  for (let index = 0; index < items.length; index += size) {
    chunks.push(items.slice(index, index + size));
  }
  return chunks;
}

function summarizeBySheet(students) {
  const counts = new Map();
  students.forEach((student) => {
    const key = student.sourceSheet || "Manual Entry";
    counts.set(key, (counts.get(key) || 0) + 1);
  });
  return Object.fromEntries([...counts.entries()].sort((a, b) => a[0].localeCompare(b[0])));
}

async function withRetry(task, label, maxAttempts = 5) {
  let lastError;
  for (let attempt = 1; attempt <= maxAttempts; attempt += 1) {
    try {
      return await task();
    } catch (error) {
      lastError = error;
      if (attempt === maxAttempts) break;
      const delay = attempt * 1500;
      console.warn(`${label} gagal pada percobaan ${attempt}, retry ${delay}ms`);
      await new Promise((resolve) => setTimeout(resolve, delay));
    }
  }
  throw lastError;
}

async function inspect(apiBaseUrl) {
  const bootstrap = await getJson(`${apiBaseUrl}?action=bootstrap`);
  const students = Array.isArray(bootstrap.data?.students) ? bootstrap.data.students : [];
  const logs = Array.isArray(bootstrap.data?.logs) ? bootstrap.data.logs : [];
  const uniqueNim = new Set(students.map((student) => student.nim).filter(Boolean)).size;
  console.log(
    JSON.stringify(
      {
        studentCount: students.length,
        uniqueNim,
        logCount: logs.length,
        sourceSheets: summarizeBySheet(students)
      },
      null,
      2
    )
  );
}

async function purgeByLogStudentIds(apiBaseUrl, logs) {
  const ids = [...new Set(logs.map((item) => String(item.studentId || "").trim()).filter(Boolean))];
  if (!ids.length) {
    return { attempted: 0 };
  }

  const groups = chunk(ids, 8);
  let processed = 0;

  for (const group of groups) {
    await Promise.all(
      group.map((id) =>
        postJson(apiBaseUrl, {
          action: "delete",
          type: "students",
          id,
          sourceSheet: "",
          studentName: "",
          actor: { fullName: "Sinkronisasi Sistem", role: "system" }
        })
      )
    );
    processed += group.length;
    if (processed % 100 < group.length || processed === ids.length) {
      console.log(`Purging legacy rows: ${processed}/${ids.length}`);
    }
  }

  return { attempted: ids.length };
}

async function uploadStudents(apiBaseUrl, students) {
  const groups = chunk(students, 10);
  for (const [index, records] of groups.entries()) {
    await postJson(apiBaseUrl, {
      action: "bulkupsert",
      type: "students",
      records,
      actor: { fullName: "Sinkronisasi Excel MANJ", role: "system" }
    });
    console.log(`Uploading clean dataset: ${index + 1}/${groups.length}`);
  }
}

async function uploadOnly(apiBaseUrl) {
  const cleanStudents = loadStudents();
  await uploadStudents(apiBaseUrl, cleanStudents);
  const after = await getJson(`${apiBaseUrl}?action=bootstrap`);
  const afterStudents = Array.isArray(after.data?.students) ? after.data.students : [];
  const uniqueNim = new Set(afterStudents.map((student) => student.nim).filter(Boolean)).size;
  console.log(
    JSON.stringify(
      {
        stage: "upload-only",
        studentCount: afterStudents.length,
        uniqueNim,
        sourceSheets: summarizeBySheet(afterStudents)
      },
      null,
      2
    )
  );
}

async function sync(apiBaseUrl) {
  const cleanStudents = loadStudents();
  const before = await getJson(`${apiBaseUrl}?action=bootstrap`);
  const beforeLogs = Array.isArray(before.data?.logs) ? before.data.logs : [];

  console.log(
    JSON.stringify(
      {
        stage: "before",
        studentCount: Array.isArray(before.data?.students) ? before.data.students.length : 0,
        logCount: beforeLogs.length
      },
      null,
      2
    )
  );

  let resetMode = "legacy-purge";
  try {
    await postJson(apiBaseUrl, {
      action: "resetstudents",
      clearLogs: true
    });
    resetMode = "resetstudents";
    console.log(JSON.stringify({ stage: "reset-complete", mode: resetMode }, null, 2));
  } catch (error) {
    const purged = await purgeByLogStudentIds(apiBaseUrl, beforeLogs);
    console.log(
      JSON.stringify({ stage: "purge-complete", mode: resetMode, purgedIds: purged.attempted }, null, 2)
    );
  }

  await uploadStudents(apiBaseUrl, cleanStudents);

  const after = await getJson(`${apiBaseUrl}?action=bootstrap`);
  const afterStudents = Array.isArray(after.data?.students) ? after.data.students : [];
  const uniqueNim = new Set(afterStudents.map((student) => student.nim).filter(Boolean)).size;

  console.log(
    JSON.stringify(
      {
        stage: "after",
        studentCount: afterStudents.length,
        uniqueNim,
        sourceSheets: summarizeBySheet(afterStudents)
      },
      null,
      2
    )
  );
}

const { apiBaseUrl } = loadConfig();
const command = process.argv[2] || "inspect";

if (command === "inspect") {
  await inspect(apiBaseUrl);
} else if (command === "sync") {
  await sync(apiBaseUrl);
} else if (command === "upload") {
  await uploadOnly(apiBaseUrl);
} else {
  throw new Error(`Perintah tidak dikenal: ${command}`);
}
