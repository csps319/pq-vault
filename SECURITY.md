# Security Policy

pq-vault is a password manager, so we take security reports seriously and welcome
good-faith research.

## Supported versions
Only the latest version published on the Chrome Web Store receives security fixes.

## Reporting a vulnerability
Please report vulnerabilities privately using GitHub's
[private vulnerability reporting](https://github.com/csps319/pq-vault/security/advisories/new).
Do not open a public issue, pull request or discussion about a vulnerability.

Please include:
- a description of the vulnerability and where it is
- steps to reproduce it
- the affected version (from the Chrome Web Store) or commit
- the impact you believe it has

## What to expect
This project is maintained by one developer, so these are good-faith targets:
- **Acknowledgement:** within 7 days of your report
- **Initial assessment:** within 14 days
- **Updates:** at least every 14 days until the issue is resolved
- **Fix target:** critical issues as quickly as possible (aiming for 30 days);
  other issues within 90 days
- **Credit:** with your permission, we will credit you in the release notes

## Scope
**In scope:**
- The official pq-vault extension as published on the Chrome Web Store
- Review of the source code in this repository
- The vault file format and cryptographic design (see project documentation)
- The pq-vault license server, once it is publicly launched

**Out of scope:**
- Google Drive, Google accounts, or any other third-party service
- Third-party websites, even when the extension fills logins on them
- Social engineering, phishing, or physical attacks
- Denial-of-service or high-volume automated testing
- Reports from automated scanners without a demonstrated, reproducible impact
- Issues that require a device that is already compromised (for example, malware
  already running on the user's computer)

## Ground rules
- Only test with your own accounts and test data. Never use real passwords.
- Never access, modify or delete anyone else's data or vault. If you encounter
  someone else's data, stop, do not keep it, and report it to us.
- Do not use any credentials or secrets you discover, other than to show the issue exists.
- Give us reasonable time to fix the issue before public disclosure: 90 days from your
  report, or when a fix is released, whichever comes first. We may agree on a different
  timeline together.

## Research permission
This code is not open source. All rights are reserved (see LICENSE.md). For the purpose of
good-faith security research under this policy only, you may:
- review the source code in this repository, and
- test the official pq-vault extension installed from the Chrome Web Store.

You may not build, run, copy, modify or distribute this source code, or use it commercially.

## Safe harbor
We will consider your security research to be authorized if you make a good faith effort to
comply with this policy during your security research. If your activities violate certain
restrictions in our license (LICENSE.md), we will waive those restrictions for the limited
purpose of allowing security research.

---
Safe harbor language adapted from the [disclose.io](https://disclose.io) Simple Safe Harbor
template (CC0-1.0).