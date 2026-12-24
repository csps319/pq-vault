import { encrypt, decrypt } from "./aead";
import { deriveKey, generateSalt, DEFAULT_KDF_PARAMS, KEY_LENGTH, type KdfParams } from "./kdf";

export interface WrappedKey {
  nonce: Uint8Array<ArrayBuffer>;
  ciphertext: Uint8Array<ArrayBuffer>;
}

export interface VaultHeader {
  salt: Uint8Array<ArrayBuffer>;
  kdf: KdfParams;
  wrappedVaultKey: WrappedKey;
}

async function importVaultKey(bytes: Uint8Array<ArrayBuffer>): Promise<CryptoKey> {
  return crypto.subtle.importKey("raw", bytes, "AES-GCM", false, ["encrypt", "decrypt"]);
}

export async function createVault(
  password: string,
  kdf: KdfParams = DEFAULT_KDF_PARAMS,
): Promise<{ header: VaultHeader; vaultKey: CryptoKey }> {
  const salt = generateSalt();
  const masterKey = await deriveKey(password, salt, kdf);
  const vaultKeyBytes = crypto.getRandomValues(new Uint8Array(KEY_LENGTH));
  try {
    const wrappedVaultKey = await encrypt(masterKey, vaultKeyBytes);
    const vaultKey = await importVaultKey(vaultKeyBytes);
    return { header: { salt, kdf, wrappedVaultKey }, vaultKey };
  } finally {
    vaultKeyBytes.fill(0);
  }
}

async function unwrapVaultKeyBytes(password: string, header: VaultHeader): Promise<Uint8Array<ArrayBuffer>> {
  const masterKey = await deriveKey(password, header.salt, header.kdf);
  try {
    return await decrypt(masterKey, header.wrappedVaultKey.nonce, header.wrappedVaultKey.ciphertext);
  } catch {
    throw new Error("Wrong password");
  }
}

export async function unlockVault(password: string, header: VaultHeader): Promise<CryptoKey> {
  const vaultKeyBytes = await unwrapVaultKeyBytes(password, header);
  try {
    return await importVaultKey(vaultKeyBytes);
  } finally {
    vaultKeyBytes.fill(0);
  }
}

export async function changePassword(
  oldPassword: string,
  newPassword: string,
  header: VaultHeader,
  kdf: KdfParams = header.kdf,
): Promise<VaultHeader> {
  const vaultKeyBytes = await unwrapVaultKeyBytes(oldPassword, header);
  try {
    const salt = generateSalt();
    const newMasterKey = await deriveKey(newPassword, salt, kdf);
    const wrappedVaultKey = await encrypt(newMasterKey, vaultKeyBytes);
    return { salt, kdf, wrappedVaultKey };
  } finally {
    vaultKeyBytes.fill(0);
  }
}