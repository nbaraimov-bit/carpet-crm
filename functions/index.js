import { Buffer } from "node:buffer";
import { createHash, createHmac, timingSafeEqual } from "node:crypto";
import argon2 from "argon2";
import { initializeApp } from "firebase-admin/app";
import { FieldValue, getFirestore } from "firebase-admin/firestore";
import { defineSecret } from "firebase-functions/params";
import { HttpsError, onCall } from "firebase-functions/v2/https";
import { onDocumentWritten } from "firebase-functions/v2/firestore";

initializeApp();
const db = getFirestore();
const botToken = defineSecret("TELEGRAM_BOT_TOKEN");
const tempPasswordKey = defineSecret("TEMP_PASSWORD_HMAC_KEY");
const HASH_OPTIONS = { type: argon2.argon2id, memoryCost: 65536, timeCost: 3, parallelism: 1 };
const PASSWORD_FUNCTION_OPTIONS = { memory: "1GiB", maxInstances: 4, concurrency: 10, enforceAppCheck: false };

const normalizePhone = (value) => String(value || "").replace(/\D/g, "");
const cleanWorker = (id, data) => ({
  firebaseId: id,
  name: data.name || "",
  phone: data.phone || "",
  telegramId: data.telegramId || null,
  role: data.role || "worker",
  approved: data.approved === true,
  status: data.status || "",
  mustChangePassword: data.mustChangePassword === true,
});

async function findWorkerByPhone(phone) {
  const normalized = normalizePhone(phone);
  if (normalized.length < 7) throw new HttpsError("invalid-argument", "Telefon raqamini tekshiring.");
  const snapshot = await db.collection("workers").get();
  const matches = snapshot.docs.filter((worker) => normalizePhone(worker.get("phone")) === normalized);
  if (matches.length !== 1) return null;
  return matches[0];
}

async function consumeLoginAttempt(phone, ip) {
  const ref = loginAttemptRef(phone, ip);
  const now = Date.now();
  const windowMs = 15 * 60 * 1000;
  return db.runTransaction(async (transaction) => {
    const snapshot = await transaction.get(ref);
    const previous = snapshot.exists ? snapshot.data() : {};
    if (Number(previous.lockedUntil || 0) > now) return false;
    const freshWindow = !previous.windowStartedAt || now - previous.windowStartedAt >= windowMs;
    const attempts = freshWindow ? 1 : Number(previous.attempts || 0) + 1;
    const lockedUntil = attempts >= 5 ? now + windowMs : 0;
    transaction.set(ref, { attempts, windowStartedAt: freshWindow ? now : previous.windowStartedAt, lockedUntil });
    return !lockedUntil;
  });
}

function loginAttemptRef(phone, ip) {
  const key = createHash("sha256").update(`${normalizePhone(phone)}:${ip || "unknown"}`).digest("hex");
  return db.collection("workerLoginAttempts").doc(key);
}

async function clearLoginAttempts(phone, ip) {
  await loginAttemptRef(phone, ip).delete();
}

function parseTelegramInitData(initData, token) {
  const values = new URLSearchParams(typeof initData === "string" ? initData : "");
  const suppliedHash = values.get("hash");
  const authDate = Number(values.get("auth_date"));
  const userText = values.get("user");
  const entries = [...values.entries()].filter(([key]) => key !== "hash").sort(([first], [second]) => first < second ? -1 : first > second ? 1 : 0);
  const checkString = entries.map(([key, value]) => `${key}=${value}`).join("\n");
  const secretKey = createHmac("sha256", "WebAppData").update(token).digest();
  const expectedHash = createHmac("sha256", secretKey).update(checkString).digest("hex");
  const actual = Buffer.from(suppliedHash || "", "hex");
  const expected = Buffer.from(expectedHash, "hex");
  if (actual.length !== expected.length || !timingSafeEqual(actual, expected) || !authDate || Math.abs(Date.now() / 1000 - authDate) > 86400 || !userText) return null;
  try { return JSON.parse(userText); } catch { return null; }
}

/* Authenticates Telegram Web App identity before accepting registration data. */
export const submitWorkerRequest = onCall({ secrets: [botToken], enforceAppCheck: false }, async (request) => {
  const { name, phone, initData } = request.data || {};
  const cleanName = String(name || "").trim();
  if (cleanName.length < 2 || cleanName.length > 80) throw new HttpsError("invalid-argument", "Ismni tekshiring.");
  const normalizedPhone = normalizePhone(phone);
  if (normalizedPhone.length < 7 || normalizedPhone.length > 15) throw new HttpsError("invalid-argument", "Telefon raqamini tekshiring.");
  const telegramUser = parseTelegramInitData(initData, botToken.value());
  if (!telegramUser?.id) throw new HttpsError("permission-denied", "Ro‘yxatdan o‘tish Telegram ichida ochilganda ishlaydi.");
  const workers = await db.collection("workers").get();
  if (workers.docs.some((worker) => normalizePhone(worker.get("phone")) === normalizedPhone)) {
    throw new HttpsError("already-exists", "Bu telefon raqami bilan xodim mavjud.");
  }
  const pending = await db.collection("workerRequests").get();
  if (pending.docs.some((item) => item.get("status") === "pending" && normalizePhone(item.get("phone")) === normalizedPhone)) {
    throw new HttpsError("already-exists", "Bu telefon raqami bo‘yicha so‘rov yuborilgan.");
  }
  const requestRef = await db.collection("workerRequests").add({
    name: cleanName,
    phone: String(phone).trim(),
    role: "worker",
    telegramId: String(telegramUser.id),
    status: "pending",
    createdAt: FieldValue.serverTimestamp(),
  });
  return { requestId: requestRef.id };
});

async function sendTelegramMessage(chatId, text, token) {
  const response = await fetch(`https://api.telegram.org/bot${token}/sendMessage`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ chat_id: String(chatId), text }),
  });
  if (!response.ok) throw new Error(`Telegram API returned ${response.status}`);
  const result = await response.json();
  if (!result.ok) throw new Error("Telegram did not accept the message.");
}

function makeTemporaryPassword(workerId, eventId, key) {
  const digest = createHmac("sha256", key).update(`${workerId}:${eventId}`).digest();
  return String(100000 + (digest.readUInt32BE(0) % 900000));
}

export const deliverTemporaryPassword = onDocumentWritten({
  document: "workerRequests/{requestId}",
  secrets: [botToken, tempPasswordKey],
  memory: "1GiB",
  maxInstances: 4,
  concurrency: 10,
  retry: true,
}, async (event) => {
  const beforeStatus = event.data?.before?.get("status");
  const request = event.data?.after?.data();
  if (!request || request.status !== "approved") return;
  const worker = await findWorkerByPhone(request.phone);
  if (!worker) return;
  const workerRef = worker.ref;
  let workerData = (await workerRef.get()).data();
  const isApproval = beforeStatus !== "approved";
  const isPasswordReset = beforeStatus === "approved" && Boolean(request.passwordResetAt);
  const isRetryOfSameIssuance = workerData?.passwordIssuanceId === event.id;
  if (!isApproval && !isPasswordReset && !isRetryOfSameIssuance) return;
  if (!workerData?.telegramId) {
    await workerRef.update({ passwordDeliveryStatus: "missing-telegram-id" });
    return;
  }

  const issuanceId = event.id;
  if (!isPasswordReset && workerData.passwordHash && workerData.passwordIssuanceId !== issuanceId) return;
  const temporaryPassword = makeTemporaryPassword(worker.id, issuanceId, tempPasswordKey.value());
  if (isPasswordReset || !workerData.passwordHash) {
    const passwordHash = await argon2.hash(temporaryPassword, HASH_OPTIONS);
    await workerRef.update({
      passwordHash,
      mustChangePassword: true,
      passwordIssuanceId: issuanceId,
      passwordDeliveryStatus: "sending",
    });
    workerData = (await workerRef.get()).data();
  }
  if (workerData.passwordIssuanceId !== issuanceId || workerData.passwordDeliveryStatus === "sent") return;

  try {
    await sendTelegramMessage(
      workerData.telegramId,
      `Kirish uchun parol: ${temporaryPassword}. Eslatma: Bu parol vaqtinchalik va uni profildan yangilab oling`,
      botToken.value(),
    );
    await workerRef.update({ passwordDeliveryStatus: "sent", passwordDeliveredAt: FieldValue.serverTimestamp() });
  } catch (error) {
    await workerRef.update({ passwordDeliveryStatus: "failed", passwordDeliveryError: String(error?.message || "Telegram xatosi").slice(0, 160) });
    throw error;
  }
});

export const verifyWorkerPassword = onCall(PASSWORD_FUNCTION_OPTIONS, async (request) => {
  const { phone, password } = request.data || {};
  if (typeof password !== "string" || password.length < 1 || password.length > 128) {
    throw new HttpsError("invalid-argument", "Telefon yoki parol noto‘g‘ri.");
  }

  const ip = request.rawRequest?.ip;
  const allowed = await consumeLoginAttempt(phone, ip);
  if (!allowed) throw new HttpsError("resource-exhausted", "Ko‘p urinish bo‘ldi. 15 daqiqadan keyin qayta urinib ko‘ring.");

  const worker = await findWorkerByPhone(phone);
  const data = worker?.data();
  const valid = data?.passwordHash ? await argon2.verify(data.passwordHash, password) : false;
  if (!worker || !valid || data?.approved === false || data?.status === "bloklangan") {
    throw new HttpsError("unauthenticated", "Telefon raqami yoki parol noto‘g‘ri.");
  }
  await clearLoginAttempts(phone, ip);
  return cleanWorker(worker.id, data);
});

export const changeWorkerPassword = onCall(PASSWORD_FUNCTION_OPTIONS, async (request) => {
  const { phone, currentPassword, newPassword } = request.data || {};
  if (typeof currentPassword !== "string" || typeof newPassword !== "string" || newPassword.length < 8 || newPassword.length > 128) {
    throw new HttpsError("invalid-argument", "Yangi parol kamida 8 ta belgidan iborat bo‘lsin.");
  }
  const ip = request.rawRequest?.ip;
  const allowed = await consumeLoginAttempt(phone, ip);
  if (!allowed) throw new HttpsError("resource-exhausted", "Ko‘p urinish bo‘ldi. 15 daqiqadan keyin qayta urinib ko‘ring.");
  const worker = await findWorkerByPhone(phone);
  const data = worker?.data();
  const valid = data?.passwordHash ? await argon2.verify(data.passwordHash, currentPassword) : false;
  if (!worker || !valid || data?.status === "bloklangan") throw new HttpsError("unauthenticated", "Joriy parol noto‘g‘ri.");
  await clearLoginAttempts(phone, ip);
  const passwordHash = await argon2.hash(newPassword, HASH_OPTIONS);
  await worker.ref.update({ passwordHash, mustChangePassword: false, passwordUpdatedAt: FieldValue.serverTimestamp() });
  return { ok: true };
});

export const initializeLegacyWorkerPassword = onCall({ ...PASSWORD_FUNCTION_OPTIONS, secrets: [botToken] }, async (request) => {
  const { phone, newPassword, initData } = request.data || {};
  if (typeof newPassword !== "string" || newPassword.length < 8 || newPassword.length > 128) {
    throw new HttpsError("invalid-argument", "Parol kamida 8 ta belgidan iborat bo‘lsin.");
  }
  const telegramUser = parseTelegramInitData(initData, botToken.value());
  if (!telegramUser?.id) throw new HttpsError("permission-denied", "Telegram tasdig‘ini tekshirib bo‘lmadi.");
  const worker = await findWorkerByPhone(phone);
  const data = worker?.data();
  if (!worker || Number(data.telegramId) !== Number(telegramUser.id) || data.passwordHash || data.status === "bloklangan") {
    throw new HttpsError("permission-denied", "Xodim ma’lumotlari mos kelmadi.");
  }
  const passwordHash = await argon2.hash(newPassword, HASH_OPTIONS);
  await worker.ref.update({ passwordHash, mustChangePassword: false, passwordUpdatedAt: FieldValue.serverTimestamp() });
  return cleanWorker(worker.id, { ...data, passwordHash, mustChangePassword: false });
});
