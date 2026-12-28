import { describe, it, expect } from "vitest";
import { generateHybridKeyPair, hybridWrap, hybridUnwrap } from "./hybrid";

const vaultKeyBytes = () => crypto.getRandomValues(new Uint8Array(32));

describe("hybrid X25519 + ML-KEM-768 key wrap", () => {
  it("the recipient can unwrap the key", async () => {
    const recipient = generateHybridKeyPair();
    const key = vaultKeyBytes();
    const wrapped = await hybridWrap(recipient.publicKey, key);
    expect(await hybridUnwrap(recipient.secretKey, wrapped)).toEqual(key);
  });

  it("someone else cannot unwrap it", async () => {
    const recipient = generateHybridKeyPair();
    const stranger = generateHybridKeyPair();
    const wrapped = await hybridWrap(recipient.publicKey, vaultKeyBytes());
    await expect(hybridUnwrap(stranger.secretKey, wrapped)).rejects.toThrow("Cannot unwrap key");
  });

  it("fails if the KEM ciphertext is tampered with", async () => {
    const recipient = generateHybridKeyPair();
    const wrapped = await hybridWrap(recipient.publicKey, vaultKeyBytes());
    const kemCiphertext = wrapped.kemCiphertext.slice();
    kemCiphertext[0] = kemCiphertext[0]! ^ 1;
    await expect(hybridUnwrap(recipient.secretKey, { ...wrapped, kemCiphertext })).rejects.toThrow("Cannot unwrap key");
  });

  it("fails if the wrapped key is tampered with", async () => {
    const recipient = generateHybridKeyPair();
    const wrapped = await hybridWrap(recipient.publicKey, vaultKeyBytes());
    const ciphertext = wrapped.ciphertext.slice();
    ciphertext[0] = ciphertext[0]! ^ 1;
    await expect(hybridUnwrap(recipient.secretKey, { ...wrapped, ciphertext })).rejects.toThrow("Cannot unwrap key");
  });

  it("wrapping the same key twice looks different", async () => {
    const recipient = generateHybridKeyPair();
    const key = vaultKeyBytes();
    const a = await hybridWrap(recipient.publicKey, key);
    const b = await hybridWrap(recipient.publicKey, key);
    expect(a.kemCiphertext).not.toEqual(b.kemCiphertext);
    expect(a.ciphertext).not.toEqual(b.ciphertext);
  });

  it("uses post-quantum sized keys", () => {
    const { publicKey } = generateHybridKeyPair();
    expect(publicKey.length).toBe(1216);
  });
});