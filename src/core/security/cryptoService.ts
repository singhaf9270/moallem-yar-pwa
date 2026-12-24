import { db, incrementChangeCounter } from '../db/database';
import type { EncryptedField } from '../types/core';

const SECURITY_META_KEY = 'nationalIdSecurity';
const PBKDF2_ITERATIONS = 210_000;
const VERIFIER_PLAINTEXT = 'moallem-yar-vault-v1';

// Web Crypto expects an ArrayBuffer-backed BufferSource. Copying also avoids
// passing a possibly SharedArrayBuffer-backed typed array from newer TS libs.
function toArrayBuffer(bytes: Uint8Array): ArrayBuffer {
  const buffer = new ArrayBuffer(bytes.byteLength);
  new Uint8Array(buffer).set(bytes);
  return buffer;
}

export interface NationalIdSecurityMeta {
  version: 1;
  salt: string;
  verifierIv: string;
  verifierCiphertext: string;
  updatedAt: number;
}

export interface EncryptedBackupEnvelope {
  app: 'moallem-yar';
  encrypted: true;
  schemaVersion: 1;
  kdf: 'PBKDF2';
  iterations: number;
  cipher: 'AES-GCM';
  salt: string;
  iv: string;
  ciphertext: string;
  exportedAt: number;
  exportedJalali: string;
}

// کلید مشتق‌شده فقط در حافظه موقت (RAM) نشست جاری نگهداری می‌شود
let sessionKey: CryptoKey | null = null;

function bytesToBase64(bytes: Uint8Array): string {
  let binary = '';
  for (let i = 0; i < bytes.length; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary);
}

function base64ToBytes(b64: string): Uint8Array {
  const binary = atob(b64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes;
}

export function isCryptoSupported(): boolean {
  return typeof crypto !== 'undefined' && Boolean(crypto.subtle);
}

async function deriveAesKey(
  password: string,
  saltBytes: Uint8Array,
  iterations = PBKDF2_ITERATIONS
): Promise<CryptoKey> {
  if (!isCryptoSupported()) {
    throw new Error('مرورگر شما از Web Crypto API پشتیبانی نمی‌کند.');
  }
  const encoder = new TextEncoder();
  const keyMaterial = await crypto.subtle.importKey(
    'raw',
    encoder.encode(password),
    'PBKDF2',
    false,
    ['deriveKey']
  );

  return crypto.subtle.deriveKey(
    {
      name: 'PBKDF2',
      salt: toArrayBuffer(saltBytes),
      iterations,
      hash: 'SHA-256',
    },
    keyMaterial,
    { name: 'AES-GCM', length: 256 },
    false,
    ['encrypt', 'decrypt']
  );
}

async function encryptWithKey(key: CryptoKey, plaintext: string): Promise<{ iv: string; ciphertext: string }> {
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const encoded = new TextEncoder().encode(plaintext);
  const encrypted = await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, key, encoded);
  return {
    iv: bytesToBase64(iv),
    ciphertext: bytesToBase64(new Uint8Array(encrypted)),
  };
}

async function decryptWithKey(key: CryptoKey, ivB64: string, ciphertextB64: string): Promise<string> {
  const iv = base64ToBytes(ivB64);
  const ciphertext = base64ToBytes(ciphertextB64);
  const decrypted = await crypto.subtle.decrypt(
    { name: 'AES-GCM', iv: toArrayBuffer(iv) },
    key,
    toArrayBuffer(ciphertext)
  );
  return new TextDecoder().decode(decrypted);
}

export async function getSecurityMeta(): Promise<NationalIdSecurityMeta | null> {
  const rec = await db.appSettings.get(SECURITY_META_KEY);
  const val = rec?.value as NationalIdSecurityMeta | undefined;
  if (!val || !val.salt || !val.verifierIv || !val.verifierCiphertext) return null;
  return val;
}

export async function isVaultConfigured(): Promise<boolean> {
  return Boolean(await getSecurityMeta());
}

export function isVaultUnlocked(): boolean {
  return sessionKey !== null;
}

export function lockVault(): void {
  sessionKey = null;
}

/**
 * مهاجرت امن کدهای ملی متنی قبلی به فرمت رمزنگاری‌شده بدون حذف هیچ داده دیگری
 */
export async function migrateLegacyNationalIds(): Promise<number> {
  if (!sessionKey) return 0;
  const allStudents = await db.students.toArray();
  const legacyStudents = allStudents.filter(
    (s) => typeof s.nationalId === 'string' && s.nationalId.trim().length > 0
  );
  if (legacyStudents.length === 0) return 0;

  const now = Date.now();
  const updated = await Promise.all(
    legacyStudents.map(async (stu) => {
      const encrypted = await encryptNationalId(stu.nationalId!.trim());
      const copy = { ...stu, nationalIdEncrypted: encrypted, updatedAt: now };
      delete copy.nationalId;
      return copy;
    })
  );

  await db.students.bulkPut(updated);
  await incrementChangeCounter();
  return updated.length;
}

export async function setupVaultPassword(password: string): Promise<{ migratedCount: number }> {
  if (password.trim().length < 4) {
    throw new Error('گذرواژه باید حداقل ۴ کاراکتر باشد.');
  }
  const salt = crypto.getRandomValues(new Uint8Array(16));
  const key = await deriveAesKey(password, salt);
  const verifier = await encryptWithKey(key, VERIFIER_PLAINTEXT);

  const meta: NationalIdSecurityMeta = {
    version: 1,
    salt: bytesToBase64(salt),
    verifierIv: verifier.iv,
    verifierCiphertext: verifier.ciphertext,
    updatedAt: Date.now(),
  };

  await db.appSettings.put({
    key: SECURITY_META_KEY,
    value: meta,
    updatedAt: meta.updatedAt,
  });

  sessionKey = key;
  const migratedCount = await migrateLegacyNationalIds();
  await incrementChangeCounter();
  return { migratedCount };
}

export async function unlockVault(password: string): Promise<boolean> {
  const meta = await getSecurityMeta();
  if (!meta) return false;
  try {
    const key = await deriveAesKey(password, base64ToBytes(meta.salt));
    const check = await decryptWithKey(key, meta.verifierIv, meta.verifierCiphertext);
    if (check !== VERIFIER_PLAINTEXT) return false;
    sessionKey = key;
    await migrateLegacyNationalIds();
    return true;
  } catch {
    return false;
  }
}

export async function encryptNationalId(plainNationalId: string): Promise<EncryptedField> {
  if (!sessionKey) {
    throw new Error('گاوصندوق کد ملی قفل است. ابتدا گذرواژه را وارد کنید.');
  }
  const { iv, ciphertext } = await encryptWithKey(sessionKey, plainNationalId.trim());
  return { v: 1, iv, ciphertext };
}

export async function decryptNationalId(encrypted: EncryptedField): Promise<string> {
  if (!sessionKey) {
    throw new Error('گاوصندوق کد ملی قفل است.');
  }
  return decryptWithKey(sessionKey, encrypted.iv, encrypted.ciphertext);
}

/**
 * بازنشانی در صورت فراموشی گذرواژه: فقط کدهای ملی رمزنگاری‌شده و کلید امنیتی پاک می‌شوند
 */
export async function resetVaultAndClearNationalIds(): Promise<void> {
  sessionKey = null;
  const now = Date.now();
  await db.transaction('rw', [db.students, db.appSettings], async () => {
    const students = await db.students.toArray();
    const cleaned = students
      .filter((s) => s.nationalId || s.nationalIdEncrypted)
      .map((s) => {
        const copy = { ...s, updatedAt: now };
        delete copy.nationalId;
        delete copy.nationalIdEncrypted;
        return copy;
      });
    if (cleaned.length > 0) {
      await db.students.bulkPut(cleaned);
    }
    await db.appSettings.delete(SECURITY_META_KEY);
  });
  await incrementChangeCounter();
}

export async function encryptBackupText(
  jsonText: string,
  password: string,
  exportedAt: number,
  exportedJalali: string
): Promise<EncryptedBackupEnvelope> {
  if (password.trim().length < 4) {
    throw new Error('گذرواژه فایل پشتیبان باید حداقل ۴ کاراکتر باشد.');
  }
  const salt = crypto.getRandomValues(new Uint8Array(16));
  const key = await deriveAesKey(password, salt, PBKDF2_ITERATIONS);
  const { iv, ciphertext } = await encryptWithKey(key, jsonText);

  return {
    app: 'moallem-yar',
    encrypted: true,
    schemaVersion: 1,
    kdf: 'PBKDF2',
    iterations: PBKDF2_ITERATIONS,
    cipher: 'AES-GCM',
    salt: bytesToBase64(salt),
    iv,
    ciphertext,
    exportedAt,
    exportedJalali,
  };
}

export async function decryptBackupEnvelope(
  envelope: EncryptedBackupEnvelope,
  password: string
): Promise<string> {
  const key = await deriveAesKey(
    password,
    base64ToBytes(envelope.salt),
    envelope.iterations || PBKDF2_ITERATIONS
  );
  try {
    return await decryptWithKey(key, envelope.iv, envelope.ciphertext);
  } catch {
    throw new Error('گذرواژه واردشده اشتباه است یا فایل پشتیبان آسیب دیده است.');
  }
}
