import { createVaultFile } from "@pm/crypto-core";
import type { Request, Response } from "@/lib/messages";

export default defineBackground(() => {
  browser.runtime.onMessage.addListener((message: Request, _sender, sendResponse: (r: Response) => void) => {
    handle(message).then(sendResponse, (e: unknown) => sendResponse({ ok: false, error: String(e) }));
    return true;
  });
});

async function handle(message: Request): Promise<Response> {
  switch (message.type) {
    case "status": {
      const stored = await browser.storage.local.get("vault");
      return { ok: true, state: stored.vault ? "locked" : "no-vault" };
    }
    case "create": {
      const existing = await browser.storage.local.get("vault");
      if (existing.vault) {
        return { ok: false, error: "A vault already exists" };
      }
      const { text } = await createVaultFile(message.password);
      await browser.storage.local.set({ vault: text });
      return { ok: true, state: "unlocked" };
    }
  }
}