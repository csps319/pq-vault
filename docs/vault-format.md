# Vault File Format: pq-vault (version 1)

This document describes how pq-vault stores a user's vault. The design follows Kerckhoffs's principle: everything here is public, and the only secret is the user's master password.

## Overview

A vault file is a JSON document with two parts:

- **Header:** everything needed to unlock the vault except the master password (salt, Argon2id settings and the locked vault key).
- **Body:** the user's logins, encrypted with the vault key.

```
master password + salt -> Argon2id -> master key
master key  -> AES-256-GCM decrypt -> vault key
vault key   -> AES-256-GCM decrypt -> vault contents (logins)
```

The master password, the master key and the unlocked vault key are never written to the file.

## File structure

```json
{
  "format": "pq-vault",
  "version": 1,
  "kdf": { "algorithm": "argon2id", "memoryKiB": 65536, "iterations": 3, "parallelism": 1 },
  "salt": "<base64>",
  "wrappedVaultKey": { "nonce": "<base64>", "ciphertext": "<base64>" },
  "vault": { "nonce": "<base64>", "ciphertext": "<base64>" }
}
```

| Field | Type | Description |
|---|---|---|
| `format` | string | Always `"pq-vault"` |
| `version` | integer | Format version. This document describes version `1` |
| `kdf.algorithm` | string | Always `"argon2id"` |
| `kdf.memoryKiB` | integer | Argon2id memory cost in KiB |
| `kdf.iterations` | integer | Argon2id time cost (number of passes) |
| `kdf.parallelism` | integer | Argon2id lanes |
| `salt` | base64 | 16 random bytes, unique per vault |
| `wrappedVaultKey.nonce` | base64 | 12-byte AES-GCM nonce used to lock the vault key |
| `wrappedVaultKey.ciphertext` | base64 | The vault key encrypted with the master key, with the 16-byte GCM tag appended |
| `vault.nonce` | base64 | 12-byte AES-GCM nonce used to lock the vault contents |
| `vault.ciphertext` | base64 | The vault contents encrypted with the vault key, with the 16-byte GCM tag appended |

All binary values use standard base64 encoding.

## Cryptography

### Key derivation (Argon2id)

The master key is derived from the master password and the salt with Argon2id, producing 32 bytes.

| Setting | Default | Allowed range when reading a file |
|---|---|---|
| `memoryKiB` | 65536 (64 MiB) | 19456 to 1048576 |
| `iterations` | 3 | 2 to 10 |
| `parallelism` | 1 | 1 to 4 |

The lower limits prevent weak settings being accepted. The upper limits prevent a file from demanding enough memory or time to freeze the extension.

The 32 derived bytes are imported as a non-extractable AES-256-GCM key, and the raw bytes are overwritten with zeros immediately afterwards.

### Encryption (AES-256-GCM)

All encryption uses AES-256-GCM through the browser's WebCrypto API.

- **Nonce:** 12 random bytes, generated fresh for every encryption and stored next to the ciphertext. A nonce is never reused with the same key.
- **Tag:** 16 bytes, appended to the end of the ciphertext. Decryption fails if the key, the nonce or any byte of the ciphertext is wrong.

### Envelope encryption

- The **vault key** is 32 random bytes, generated once when the vault is created.
- The vault key is encrypted with the master key and stored as `wrappedVaultKey`.
- The vault contents are encrypted with the vault key and stored as `vault`.

Changing the master password generates a new salt, derives a new master key and re-encrypts the same vault key. The vault body is not re-encrypted. Raw vault key bytes exist only briefly while being locked or imported, and are then overwritten with zeros. In use, the vault key is held as a non-extractable `CryptoKey`.

### Password checking

No password, password hash or verifier is stored. When unlocking, the master key derived from the entered password is used to decrypt `wrappedVaultKey`. If the GCM tag does not match, the password is reported as wrong.

## Vault contents

After decryption, the vault body is UTF-8 JSON:

```json
{
  "revision": 3,
  "items": [
    {
      "id": "6f1c2e8a-...",
      "name": "Gmail",
      "urls": ["https://mail.google.com"],
      "username": "you@gmail.com",
      "password": "...",
      "notes": "",
      "createdAt": "2026-12-26T03:00:00.000Z",
      "updatedAt": "2026-12-26T03:00:00.000Z"
    }
  ]
}
```

| Field | Type | Description |
|---|---|---|
| `revision` | integer ≥ 0 | Increases by 1 every time the vault is saved |
| `items` | array | Saved logins |
| `items[].id` | string | Random UUID |
| `items[].name` | string | Display name |
| `items[].urls` | array of strings | Sites the login belongs to |
| `items[].username` | string | Username or email |
| `items[].password` | string | Password |
| `items[].notes` | string | Free-text notes |
| `items[].createdAt` / `updatedAt` | string | ISO 8601 timestamps |

Every save re-encrypts the whole body with a fresh nonce, so two saves of identical contents produce different ciphertext.

## Reading a file

A vault file is treated as untrusted input. Parsing rejects the file, with a `VaultFormatError`, if any of the following apply:

- It is not valid JSON, or not a JSON object
- `format` is not `"pq-vault"`
- `version` is not a supported version
- `kdf.algorithm` is not `"argon2id"`, or any Argon2id setting is not a whole number within the allowed range
- Any base64 field is missing, not a string or not valid base64
- The salt is not 16 bytes, or a nonce is not 12 bytes
- A ciphertext is shorter than 16 bytes (the length of the tag alone)

After a file is parsed:

- If `wrappedVaultKey` cannot be decrypted, the result is "Wrong password".
- If `vault` cannot be decrypted, or the decrypted contents do not match the structure above, the result is "Vault damaged or tampered".

The parser is fuzz-tested with random text and random JSON to confirm it only ever produces a `VaultFormatError` and never crashes unexpectedly.

## Versioning

The `version` field identifies the format. Readers reject versions they do not support rather than attempting to read them. Any incompatible change to the file structure or the cryptography requires a new version number.

## Known limitations

- **Weak master passwords:** Argon2id makes guessing expensive, but a weak master password combined with a stolen vault file can still be cracked offline. The security of the vault depends on the strength of the master password.
- **Rollback:** an older, genuine copy of the vault file decrypts successfully. The `revision` counter allows a newer revision to be detected, but it does not by itself prevent an older file from being opened.
- **Header and body are not bound together:** each part is authenticated separately. Replacing the body with an older body encrypted under the same vault key will decrypt successfully, subject to the rollback note above.
- **Memory:** JavaScript cannot guarantee that memory is cleared immediately. Raw key bytes are overwritten and references are dropped, which reduces but does not eliminate this risk.
- **Device compromise:** malware on the user's computer or in the browser is out of scope.
