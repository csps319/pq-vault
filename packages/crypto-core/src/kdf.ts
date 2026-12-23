import { argon2id } from "hash-wasm";

export const SALT_LENGTH = 16;
export const KEY_LENGTH = 32;

export interface KdfParams {
  memoryKiB: number;
  iterations: number;
  parallelism: number;
}

export const DEFAULT_KDF_PARAMS: KdfParams = {
  memoryKiB: 64 * 1024,
  iterations: 3,
  parallelism: 1,
};

//random salt
export function generateSalt(): Uint8Array<ArrayBuffer> {
  return crypto.getRandomValues(new Uint8Array(SALT_LENGTH));
}

export async function deriveKey(
  password: string,
  salt: Uint8Array<ArrayBuffer>,
  params: KdfParams = DEFAULT_KDF_PARAMS,
): Promise<CryptoKey> {
  if (password.length === 0) {
    throw new Error("Password must not be empty");
  }
  if (salt.length !== SALT_LENGTH) {
    throw new Error("Invalid salt");
  }

  const output = await argon2id({
    password,
    salt,
    memorySize: params.memoryKiB,
    iterations: params.iterations,
    parallelism: params.parallelism,
    hashLength: KEY_LENGTH,
    outputType: "binary",
  });
  const raw = new Uint8Array(output);

  try {
    return await crypto.subtle.importKey("raw", raw, "AES-GCM", false, ["encrypt", "decrypt"]);
  } finally {
    raw.fill(0);
    output.fill(0);
  }
}