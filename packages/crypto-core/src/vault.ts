import { encrypt, decrypt } from "./aead";
import { createVault, unlockVault, type VaultHeader, type WrappedKey } from "./envelope";
import { DEFAULT_KDF_PARAMS, type KdfParams } from "./kdf";
import { serializeVaultFile, parseVaultFile } from "./format";

export interface LoginItem {
  id: string;
  name: string;
  urls: string[];
  username: string;
  password: string;
  notes: string;
  createdAt: string;
  updatedAt: string;
}

export interface Vault {
  revision: number;
  items: LoginItem[];
}

export function emptyVault(): Vault {
  return { revision: 0, items: [] };
}

export function newLoginItem(fields: {
  name: string;
  urls: string[];
  username: string;
  password: string;
  notes?: string;
}): LoginItem {
  const now = new Date().toISOString();
  return {
    id: crypto.randomUUID(),
    name: fields.name,
    urls: fields.urls,
    username: fields.username,
    password: fields.password,
    notes: fields.notes ?? "",
    createdAt: now,
    updatedAt: now,
  };
}

function isString(value: unknown): value is string {
  return typeof value === "string";
}

function isLoginItem(value: unknown): value is LoginItem {
  if (typeof value !== "object" || value === null) return false;
  const item = value as Record<string, unknown>;
  return (
    isString(item.id) &&
    isString(item.name) &&
    Array.isArray(item.urls) &&
    item.urls.every(isString) &&
    isString(item.username) &&
    isString(item.password) &&
    isString(item.notes) &&
    isString(item.createdAt) &&
    isString(item.updatedAt)
  );
}

function isVault(value: unknown): value is Vault {
  if (typeof value !== "object" || value === null) return false;
  const vault = value as Record<string, unknown>;
  return (
    typeof vault.revision === "number" &&
    Number.isInteger(vault.revision) &&
    vault.revision >= 0 &&
    Array.isArray(vault.items) &&
    vault.items.every(isLoginItem)
  );
}

export async function lockVault(vaultKey: CryptoKey, vault: Vault): Promise<WrappedKey> {
  const bytes = new TextEncoder().encode(JSON.stringify(vault));
  try {
    return await encrypt(vaultKey, bytes);
  } finally {
    bytes.fill(0);
  }
}

export async function openVault(vaultKey: CryptoKey, locked: WrappedKey): Promise<Vault> {
  let bytes: Uint8Array<ArrayBuffer>;
  try {
    bytes = await decrypt(vaultKey, locked.nonce, locked.ciphertext);
  } catch {
    throw new Error("Vault damaged or tampered");
  }
  try {
    const data: unknown = JSON.parse(new TextDecoder().decode(bytes));
    if (!isVault(data)) throw new Error("bad shape");
    return data;
  } catch {
    throw new Error("Vault damaged or tampered");
  } finally {
    bytes.fill(0);
  }
}

export async function createVaultFile(
  password: string,
  kdf: KdfParams = DEFAULT_KDF_PARAMS,
): Promise<{ text: string; header: VaultHeader; vaultKey: CryptoKey; vault: Vault }> {
  const { header, vaultKey } = await createVault(password, kdf);
  const vault = emptyVault();
  const lockedVault = await lockVault(vaultKey, vault);
  return { text: serializeVaultFile({ header, lockedVault }), header, vaultKey, vault };
}

export async function unlockVaultFile(
  password: string,
  text: string,
): Promise<{ header: VaultHeader; vaultKey: CryptoKey; vault: Vault }> {
  const { header, lockedVault } = parseVaultFile(text);
  const vaultKey = await unlockVault(password, header);
  const vault = await openVault(vaultKey, lockedVault);
  return { header, vaultKey, vault };
}

export async function saveVaultFile(header: VaultHeader, vaultKey: CryptoKey, vault: Vault): Promise<string> {
  const next: Vault = { ...vault, revision: vault.revision + 1 };
  const lockedVault = await lockVault(vaultKey, next);
  return serializeVaultFile({ header, lockedVault });
}