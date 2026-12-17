# Threat Model: pq-vault (v1)

## Assumptions
- The user's computer and Chrome are not compromised (no malware). See [SECURITY.md](../SECURITY.md).
- Google, HIBP and the Chrome Web Store behave as documented.

## Data-flow diagrams

### Level 0
![Level 0 data-flow diagram](0-DFD.drawio.png)

### Level 1
![Level 1 data-flow diagram](1-DFD.drawio.png)

## Trust boundaries
| ID | Boundary | What crosses it |
|---|---|---|
| TB1 | Website <-> content script | Login form fields + page URL (in); username + password filled into the form (out) |
| TB2 | Background <-> Google (sign-in + Drive) | Sign-in request and token; encrypted vault file + token (out); encrypted vault file (in) |
| TB3 | Background <-> Have I Been Pwned | First 5 characters of a password hash (out); list of matching hash endings (in) |
| TB4 | User <-> popup | Master password and new logins (in); vault list, generated passwords and alerts (out) |
| TB5 | Content script <-> background | Page domain + request for logins, new logins to save (in); matching username + password for that domain only (out) |

## STRIDE threats
| ID | Element / flow | STRIDE | Threat | Risk | Mitigation |
|---|---|---|---|---|---|
| T1 | Background -> content script (TB5) | I | A malicious page tricks the content script into requesting passwords for a different site, and reads them when they're filled | High | Background decides what to send based on the tab's real URL from Chrome, not what the content script claims; only sends passwords for an exact domain match; only fills after a user click |
| T2 | User -> popup (TB4) | S | Someone else uses the user's computer while the vault is unlocked and autofills or views saved logins | Medium | Auto-lock after inactivity, and lock when the computer locks or Chrome closes. Re-authentication with a PIN or biometrics for sensitive actions |
| T3 | Background <-> HIBP (TB3) | D | HIBP is down, slow or blocked, so breach checks can't run, and users might wrongly assume their passwords are safe | Low | Clearly show "breach check unavailable, try again later" instead of "safe"; use a timeout so the extension never hangs; the vault keeps working normally without HIBP; retry later |
| T4 | Website -> content script (TB1) | T | The page alters or switches the URL the extension relies on (a redirect mid-autofill, or a hidden iframe from another site), so credentials get filled into the wrong site | High | Get the URL from Chrome's own tab information, never from the page itself; re-check the site right before filling; cancel the fill if the page navigates; never fill inside iframes from a different site |
| T5 | Background <-> Google Drive (TB2) | D | Google Drive is unavailable or blocked, so the vault can't sync between devices | Low | The vault keeps working from the local encrypted copy; changes sync when Drive is back; show a clear "not synced" status |
| T6 | Google Drive: vault file (TB2) | I | Google, or someone who hacks Google or the user's Google account, gets a copy of the vault file | High | The file is always encrypted (AES-256-GCM with a key from Argon2id), so it's unreadable without the master password; strong master password required |
| T7 | Google Drive: vault file (TB2) | T | Someone edits or replaces the vault file in Drive, e.g. to plant a fake login or roll back to an old version | Medium | AES-GCM detects any change and refuses to open a modified file |
| T8 | Website -> content script (TB1) | S | A look-alike site (e.g. `paypa1.com` or `paypal.com.evil.net`) pretends to be a real site so the extension autofills the real site's password | High | Match on the exact registered domain, never "close enough"; use the public suffix list so `paypal.com.evil.net` doesn't count as `paypal.com` |
| T9 | Popup: displaying saved login names and websites | E | Text saved from a malicious website contains a script that runs inside the popup, giving the website the extension's powers | High | Display all saved text as plain text; strict Content Security Policy blocking inline and remote scripts; CodeQL and Semgrep scan every PR for XSS patterns |
| T10 | Session memory: decrypted vault and keys | I | The decrypted vault or keys stay in memory after the user locks the vault and could be read later | Medium | On lock, overwrite key byte arrays and drop all references to the decrypted vault; keep decrypted data only in Chrome's memory-only session storage so it's never on disk; auto-lock after inactivity |
| T11 | User <- popup: clipboard | I | A copied password stays in the clipboard, where other apps, clipboard history or another person can read it later | Low | Automatically clear the clipboard about 30 seconds after copying (only if it still holds the copied password) |
| T12 | Build pipeline: npm dependencies and GitHub Actions | T | A hijacked npm package or GitHub Action injects malicious code into the extension during the build | High | Actions pinned to commit SHAs; pnpm 7-day minimum release age, trust policy and registry-only sub-dependencies; Dependabot with a 7-day cooldown; CodeQL, Semgrep and Gitleaks on every PR; all changes go through protected PRs |

## Accepted risks
- **Weak master password + stolen vault file (T6):** There is no Secret Key by default, to keep the extension convenient. If a user picks a weak master password and their Google account is compromised, the vault file could be cracked offline. Reduced by strong Argon2id settings, a password strength meter, and a prompt to turn on Google 2FA.
- **Compromised device:** Malware on the user's computer or in Chrome is out of scope (see Assumptions). No browser extension can fully protect against this.
- **Memory wiping (T10):** JavaScript can't guarantee that memory is cleared immediately, because the browser decides when old data is actually removed. Keys are overwritten and references dropped on lock, which reduces but doesn't eliminate this.
- **Third-party availability (T3, T5):** HIBP and Google Drive are outside our control. The extension degrades gracefully when they're unavailable.
