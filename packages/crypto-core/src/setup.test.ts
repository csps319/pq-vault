import { describe, it, expect } from "vitest";
import { NONCE_LENGTH } from "./index";

describe("setup", () => {
  it("WebCrypto is available", () => {
    expect(typeof crypto.subtle.encrypt).toBe("function");
  });

  it("random nonces are 12 bytes and differ", () => {
    const a = crypto.getRandomValues(new Uint8Array(NONCE_LENGTH));
    const b = crypto.getRandomValues(new Uint8Array(NONCE_LENGTH));
    expect(a.length).toBe(12);
    expect(a).not.toEqual(b);
  });
});