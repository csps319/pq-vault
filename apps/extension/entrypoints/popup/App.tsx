import { useEffect, useState } from "react";
import CreateVault from "./CreateVault";
import type { Request, Response } from "@/lib/messages";

type State = "loading" | "no-vault" | "locked" | "unlocked" | "error";

function App() {
  const [state, setState] = useState<State>("loading");

  async function refresh() {
    const request: Request = { type: "status" };
    const response: Response = await browser.runtime.sendMessage(request);
    setState(response.ok ? response.state : "error");
  }

  useEffect(() => {
    refresh();
  }, []);

  return (
    <main style={{ padding: 16, width: 320, fontFamily: "system-ui" }}>
      <h1 style={{ fontSize: 20, margin: 0 }}>pq-vault</h1>
      {state === "loading" && <p>Loading...</p>}
      {state === "no-vault" && <CreateVault onCreated={refresh} />}
      {state === "locked" && <p>Vault locked 🔒 (unlock screen coming in part 3)</p>}
      {state === "unlocked" && <p>Vault unlocked (vault screens coming in part 4)</p>}
      {state === "error" && <p>Something went wrong. Try reopening the popup.</p>}
    </main>
  );
}

export default App;