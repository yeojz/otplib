# Security Best Practices

Guidelines for securely implementing OTP-based authentication with otplib.

## Secret Generation

Always use cryptographically secure random number generation. `otplib`'s `generateSecret` uses a CSPRNG (Cryptographically Secure Pseudo-Random Number Generator) internally.

```typescript
// UNSAFE: Predictable values
const secret = "AAAAAAAAAAAAAAAA";
const secret = "user123secret";

// UNSAFE: Weak random sources
const secret = Math.random().toString(36);
const secret = Date.now().toString();
```

## Token Verification

### Constant-Time Comparison

`otplib` uses constant-time comparison internally to prevent timing attacks.

```typescript
// UNSAFE: Vulnerable to timing attacks
if (generatedToken === userToken) {
  // ...
}
```

### Rate Limiting

This library does not implement rate limiting and is focus on providing OTP functionality.
Do implement rate limiting in your application to prevent brute-force attacks.

### Replay Attack Prevention

otplib is a **stateless** library. It does not track which tokens have already been verified.

:::info HOTP

Always increment the counter after successful verification.
See the [Replay Protection (HOTP)](advanced-usage.md#replay-protection-hotp) guide for examples.

:::

:::info TOTP

Consider implementing stateful tracking in your application database or cache to prevent replay attacks.
Without this, a valid token can be reused multiple times within its validity window.
See the [Replay Protection](advanced-usage.md#replay-protection-totp) guide for implementation details and examples.

:::

## Other Common Vulnerabilities

### Secret Exposure in Logs

```typescript
// UNSAFE: Exposes secret in logs
console.log("Verifying token for secret:", secret);
```

### Large Verification Windows

```typescript
// UNSAFE: Large verification windows allow replay attacks
const result = await verify({ secret, token, epochTolerance: 300 });
```

```typescript
// SAFER: Small verification windows prevent replay attacks
const result = await verify({ secret, token, epochTolerance: 30 });
```

## FIPS 140 Environments

otplib is not a cryptographic module and is not FIPS 140 validated. What it can do is hand its cryptographic operations to Node.js's OpenSSL through [`@otplib/plugin-crypto-node`](./plugins.md#otplib-plugin-crypto-node). Whether those operations run inside a validated module depends on your Node.js build, its OpenSSL version and configuration, not on otplib.

You are responsible for confirming that the combination you run is covered by a current CMVP certificate. otplib has not verified any runtime and provider combination.

### Requirements

1. **Use `@otplib/totp` with the Node crypto plugin.** The main `otplib` package depends on `@otplib/plugin-crypto-noble`, which uses the pure JavaScript library `@noble/hashes`. That library has been [independently audited](https://github.com/paulmillr/noble-hashes#security), but it is not FIPS 140 validated. `otplib` installs and loads it even when you pass another crypto plugin. `@otplib/totp` has no default plugins, so you install only the ones you choose:

   ```bash
   npm install @otplib/totp @otplib/plugin-crypto-node @otplib/plugin-base32-scure
   ```

   ```typescript
   import { crypto } from "@otplib/plugin-crypto-node";
   import { base32 } from "@otplib/plugin-base32-scure";
   import { TOTP } from "@otplib/totp";

   const totp = new TOTP({ crypto, base32 });
   const secret = totp.generateSecret();

   // One timestamp for both calls, so they can't fall in different 30-second steps
   const epoch = Math.floor(Date.now() / 1000);
   const token = await totp.generate({ secret, epoch });
   const result = await totp.verify(token, { secret, epoch });
   ```

   For counter-based codes, use the `HOTP` class from `@otplib/hotp` with the same two plugins.

   If you stay on `otplib`, pass `crypto` from `@otplib/plugin-crypto-node` to every function call, or to the `OTP` constructor. That keeps the cryptography in OpenSSL, but `@otplib/plugin-crypto-noble` stays in your dependency tree.

2. **Load a FIPS provider into Node.js.** Node.js linked statically or dynamically with OpenSSL 3 can load a compatible FIPS provider at runtime, so you do not need a special Node.js build. Node.js does not ship the provider itself. In outline:

   - Install an OpenSSL 3 FIPS provider and run `openssl fipsinstall` to generate its `fipsmodule.cnf`.
   - Write an OpenSSL configuration file for Node.js that includes `fipsmodule.cnf`, activates the `fips` and `base` providers, and sets `default_properties = fips=yes`. Node.js reads the `nodejs_conf` section of this file.
   - Point Node.js at it with `OPENSSL_CONF` or `--openssl-config`, and set `OPENSSL_MODULES` to the directory that holds the provider module.
   - Start Node.js with `--enable-fips` or `--force-fips`. Both make Node.js exit if the `fips` provider fails its self-test.

   The [Node.js FIPS mode documentation](https://nodejs.org/api/crypto.html#fips-mode) has a complete example configuration.

3. **Check where HMAC is computed.** `@otplib/plugin-crypto-node` uses `createHmac()`, and which OpenSSL API that reaches depends on the Node.js version:

   - **Node.js 24.19.0 and later 24.x releases, and Node.js 26.4.0 and later,** use OpenSSL's provider-based `EVP_MAC` API on OpenSSL 3 ([nodejs/node#63942](https://github.com/nodejs/node/pull/63942)), so the HMAC is computed by the loaded provider.
   - **Node.js 24 before 24.19.0, Node.js 26 before 26.4.0, and Node.js 22 releases without a backport of that change,** use OpenSSL's legacy `HMAC_Init_ex` API. That API builds the HMAC in libcrypto, even when the digest it uses comes from the FIPS provider, so FIPS mode alone does not make the HMAC a provider operation.

   On any version, confirm with your OpenSSL vendor or assessor that the provider you deploy, and the way Node.js uses it, meets your requirements.

4. **Test the configuration at startup.** `getFips()` returns `1` when OpenSSL's default properties include `fips=yes`. It does not show that a FIPS provider is loaded, or that it is a validated build. A process can report `getFips() === 1` and still fail every HMAC with `ERR_OSSL_EVP_UNSUPPORTED`. Check both, using the algorithm you actually configure. `generateSecret()` returns a 20-byte secret, so if your secrets have a different length, test with one of that length instead:

   ```typescript
   import { getFips } from "node:crypto";
   import { crypto } from "@otplib/plugin-crypto-node";
   import { base32 } from "@otplib/plugin-base32-scure";
   import { TOTP } from "@otplib/totp";

   if (getFips() !== 1) {
     throw new Error("FIPS mode is not enabled");
   }

   // Fails fast if the provider cannot compute this HMAC
   const totp = new TOTP({ crypto, base32, algorithm: "sha1" });
   await totp.generate({ secret: totp.generateSecret() });
   ```

### Algorithm and Key Notes

- **SHA-1:** HMAC-SHA-1 is currently an approved FIPS algorithm, and it is the default because most authenticator apps expect it. NIST plans to retire SHA-1 by the end of 2030. If you control both ends, prefer `algorithm: "sha256"` or `"sha512"`.
- **Key length:** some FIPS provider configurations reject HMAC keys shorter than 112 bits (14 bytes). The default guardrail already requires secrets of at least 16 bytes. If you lower `MIN_SECRET_BYTES`, keep it at 14 or above.
- **Randomness:** `generateSecret` uses the crypto plugin's `randomBytes`. With the Node plugin, that is OpenSSL's random number generator. Whether it comes from the FIPS provider depends on your OpenSSL configuration.

## Further Reading

- [RFC 4226](https://tools.ietf.org/html/rfc4226) - HOTP Algorithm
- [RFC 6238](https://tools.ietf.org/html/rfc6238) - TOTP Algorithm
- [OWASP Authentication Cheat Sheet](https://cheatsheetseries.owasp.org/cheatsheets/Authentication_Cheat_Sheet.html)
- [NIST Digital Identity Guidelines](https://pages.nist.gov/800-63-3/)
