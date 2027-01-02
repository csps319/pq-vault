import { useState } from "react";
import { checkStrength, MIN_LENGTH } from "@/lib/strength";
import type { Request, Response } from "@/lib/messages";

const LABELS = ["Very weak", "Weak", "Fair", "Strong", "Very strong"];
const COLOURS = ["#d32f2f", "#f57c00", "#fbc02d", "#388e3c", "#1b5e20"];

interface Props {
  onCreated: () => void;
}

export default function CreateVault({ onCreated }: Props) {
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [understood, setUnderstood] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const strength = checkStrength(password);
  const matches = password.length > 0 && password === confirm;
  const canCreate = strength.acceptable && matches && understood && !busy;

  async function create() {
    setBusy(true);
    setError(null);
    const request: Request = { type: "create", password };
    const response: Response = await browser.runtime.sendMessage(request);
    setPassword("");
    setConfirm("");
    setBusy(false);
    if (response.ok) {
      onCreated();
    } else {
      setError(response.error);
    }
  }

  return (
    <div>
      <h2 style={{ fontSize: 16 }}>Create your vault</h2>

      <label>
        Master password
        <input type="password" value={password} onChange={(e) => setPassword(e.target.value)} autoComplete="new-password" style={{ width: "100%" }} />
      </label>

      {password.length > 0 && (
        <div aria-live="polite">
          <div style={{ display: "flex", gap: 4, margin: "6px 0" }}>
            {[0, 1, 2, 3, 4].map((i) => (
              <div key={i} style={{ flex: 1, height: 6, borderRadius: 3, background: i <= strength.score ? COLOURS[strength.score] : "#ddd" }} />
            ))}
          </div>
          <div>{LABELS[strength.score]}</div>
          {password.length < MIN_LENGTH && <div>Use at least {MIN_LENGTH} characters.</div>}
          {strength.warning && <div>{strength.warning}</div>}
          {strength.suggestions.map((s) => (
            <div key={s}>{s}</div>
          ))}
        </div>
      )}

      <label>
        Confirm master password
        <input type="password" value={confirm} onChange={(e) => setConfirm(e.target.value)} autoComplete="new-password" style={{ width: "100%" }} />
      </label>
      {confirm.length > 0 && !matches && <div>Passwords don't match.</div>}

      <label style={{ display: "block", margin: "8px 0" }}>
        <input type="checkbox" checked={understood} onChange={(e) => setUnderstood(e.target.checked)} /> I understand my master password can't be recovered if I forget it.
      </label>

      <button onClick={create} disabled={!canCreate} style={{ width: "100%", padding: 8 }}>
        {busy ? "Creating..." : "Create vault"}
      </button>
      {error && <div role="alert">{error}</div>}
    </div>
  );
}