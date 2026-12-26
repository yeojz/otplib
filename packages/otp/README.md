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

// One timestamp for both calls, so they can't fall in different 30-second steps
const epoch = Math.floor(Date.now() / 1000);
const token = await generate({ secret, crypto, base32, epoch });
const result = await verify({ secret, token, crypto, base32, epoch });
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
const epoch = Math.floor(Date.now() / 1000);
const token = await otp.generate({ secret, epoch });
const result = await otp.verify({ secret, token, epoch });
console.log(result.valid); // true
```

Leaving out either plugin is a type error. In plain JavaScript, `new OTP()` without a plugin throws `CryptoPluginMissingError` or `Base32PluginMissingError`.

## Differences from `otplib`

If you are moving from `otplib`, these differences can change your imports or types:

- `crypto` and `base32` are required everywhere `otplib` makes them optional.
- Only the package root is exported. There are no `./functional` or `./class` subpaths, so import everything from `@otplib/otp`.
- No browser global bundle. Use an ES module build instead.
- The plugin classes (`NobleCryptoPlugin`, `ScureBase32Plugin`) are not re-exported. Import plugins from their own packages.
- `OTPPlugins` (both plugins required) is exported in place of `OTPAuthOptions` (both plugins optional).
- `VerifyResult` is the TOTP or HOTP result union that `verify` returns. `otplib`'s root export of the same name is the TOTP result only.

Everything else, including options, defaults for algorithm, digits and period, guardrails, hooks and errors, is the same.

## Documentation

Full documentation is available at [otplib.yeojz.dev](https://otplib.yeojz.dev).

## License

[MIT](./LICENSE)
