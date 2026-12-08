import { useState } from "react";

type VaultState = "locked" | "unlocked";

function App() {
  const [state] = useState<VaultState>("locked");

  return (
    <main style={{ padding: 24, width: 280, fontFamily: "system-ui" }}>
      <h1 style={{ fontSize: 20, margin: 0 }}>pq-vault</h1>
      <p style={{ marginTop: 8 }}>
        {state === "locked" ? "Vault locked 🔒" : "Vault unlocked"}
      </p>
      <button disabled style={{ marginTop: 12, width: "100%", padding: 8 }}>
        Unlock
      </button>
    </main>
  );
}

export default App;