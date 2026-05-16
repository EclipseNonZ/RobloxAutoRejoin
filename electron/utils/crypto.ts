import crypto from 'crypto';
import { safeStorage } from 'electron';
import { Logger } from './logger';

const logger = new Logger('Crypto');

/**
 * Encrypts data using Electron's safeStorage (DPAPI on Windows).
 * Falls back to a local key-based AES-256-GCM if safeStorage is unavailable.
 */
export function encryptString(plaintext: string): Buffer {
  if (safeStorage.isEncryptionAvailable()) {
    return safeStorage.encryptString(plaintext);
  }
  logger.warn('safeStorage not available, using fallback AES encryption');
  return fallbackEncrypt(plaintext);
}

export function decryptString(encrypted: Buffer): string {
  if (safeStorage.isEncryptionAvailable()) {
    return safeStorage.decryptString(encrypted);
  }
  logger.warn('safeStorage not available, using fallback AES decryption');
  return fallbackDecrypt(encrypted);
}

// --- Fallback AES-256-GCM encryption ---

const ALGORITHM = 'aes-256-gcm';
const IV_LENGTH = 16;
const TAG_LENGTH = 16;
const SALT_LENGTH = 32;

function deriveKey(salt: Buffer): Buffer {
  // Derive key from machine-specific data
  const machineId = `${process.env.COMPUTERNAME || 'local'}-${process.env.USERNAME || 'user'}`;
  return crypto.pbkdf2Sync(machineId, salt, 100000, 32, 'sha512');
}

function fallbackEncrypt(plaintext: string): Buffer {
  const salt = crypto.randomBytes(SALT_LENGTH);
  const key = deriveKey(salt);
  const iv = crypto.randomBytes(IV_LENGTH);

  const cipher = crypto.createCipheriv(ALGORITHM, key, iv);
  const encrypted = Buffer.concat([cipher.update(plaintext, 'utf8'), cipher.final()]);
  const tag = cipher.getAuthTag();

  // Format: salt(32) + iv(16) + tag(16) + ciphertext
  return Buffer.concat([salt, iv, tag, encrypted]);
}

function fallbackDecrypt(data: Buffer): string {
  const salt = data.subarray(0, SALT_LENGTH);
  const iv = data.subarray(SALT_LENGTH, SALT_LENGTH + IV_LENGTH);
  const tag = data.subarray(SALT_LENGTH + IV_LENGTH, SALT_LENGTH + IV_LENGTH + TAG_LENGTH);
  const ciphertext = data.subarray(SALT_LENGTH + IV_LENGTH + TAG_LENGTH);

  const key = deriveKey(salt);
  const decipher = crypto.createDecipheriv(ALGORITHM, key, iv);
  decipher.setAuthTag(tag);

  return decipher.update(ciphertext) + decipher.final('utf8');
}
