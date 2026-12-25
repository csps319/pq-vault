import { NONCE_LENGTH } from "./nonce";
import { SALT_LENGTH, type KdfParams } from "./kdf";
import type { VaultHeader, WrappedKey } from "./envelope";

export const FORMAT_NAME = "pq-vault";
export const FORMAT_VERSION = 1;
const TAG_LENGTH = 16;

export const KDF_LIMITS = {
  memoryKiB: { min: 19 * 1024, max: 1024 * 1024 },
  iterations: { min: 2, max: 10 },
  parallelism: { min: 1, max: 4 },
};

export interface VaultFile {
  header: VaultHeader;
  lockedVault: WrappedKey;
}

export class VaultFormatError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "VaultFormatError";
  }
}

export function toBase64(bytes: Uint8Array): string {
  let binary = "";
  for (const byte of bytes) binary += String.fromCharCode(byte);
  return btoa(binary);
}

export function fromBase64(text: string): Uint8Array<ArrayBuffer> {
  let binary: string;
  try {
    binary = atob(text);
  } catch {
    throw new VaultFormatError("Invalid base64");
  }
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
  return bytes;
}

export function serializeVaultFile(file: VaultFile): string {
  const { header, lockedVault } = file;
  return JSON.stringify({
    format: FORMAT_NAME,
    version: FORMAT_VERSION,
    kdf: { algorithm: "argon2id", ...header.kdf },
    salt: toBase64(header.salt),
    wrappedVaultKey: {
      nonce: toBase64(header.wrappedVaultKey.nonce),
      ciphertext: toBase64(header.wrappedVaultKey.ciphertext),
    },
    vault: {
      nonce: toBase64(lockedVault.nonce),
      ciphertext: toBase64(lockedVault.ciphertext),
    },
  });
}

function isObject(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function readBytes(value: unknown, field: string, length?: number, minLength = 0): Uint8Array<ArrayBuffer> {
  if (typeof value !== "string") throw new VaultFormatError(`${field} must be a string`);
  const bytes = fromBase64(value);
  if (length !== undefined && bytes.length !== length) throw new VaultFormatError(`${field} has the wrong length`);
  if (bytes.length < minLength) throw new VaultFormatError(`${field} is too short`);
  return bytes;
}

function readInt(value: unknown, field: string, limits: { min: number; max: number }): number {
  if (typeof value !== "number" || !Number.isInteger(value)) throw new VaultFormatError(`${field} must be a whole number`);
  if (value < limits.min || value > limits.max) throw new VaultFormatError(`${field} is out of range`);
  return value;
}

function readWrapped(value: unknown, field: string): WrappedKey {
  if (!isObject(value)) throw new VaultFormatError(`${field} is missing`);
  return {
    nonce: readBytes(value.nonce, `${field}.nonce`, NONCE_LENGTH),
    ciphertext: readBytes(value.ciphertext, `${field}.ciphertext`, undefined, TAG_LENGTH),
  };
}

export function parseVaultFile(text: string): VaultFile {
  let data: unknown;
  try {
    data = JSON.parse(text);
  } catch {
    throw new VaultFormatError("Not valid JSON");
  }
  if (!isObject(data)) throw new VaultFormatError("Not a vault file");
  if (data.format !== FORMAT_NAME) throw new VaultFormatError("Not a pq-vault file");
  if (data.version !== FORMAT_VERSION) throw new VaultFormatError("Unsupported vault version");
  if (!isObject(data.kdf) || data.kdf.algorithm !== "argon2id") throw new VaultFormatError("Unsupported key derivation");

  const kdf: KdfParams = {
    memoryKiB: readInt(data.kdf.memoryKiB, "kdf.memoryKiB", KDF_LIMITS.memoryKiB),
    iterations: readInt(data.kdf.iterations, "kdf.iterations", KDF_LIMITS.iterations),
    parallelism: readInt(data.kdf.parallelism, "kdf.parallelism", KDF_LIMITS.parallelism),
  };

  return {
    header: {
      salt: readBytes(data.salt, "salt", SALT_LENGTH),
      kdf,
      wrappedVaultKey: readWrapped(data.wrappedVaultKey, "wrappedVaultKey"),
    },
    lockedVault: readWrapped(data.vault, "vault"),
  };
}