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

otplib is not a cryptographic module and is not FIPS 140 validated. What it can do is hand every cryptographic operation to a module that is. On Node.js that module is OpenSSL's FIPS provider, reached through [`@otplib/plugin-crypto-node`](./plugins.md#otplib-plugin-crypto-node).

Whether your deployment meets FIPS 140 depends on your runtime and its configuration, not on otplib. You are responsible for confirming that the OpenSSL build and FIPS provider you run are covered by a current CMVP certificate.

### Requirements

1. **Use the Node crypto plugin.** The default plugin in `otplib`, `@otplib/plugin-crypto-noble`, is a pure JavaScript implementation and is not a validated module. Pass the Node plugin explicitly:

   ```typescript
   import { crypto } from "@otplib/plugin-crypto-node";
   import { generate, verify } from "otplib";

   const token = await generate({ secret, crypto });
   const result = await verify({ secret, token, crypto });
   ```

   With the class API, pass it once to the constructor (`new TOTP({ crypto })`).

2. **Run Node.js against a FIPS provider.** Official Node.js binaries do not ship OpenSSL's FIPS provider. You need a Node.js build linked against a FIPS-enabled OpenSSL 3, which some Linux distributions provide, with the provider configured in `openssl.cnf`. Then start Node with `--enable-fips` or `--force-fips`. See the [Node.js FIPS documentation](https://nodejs.org/api/crypto.html#fips-mode).

3. **Confirm FIPS mode in your own startup code.** Check this in your application rather than relying on a library to do it:

   ```typescript
   import { getFips } from "node:crypto";

   if (getFips() !== 1) {
     throw new Error("FIPS mode is not enabled");
   }
   ```

   `getFips()` only reports that a FIPS provider is active. It does not prove that the provider is a validated build.

### Algorithm and Key Notes

- **SHA-1:** HMAC-SHA-1 is currently an approved FIPS algorithm, and it is the default because most authenticator apps expect it. NIST plans to retire SHA-1 by the end of 2030. If you control both ends, prefer `algorithm: "sha256"` or `"sha512"`.
- **Key length:** some FIPS provider configurations reject HMAC keys shorter than 112 bits (14 bytes). The default guardrail already requires secrets of at least 16 bytes. If you lower `MIN_SECRET_BYTES`, keep it at 14 or above.
- **Randomness:** `generateSecret` uses the crypto plugin's `randomBytes`. With the Node plugin in FIPS mode, secrets come from the provider's approved random number generator.

## Further Reading

- [RFC 4226](https://tools.ietf.org/html/rfc4226) - HOTP Algorithm
- [RFC 6238](https://tools.ietf.org/html/rfc6238) - TOTP Algorithm
- [OWASP Authentication Cheat Sheet](https://cheatsheetseries.owasp.org/cheatsheets/Authentication_Cheat_Sheet.html)
- [NIST Digital Identity Guidelines](https://pages.nist.gov/800-63-3/)
