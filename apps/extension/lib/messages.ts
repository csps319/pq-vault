export type Request =
  | { type: "status" }
  | { type: "create"; password: string };

export type Response =
  | { ok: true; state: "no-vault" | "locked" | "unlocked" }
  | { ok: false; error: string };