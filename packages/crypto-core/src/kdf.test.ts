import { describe, it, expect } from "vitest";
import { deriveKey, generateSalt, DEFAULT_KDF_PARAMS, type KdfParams } from "./kdf";
import { encrypt, decrypt } from "./aead";

const FAST: KdfParams = { memoryKiB: 1024, iterations: 1, parallelism: 1 };
const text = (s: string) => new TextEncoder().encode(s);

describe("deriveKey", () => {

    //Same password + salt -> same key, so unlocking works
  it("same password and salt give a key that decrypts", async () => {
        const salt = generateSalt();
        const k1 = await deriveKey("correct horse battery staple", salt, FAST);
        const k2 = await deriveKey("correct horse battery staple", salt, FAST);
        const { nonce, ciphertext } = await encrypt(k1, text("vault"));
        expect(await decrypt(k2, nonce, ciphertext)).toEqual(text("vault"));
  });
    //One letter different -> different key, so a wrong password fails
  it("wrong password cannot decrypt", async () => {
        const salt = generateSalt();
        const right = await deriveKey("correct horse battery staple", salt, FAST);
        const wrong = await deriveKey("correct horse battery stapler", salt, FAST);
        const { nonce, ciphertext } = await encrypt(right, text("vault"));
        await expect(decrypt(wrong, nonce, ciphertext)).rejects.toThrow();
  });
    // settings run without errors
  it("works with the real default settings", async () => {
        await deriveKey("correct horse battery staple", generateSalt(), DEFAULT_KDF_PARAMS);
  });
  
  //same password, DIFFERENT salt → cannot decrypt
    it("same password with a different salt cannot decrypt", async () => {
        const keyA = await deriveKey("correct horse battery staple", generateSalt(), FAST);
        const keyB = await deriveKey("correct horse battery staple", generateSalt(), FAST);
        const { nonce, ciphertext } = await encrypt(keyA, text("vault"));
        await expect(decrypt(keyB, nonce, ciphertext)).rejects.toThrow();
  });

    //empty password → rejects with "Password must not be empty"
  it("rejects an empty password", async () => {
        await expect(deriveKey("", generateSalt(), FAST)).rejects.toThrow("Password must not be empty");
  });

  //8-byte salt → rejects with "Invalid salt"
  it("rejects a salt with the wrong length", async () => {
        await expect(deriveKey("correct horse battery staple", new Uint8Array(8), FAST)).rejects.toThrow("Invalid salt");
  });

});