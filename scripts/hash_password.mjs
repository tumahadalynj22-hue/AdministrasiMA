import crypto from "node:crypto";

const password = process.argv[2];

if (!password) {
  console.error("Gunakan: node app/scripts/hash_password.mjs 'PASSWORD_ANDA'");
  process.exit(1);
}

console.log(crypto.createHash("sha256").update(password).digest("hex"));
