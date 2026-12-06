# @otplib/otp

The unified TOTP and HOTP API from `otplib`, with no default plugins. You pass the crypto and Base32 plugins yourself, so only the plugins you choose are installed and loaded.

`otplib` is this package plus default plugins: `@otplib/plugin-crypto-noble` and `@otplib/plugin-base32-scure`. Use `@otplib/otp` when you need to control which crypto implementation is in your dependency tree, for example to keep every cryptographic operation in Node.js's OpenSSL. See [FIPS 140 Environments](https://otplib.yeojz.dev/guide/security#fips-140-environments).

## Installation

```bash
npm install @otplib/otp @otplib/plugin-crypto-node @otplib/plugin-base32-scure
pnpm install @otplib/otp @otplib/plugin-crypto-node @otplib/plugin-base32-scure
yarn add @otplib/otp @otplib/plugin-crypto-node @otplib/plugin-base32-scure
```

Pick the plugins for your runtime. See [Crypto & Base32 Plugins](https://otplib.yeojz.dev/guide/plugins).

## Usage

### Functional API

```typescript
import { generateSecret, generate, verify } from "@otplib/otp";
import { crypto } from "@otplib/plugin-crypto-node";
import { base32 } from "@otplib/plugin-base32-scure";

const secret = generateSecret({ crypto, base32 });

const token = await generate({ secret, crypto, base32 });
const result = await verify({ secret, token, crypto, base32 });
console.log(result.valid); // true

// HOTP
const hotp = await generate({ secret, crypto, base32, strategy: "hotp", counter: 0 });
```

### Class API

The `OTP` class takes the plugins once, in its constructor:

```typescript
import { OTP } from "@otplib/otp";
import { crypto } from "@otplib/plugin-crypto-node";
import { base32 } from "@otplib/plugin-base32-scure";

const otp = new OTP({ crypto, base32 });

const secret = otp.generateSecret();
const token = await otp.generate({ secret });
const result = await otp.verify({ secret, token });
```

Leaving out either plugin is a type error. In plain JavaScript, `new OTP()` without a plugin throws `CryptoPluginMissingError` or `Base32PluginMissingError`.

## Differences from `otplib`

- `crypto` and `base32` are required everywhere `otplib` makes them optional.
- No browser global bundle. Use an ES module build instead.
- The plugin classes (`NobleCryptoPlugin`, `ScureBase32Plugin`) are not re-exported. Import plugins from their own packages.

Everything else, including options, defaults for algorithm, digits and period, guardrails, hooks and errors, is the same.

## Documentation

Full documentation is available at [otplib.yeojz.dev](https://otplib.yeojz.dev).

## License

[MIT](./LICENSE)
