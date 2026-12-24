import { describe, it, expect } from "vitest";
import { createVault, unlockVault, changePassword } from "./envelope";
import { encrypt, decrypt } from "./aead";
import type { KdfParams } from "./kdf";

const FAST: KdfParams = { memoryKiB: 1024, iterations: 1, parallelism: 1 };
const text = (s: string) => new TextEncoder().encode(s);

describe("envelope encryption", () => {
  it("unlocks with the right password and decrypts the vault", async () => {
    const { header, vaultKey } = await createVault("sunset-river-42", FAST);
    const locked = await encrypt(vaultKey, text("my logins"));
    const unlockedKey = await unlockVault("sunset-river-42", header);
    expect(await decrypt(unlockedKey, locked.nonce, locked.ciphertext)).toEqual(text("my logins"));
  });

  it("rejects the wrong password", async () => {
    const { header } = await createVault("sunset-river-42", FAST);
    await expect(unlockVault("sunset-river-41", header)).rejects.toThrow("Wrong password");
  });

  it("rejects a tampered wrapped vault key", async () => {
    const { header } = await createVault("sunset-river-42", FAST);
    const tampered = header.wrappedVaultKey.ciphertext.slice();
    tampered[0] = tampered[0]! ^ 1;
    const bad = { ...header, wrappedVaultKey: { ...header.wrappedVaultKey, ciphertext: tampered } };
    await expect(unlockVault("sunset-river-42", bad)).rejects.toThrow("Wrong password");
  });

  it("change password: new works, old fails, vault data unchanged", async () => {
    const { header, vaultKey } = await createVault("sunset-river-42", FAST);
    const locked = await encrypt(vaultKey, text("my logins"));
    const newHeader = await changePassword("sunset-river-42", "ocean-pine-77", header);
    await expect(unlockVault("sunset-river-42", newHeader)).rejects.toThrow("Wrong password");
    const k = await unlockVault("ocean-pine-77", newHeader);
    expect(await decrypt(k, locked.nonce, locked.ciphertext)).toEqual(text("my logins"));
    expect(newHeader.salt).not.toEqual(header.salt);
  });

  it("change password needs the correct old password", async () => {
    const { header } = await createVault("sunset-river-42", FAST);
    await expect(changePassword("nope", "ocean-pine-77", header)).rejects.toThrow("Wrong password");
  });

  it("two vaults with the same password get different salts and keys", async () => {
    const a = await createVault("sunset-river-42", FAST);
    const b = await createVault("sunset-river-42", FAST);
    expect(a.header.salt).not.toEqual(b.header.salt);
    const locked = await encrypt(a.vaultKey, text("x"));
    await expect(decrypt(b.vaultKey, locked.nonce, locked.ciphertext)).rejects.toThrow();
  });
});