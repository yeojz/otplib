# Getting Started with otplib

A guide to using `otplib` in your projects.

## Installation

::: info Runtime Compatibility
otplib works across Node.js, Bun, Deno, and browsers. See [Runtime Compatibility](./runtime-compatibility) for detailed information on platform-specific setup and plugin recommendations.
:::

### Install the Main Package (Recommended)

The main `otplib` package works across Node.js, browsers, and edge environments out of the box.

```bash
npm install otplib
```

### Install Individual Packages

For smaller bundle sizes or platform-specific optimizations, you can install individual modules:

```bash
# Core functionality
npm install @otplib/core @otplib/totp

# For Node.js
npm install @otplib/plugin-crypto-node

# For browsers
npm install @otplib/plugin-crypto-web

# For Base32 encoding
npm install @otplib/plugin-base32-scure

# For Error types and Core utilities
npm install @otplib/core
```

### Without Default Plugins

`otplib` installs `@otplib/plugin-crypto-noble` and `@otplib/plugin-base32-scure` as its defaults. To choose your own plugins and keep the defaults out of your dependency tree, install `@otplib/otp` instead. It has the same API, with `crypto` and `base32` required:

```bash
npm install @otplib/otp @otplib/plugin-crypto-node @otplib/plugin-base32-scure
```

```typescript
import { generateSecret, generate } from "@otplib/otp";
import { crypto } from "@otplib/plugin-crypto-node";
import { base32 } from "@otplib/plugin-base32-scure";

const secret = generateSecret({ crypto, base32 });
const token = await generate({ secret, crypto, base32 });
```

### CDN / Script Tag

For quick prototyping or environments without a bundler, use the IIFE build directly in the browser:

```html
<!-- unpkg -->
<script src="https://unpkg.com/otplib/dist/index.global.js"></script>

<!-- or jsdelivr -->
<script src="https://cdn.jsdelivr.net/npm/otplib/dist/index.global.js"></script>

<script>
  const { generateSecret, generate, verify } = otplib;

  const secret = generateSecret();
  generate({ secret }).then((token) => console.log("Token:", token));
</script>
```

The IIFE build bundles all dependencies into a single file and exposes everything under the `otplib` global.

## Quick Start

### Functional API (Recommended)

For tree-shaking support or purely functional programming:

#### TOTP (Time-Based OTP)

```typescript
import { generateSecret, generate, verify } from "otplib";

// Generate a secret
const secret = generateSecret();
console.log("Secret:", secret); // Base32-encoded secret

// Generate current token
const token = await generate({ secret });
console.log("Token:", token); // e.g., "123456"

// Verify a token
const result = await verify({ secret, token });
console.log("Valid:", result.valid); // true
// result.epoch is available here for TOTP
```

#### HOTP (HMAC-Based OTP)

```typescript
import { generate, verify } from "otplib";

const secret = "GEZDGNBVGY3TQOJQGEZDGNBVGY";

// Generate token for counter 0
const token = await generate({ secret, strategy: "hotp", counter: 0 });
console.log("Token at counter 0:", token);

// Verify token
const result = await verify({ secret, token, strategy: "hotp", counter: 0 });
console.log("Valid:", result.valid); // true
```

### Class API

The `OTP` class provides a unified interface for all OTP strategies:

```typescript
import { OTP } from "otplib";

// Create OTP instance with TOTP strategy (default)
const otp = new OTP({ strategy: "totp" });

// Generate a secret
const secret = otp.generateSecret();
console.log("Secret:", secret); // Base32-encoded secret

// Generate current token
const token = await otp.generate({ secret });
console.log("Token:", token); // e.g., "123456"

// Verify a token
const result = await otp.verify({ secret, token });
console.log("Valid:", result.valid); // true
```

### Synchronous (Non-Async) API

::: warning Web Crypto Incompatibility
The synchronous API is **not compatible** with `@otplib/plugin-crypto-web` because the Web Crypto API supports only async operations. It works with `@otplib/plugin-crypto-node` and `@otplib/plugin-crypto-noble`.
:::

If you are using a synchronous compatible plugin, you can use the synchronous methods:

```typescript
import { OTP } from "otplib";

const otp = new OTP({ strategy: "totp" });

// Generate token synchronously
const token = otp.generateSync({ secret });
console.log("Token:", token);

// Verify token synchronously
const result = otp.verifySync({ secret, token });
console.log("Valid:", result.valid);
```

## Configuration Options

### OTP Strategies

- **`totp`**: Time-based OTP (default) - Uses timestamp to generate tokens
- **`hotp`**: HMAC-based OTP - Uses a counter to generate tokens

::: warning Base32 Secrets
String secrets are treated as Base32-encoded by default.
If you are permanently using passphrases or other non-Base32 strings, you can either

- Ensure you convert your secrets to bytes (Uint8Array)
- OR use an alternative encoding plugin. See [Alternative encoding plugins](/guide/plugins.html#otplib-plugin-base32-alt)
:::

::: info Note on Google Authenticator vs RFC4648 (TOTP)

For the widest **Google Authenticator** compatibility, use:

- Algorithm: `sha1` (default)
- Digits: `6` (default)
- Period: `30` seconds (default)
- Secret: Base32 encoded, **unpadded**

Some authenticator versions ignore algorithm, digits, or period overrides, so
non-default values may not be honored.

**RFC 4648** specifies that Base32 should be padded. However, Google Authenticator and many other apps expect unpadded secrets. `otplib` defaults to `padding: false` in `generateSecret` and `generateURI` to ensure compatibility out of the box.
:::

### TOTP Options

::: info Minimum secret length
Secrets must be at least 16 bytes (128 bits) after decoding. If you need to work with shorter secrets (e.g. RFC test vectors or legacy authenticator secrets), see [Troubleshooting - SecretTooShortError](/guide/troubleshooting#secrettooshorterror).
:::

```typescript
const token = await generate({
  secret: "GEZDGNBVGY3TQOJQGEZDGNBVGY", // Base32-encoded secret (required)

  // Optional
  algorithm: "sha1", // 'sha1', 'sha256', or 'sha512'
  digits: 6, // 6, 7, or 8 digits
  period: 30, // Time step in seconds (default: 30)
  epoch: Date.now() / 1000, // Current Unix timestamp in seconds
});

// Verification with tolerance
const result = await verify({
  secret: "GEZDGNBVGY3TQOJQGEZDGNBVGY",
  token: "123456",
  epochTolerance: 30, // Accept tokens valid within ±30 seconds
});
```

### HOTP Options

```typescript
const token = await generate({
  secret: "GEZDGNBVGY3TQOJQGEZDGNBVGY", // Base32-encoded secret (required)
  counter: 0, // Counter value (required)

  // Optional
  algorithm: "sha1", // 'sha1', 'sha256', or 'sha512'
  digits: 6, // 6, 7, or 8 digits
});

// Verification with counter tolerance
const result = await verify({
  secret: "GEZDGNBVGY3TQOJQGEZDGNBVGY",
  token: "123456",
  strategy: "hotp",
  counter: 0,
  counterTolerance: 5, // Look-ahead: checks current + 5 future counters [0, 5]
  // counterTolerance: [5, 5], // Use tuple for symmetric window: ±5 counters
});
```

## Error Handling

otplib provides specific error types (requires `@otplib/core`):

```typescript
import { SecretTooShortError, TokenFormatError, CounterOverflowError } from "@otplib/core";

try {
  const result = await verify({ secret: "abc", token: "123456" });
} catch (error) {
  if (error instanceof SecretTooShortError) {
    console.error("Secret is too short (minimum 16 bytes)");
  } else if (error instanceof TokenFormatError) {
    console.error("Token must contain only digits");
  } else if (error instanceof CounterOverflowError) {
    console.error("Counter has exceeded maximum value");
  }
}
```

## Using QR Codes

Generate QR codes for authenticator apps:

```typescript
import { generateSecret, generateURI } from "otplib";
import QRCode from "qrcode"; // npm install qrcode

async function setupTwoFactor(userEmail: string) {
  // Generate a new secret
  const secret = generateSecret();

  // Create otpauth:// URI
  const uri = generateURI({
    issuer: "MyApp",
    label: userEmail,
    secret,
  });

  // Generate QR code as data URL
  const qrDataUrl = await QRCode.toDataURL(uri);

  return {
    secret, // Store securely in database
    qrDataUrl, // Send to frontend for display
    uri, // Alternative: manual entry
  };
}
```

## Utility Functions

### Get Remaining Time

```typescript
import { getRemainingTime } from "@otplib/totp";

// Seconds until current token expires
const remaining = getRemainingTime();
console.log(`Token expires in ${remaining}s`);

// With custom parameters
const remainingCustom = getRemainingTime(
  Math.floor(Date.now() / 1000), // current time
  30, // period in seconds
  0, // t0 (initial Unix time)
);
```

## Important Notes

### Common usage location for each function

The Quick Start snippets above show all functions inline so they're runnable end-to-end. In typical 2FA usage, they're commonly called from different places:

| Function         | When                       | Common Location |
| ---------------- | -------------------------- | --------------- |
| `generateSecret` | Enrollment (once per user) | Server          |
| `generateURI`    | Enrollment (once per user) | Server          |
| `generate`       | Verification (every login) | 2FA device      |
| `verify`         | Verification (every login) | Server          |

### Time Synchronization

TOTP depends on accurate time synchronization between client and server:

- Ensure servers use NTP for time synchronization
- Consider wider verification windows for mobile devices (which may have clock drift)
- Monitor for systematic time skew in your infrastructure

### Memory Safety

otplib handles secrets securely:

- Secrets are converted to `Uint8Array` for processing
- No string concatenation of secrets during HMAC computation
- Zero-copy operations where possible
- Secrets are not logged or exposed in error messages

## Next Steps

- [Runtime Compatibility](./runtime-compatibility) - Platform-specific setup and recommendations
- [Advanced Usage](./advanced-usage) - Security best practices and production considerations
- [Plugins](./plugins) - Custom backends and plugins
- [Hooks](./hooks) - Custom token encoding for non-standard OTP variants
- [API Reference](../api/) - Detailed API documentation
