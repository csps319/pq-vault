import { describe, it, expect } from "vitest";
import * as fc from "fast-check";
import { serializeVaultFile, parseVaultFile, VaultFormatError, type VaultFile } from "./format";

const rand = (n: number) => crypto.getRandomValues(new Uint8Array(n));
const sample = (): VaultFile => ({
  header: {
    salt: rand(16),
    kdf: { memoryKiB: 64 * 1024, iterations: 3, parallelism: 1 },
    wrappedVaultKey: { nonce: rand(12), ciphertext: rand(48) },
  },
  lockedVault: { nonce: rand(12), ciphertext: rand(200) },
});
const edit = (file: VaultFile, change: (d: any) => void) => {
  const d = JSON.parse(serializeVaultFile(file));
  change(d);
  return JSON.stringify(d);
};

describe("vault file format", () => {
  it("round-trips", () => {
    const file = sample();
    expect(parseVaultFile(serializeVaultFile(file))).toEqual(file);
  });

  it("rejects non-JSON", () => {
    expect(() => parseVaultFile("hello")).toThrow(VaultFormatError);
  });

  it("rejects an unknown version", () => {
    expect(() => parseVaultFile(edit(sample(), (d) => (d.version = 2)))).toThrow("Unsupported vault version");
  });

  it("rejects weakened Argon2id settings", () => {
    expect(() => parseVaultFile(edit(sample(), (d) => (d.kdf.memoryKiB = 1)))).toThrow("out of range");
  });

  it("rejects huge Argon2id memory", () => {
    expect(() => parseVaultFile(edit(sample(), (d) => (d.kdf.memoryKiB = 99_999_999)))).toThrow("out of range");
  });

  it("rejects a salt with the wrong length", () => {
    expect(() => parseVaultFile(edit(sample(), (d) => (d.salt = "AAAA")))).toThrow("salt has the wrong length");
  });

  it("rejects a missing vault", () => {
    expect(() => parseVaultFile(edit(sample(), (d) => delete d.vault))).toThrow("vault is missing");
  });

  it("rejects invalid base64", () => {
    expect(() => parseVaultFile(edit(sample(), (d) => (d.salt = "!!!")))).toThrow("Invalid base64");
  });

  it("fuzz: random text only ever throws VaultFormatError", () => {
    fc.assert(
      fc.property(fc.string(), (s) => {
        try { parseVaultFile(s); } catch (e) { return e instanceof VaultFormatError; }
        return true;
      }),
      { numRuns: 2000 },
    );
  });

  it("fuzz: random JSON only ever throws VaultFormatError", () => {
    fc.assert(
      fc.property(fc.jsonValue(), (v) => {
        try { parseVaultFile(JSON.stringify(v)); } catch (e) { return e instanceof VaultFormatError; }
        return true;
      }),
      { numRuns: 2000 },
    );
  });
});