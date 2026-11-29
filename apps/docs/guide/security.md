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

1. **Use the Node crypto plugin.** The default plugin in `otplib`, `@otplib/plugin-crypto-noble`, is a pure JavaScript implementation and is not a validated module. Pass the Node plugin explicitly:

   ```typescript
   import { crypto } from "@otplib/plugin-crypto-node";
   import { generate, verify } from "otplib";

   const token = await generate({ secret, crypto });
   const result = await verify({ secret, token, crypto });
   ```

   With the class API, use `OTP`, which keeps the default Base32 plugin:

   ```typescript
   import { crypto } from "@otplib/plugin-crypto-node";
   import { OTP } from "otplib";

   const otp = new OTP({ crypto });
   const token = await otp.generate({ secret });
   ```

   `TOTP` and `HOTP` have no default Base32 plugin. To use them with a Base32 secret, pass both: `new TOTP({ crypto, base32 })`.

2. **Run Node.js against a FIPS provider.** Official Node.js binaries do not ship OpenSSL's FIPS provider. You need a Node.js build linked against a FIPS-enabled OpenSSL 3, which some Linux distributions provide, with the provider configured in `openssl.cnf`. Then start Node with `--enable-fips` or `--force-fips`. See the [Node.js FIPS documentation](https://nodejs.org/api/crypto.html#fips-mode).

3. **Check where HMAC is computed.** `@otplib/plugin-crypto-node` uses `createHmac()`. In Node.js 22 and 24, `createHmac()` goes through OpenSSL's legacy `HMAC_Init_ex` API. That API builds the HMAC in libcrypto, even when the digest it uses comes from the FIPS provider. So FIPS mode alone does not make the HMAC itself a FIPS provider operation. Confirm with your OpenSSL vendor or assessor whether this meets your requirements.

4. **Test the configuration at startup.** `getFips()` returns `1` when OpenSSL's default properties include `fips=yes`. It does not show that a FIPS provider is loaded, or that it is a validated build. A process can report `getFips() === 1` and still fail every HMAC with `ERR_OSSL_EVP_UNSUPPORTED`. Check both, using the algorithm and secret length you actually configure:

   ```typescript
   import { getFips } from "node:crypto";
   import { crypto } from "@otplib/plugin-crypto-node";
   import { generate, generateSecret } from "otplib";

   if (getFips() !== 1) {
     throw new Error("FIPS mode is not enabled");
   }

   // Fails fast if the provider cannot compute this HMAC
   await generate({
     secret: generateSecret({ crypto, length: 20 }),
     algorithm: "sha1",
     crypto,
   });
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
