import { describe, it, expect } from "vitest";
import { generateKey, encrypt, decrypt } from "./aead";

const text = (s: string) => new TextEncoder().encode(s);

describe("AES-GCM", () => {
  it("decrypts back to the original", async () => {
    const key = await generateKey();
    const original = text("my secret vault");
    const { nonce, ciphertext } = await encrypt(key, original);
    const result = await decrypt(key, nonce, ciphertext);
    expect(result).toEqual(original);
  });

  it("encrypts the same text differently each time", async () => {
    const key = await generateKey();
    const original = text("my secret vault");
    const a = await encrypt(key, original);
    const b = await encrypt(key, original);
    expect(a.nonce).not.toEqual(b.nonce);
    expect(a.ciphertext).not.toEqual(b.ciphertext);
  });

  it("fails to decrypt with the wrong key", async () => {
    const rightKey = await generateKey();
    const wrongKey = await generateKey();
    const { nonce, ciphertext } = await encrypt(rightKey, text("my secret vault"));
    await expect(decrypt(wrongKey, nonce, ciphertext)).rejects.toThrow();
  });

  it("fails if one byte of the ciphertext is changed", async () => {
    const key = await generateKey();
    const { nonce, ciphertext } = await encrypt(key, text("my secret vault"));
    const tampered = ciphertext.slice();
    tampered[0] = tampered[0]! ^ 1;
    await expect(decrypt(key, nonce, tampered)).rejects.toThrow();
  });

  it("fails to decrypt with the wrong nonce", async () => {
    const key = await generateKey();
    const { ciphertext } = await encrypt(key, text("my secret vault"));
    const wrongNonce = crypto.getRandomValues(new Uint8Array(12));
    await expect(decrypt(key, wrongNonce, ciphertext)).rejects.toThrow();
  });

  it("rejects a nonce with the wrong length", async () => {
    const key = await generateKey();
    const { ciphertext } = await encrypt(key, text("my secret vault"));
    await expect(decrypt(key, new Uint8Array(8), ciphertext)).rejects.toThrow("Invalid nonce");
  });

  it("round-trips empty text", async () => {
    const key = await generateKey();
    const original = text("");
    const { nonce, ciphertext } = await encrypt(key, original);
    const result = await decrypt(key, nonce, ciphertext);
    expect(result).toEqual(original);
  });
});