import { useEffect, useState } from "react";
import type { Request, Response } from "@/lib/messages";

function send(message: Request): Promise<Response> {
  return browser.runtime.sendMessage(message);
}

function App() {
  const [status, setStatus] = useState("checking...");

  async function refresh() {
    const response = await send({ type: "status" });
    setStatus(response.ok ? response.state : `error: ${response.error}`);
  }

  async function createTestVault() {
    setStatus("creating (about half a second)...");
    const response = await send({ type: "create", password: "test-only-password-123" });
    setStatus(response.ok ? response.state : `error: ${response.error}`);
  }

  useEffect(() => {
    refresh();
  }, []);

  return (
    <main style={{ padding: 24, width: 280, fontFamily: "system-ui" }}>
      <h1 style={{ fontSize: 20, margin: 0 }}>pq-vault</h1>
      <p>Vault status: {status}</p>
      <button onClick={createTestVault} style={{ width: "100%", padding: 8 }}>
        Create test vault
      </button>
    </main>
  );
}

export default App;