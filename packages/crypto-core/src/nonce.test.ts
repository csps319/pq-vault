import { describe, it, expect } from "vitest";
import { isValidNonce } from "./index";

describe("isValidNonce", () => {
  it("accepts a 12-byte nonce", () => {
    const nonce = new Uint8Array(12);
    expect(isValidNonce(nonce)).toBe(true);
  });

  it("rejects a nonce that is too short", () => {
    const nonce = new Uint8Array(8)
    expect(isValidNonce(nonce)).toBe(false);
  });

  it("rejects an empty nonce", () => {
    const nonce = new Uint8Array(0)
    expect(isValidNonce(nonce)).toBe(false);
  });
});