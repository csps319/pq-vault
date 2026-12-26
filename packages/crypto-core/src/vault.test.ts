import { describe, it, expect } from "vitest";
import { createVaultFile, unlockVaultFile, saveVaultFile, newLoginItem, openVault, emptyVault } from "./vault";
import { changePassword } from "./envelope";
import { encrypt } from "./aead";
import { serializeVaultFile, parseVaultFile } from "./format";
import type { KdfParams } from "./kdf";

const FAST: KdfParams = { memoryKiB: 19 * 1024, iterations: 2, parallelism: 1 };
const gmail = () => newLoginItem({ name: "Gmail", urls: ["https://mail.google.com"], username: "me@gmail.com", password: "pass123" });

describe("vault", () => {
  it("saves a login and gets it back after unlocking", async () => {
    const created = await createVaultFile("sunset-river-42", FAST);
    const vault = { ...created.vault, items: [gmail()] };
    const text = await saveVaultFile(created.header, created.vaultKey, vault);
    const unlocked = await unlockVaultFile("sunset-river-42", text);
    expect(unlocked.vault.items).toHaveLength(1);
    expect(unlocked.vault.items[0]!.username).toBe("me@gmail.com");
  });

  it("increases the revision on every save", async () => {
    const created = await createVaultFile("sunset-river-42", FAST);
    const text1 = await saveVaultFile(created.header, created.vaultKey, created.vault);
    const v1 = (await unlockVaultFile("sunset-river-42", text1)).vault;
    const text2 = await saveVaultFile(created.header, created.vaultKey, v1);
    const v2 = (await unlockVaultFile("sunset-river-42", text2)).vault;
    expect(v1.revision).toBe(1);
    expect(v2.revision).toBe(2);
  });

  it("the saved file never contains the password in plain text", async () => {
    const created = await createVaultFile("sunset-river-42", FAST);
    const text = await saveVaultFile(created.header, created.vaultKey, { ...created.vault, items: [gmail()] });
    expect(text).not.toContain("pass123");
    expect(text).not.toContain("me@gmail.com");
    expect(text).not.toContain("sunset-river-42");
  });

  it("rejects the wrong password", async () => {
    const { text } = await createVaultFile("sunset-river-42", FAST);
    await expect(unlockVaultFile("sunset-river-41", text)).rejects.toThrow("Wrong password");
  });

  it("rejects a tampered vault body", async () => {
    const { text } = await createVaultFile("sunset-river-42", FAST);
    const file = parseVaultFile(text);
    const tampered = file.lockedVault.ciphertext.slice();
    tampered[0] = tampered[0]! ^ 1;
    const badText = serializeVaultFile({ ...file, lockedVault: { ...file.lockedVault, ciphertext: tampered } });
    await expect(unlockVaultFile("sunset-river-42", badText)).rejects.toThrow("Vault damaged or tampered");
  });

  it("rejects decrypted content that is not a valid vault", async () => {
    const { vaultKey } = await createVaultFile("sunset-river-42", FAST);
    const locked = await encrypt(vaultKey, new TextEncoder().encode('{"hello":"world"}'));
    await expect(openVault(vaultKey, locked)).rejects.toThrow("Vault damaged or tampered");
  });

  it("still opens after changing the master password", async () => {
    const created = await createVaultFile("sunset-river-42", FAST);
    const text = await saveVaultFile(created.header, created.vaultKey, { ...created.vault, items: [gmail()] });
    const file = parseVaultFile(text);
    const newHeader = await changePassword("sunset-river-42", "ocean-pine-77", file.header);
    const newText = serializeVaultFile({ header: newHeader, lockedVault: file.lockedVault });
    const unlocked = await unlockVaultFile("ocean-pine-77", newText);
    expect(unlocked.vault.items[0]!.name).toBe("Gmail");
    await expect(unlockVaultFile("sunset-river-42", newText)).rejects.toThrow("Wrong password");
  });

  it("gives every login a unique id", () => {
    expect(gmail().id).not.toBe(gmail().id);
    expect(emptyVault().items).toEqual([]);
  });
});