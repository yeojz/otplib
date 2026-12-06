/**
 * @otplib/otp tests for Node.js/Vitest
 *
 * Runs the shared suite with the plugins bound explicitly, then covers what
 * is specific to a package with no default plugins.
 */
import { describe, it, expect } from "vitest";
import {
  AlgorithmError as CoreAlgorithmError,
  AlgorithmUnsupportedError as CoreAlgorithmUnsupportedError,
  Base32PluginMissingError,
  CryptoPluginMissingError,
  HMACError as CoreHMACError,
} from "@otplib/core";
import { ScureBase32Plugin } from "@otplib/plugin-base32-scure";
import { NobleCryptoPlugin } from "@otplib/plugin-crypto-noble";
import { TEST_SECRET_GUARDRAILS, TEST_SECRET_HOTP_BASE32 } from "@repo/testing";

import {
  AlgorithmError,
  AlgorithmUnsupportedError,
  HMACError,
  OTP,
  TOTP,
  createGuardrails,
  generate,
  generateSecret,
  generateSync,
  generateURI,
  verify,
  verifySync,
} from "./index.js";
import { createOtplibTests } from "./index-test.ts";

import type { CryptoPlugin, Base32Plugin } from "./index.js";

const crypto = new NobleCryptoPlugin();
const base32 = new ScureBase32Plugin();

describe("error exports", () => {
  it("re-exports the relevant @otplib/core error constructors", () => {
    expect(AlgorithmError).toBe(CoreAlgorithmError);
    expect(AlgorithmUnsupportedError).toBe(CoreAlgorithmUnsupportedError);
    expect(HMACError).toBe(CoreHMACError);
  });
});

// The shared suite calls the API without plugins, so bind them here. Caller
// options are spread last, so a test that passes its own plugin still wins.
class BoundOTP extends OTP {
  constructor(options: Omit<ConstructorParameters<typeof OTP>[0], "crypto" | "base32"> = {}) {
    super({ crypto, base32, ...options });
  }
}

createOtplibTests({
  describe,
  it,
  expect,
  crypto,
  base32,
  otplib: {
    generateSecret: (options) => generateSecret({ crypto, base32, ...options }),
    generateURI,
    generate: (options) => generate({ crypto, base32, ...options }),
    generateSync: (options) => generateSync({ crypto, base32, ...options }),
    verify: (options) => verify({ crypto, base32, ...options }),
    verifySync: (options) => verifySync({ crypto, base32, ...options }),
    TOTP,
    OTP: BoundOTP,
  },
});

describe("missing plugins", () => {
  // Plain JavaScript callers can omit what the types require
  const noCrypto = undefined as unknown as CryptoPlugin;
  const noBase32 = undefined as unknown as Base32Plugin;

  it("generateSecret throws CryptoPluginMissingError when called with no options", () => {
    const unchecked = generateSecret as unknown as () => string;
    expect(() => unchecked()).toThrow(CryptoPluginMissingError);
  });

  it("generateSecret throws CryptoPluginMissingError without crypto", () => {
    expect(() => generateSecret({ crypto: noCrypto, base32 })).toThrow(CryptoPluginMissingError);
  });

  it("generateSecret throws Base32PluginMissingError without base32", () => {
    expect(() => generateSecret({ crypto, base32: noBase32 })).toThrow(Base32PluginMissingError);
  });

  it("OTP throws CryptoPluginMissingError when called with no options", () => {
    const Unchecked = OTP as unknown as new () => OTP;
    expect(() => new Unchecked()).toThrow(CryptoPluginMissingError);
  });

  it("OTP throws CryptoPluginMissingError without crypto", () => {
    expect(() => new OTP({ crypto: noCrypto, base32 })).toThrow(CryptoPluginMissingError);
  });

  it("OTP throws Base32PluginMissingError without base32", () => {
    expect(() => new OTP({ crypto, base32: noBase32 })).toThrow(Base32PluginMissingError);
  });

  it("generate throws CryptoPluginMissingError without crypto", async () => {
    await expect(
      generate({ secret: TEST_SECRET_HOTP_BASE32, crypto: noCrypto, base32 }),
    ).rejects.toThrow(CryptoPluginMissingError);
  });

  it("verify throws CryptoPluginMissingError without crypto", async () => {
    await expect(
      verify({ secret: TEST_SECRET_HOTP_BASE32, token: "123456", crypto: noCrypto, base32 }),
    ).rejects.toThrow(CryptoPluginMissingError);
  });
});

describe("plugins are used as given", () => {
  it("passes the given crypto plugin through to HMAC", async () => {
    let calls = 0;
    const counting: CryptoPlugin = {
      name: "counting",
      algorithms: crypto.algorithms,
      hmac: (algorithm, key, data) => {
        calls++;
        return crypto.hmac(algorithm, key, data);
      },
      randomBytes: (length) => crypto.randomBytes(length),
      constantTimeEqual: (a, b) => crypto.constantTimeEqual(a, b),
    };

    const token = await generate({ secret: TEST_SECRET_HOTP_BASE32, crypto: counting, base32 });
    await verify({ secret: TEST_SECRET_HOTP_BASE32, token, crypto: counting, base32 });

    expect(calls).toBeGreaterThanOrEqual(2);
  });
});

describe("guardrails integration", () => {
  const secret = TEST_SECRET_GUARDRAILS;
  const strictGuardrails = createGuardrails({ MIN_SECRET_BYTES: 100, MAX_SECRET_BYTES: 200 });

  it("applies class guardrails given in the constructor", async () => {
    const otp = new OTP({ crypto, base32, guardrails: strictGuardrails });

    await expect(otp.generate({ secret })).rejects.toThrow();
  });

  it("lets per-call guardrails override class guardrails", async () => {
    const otp = new OTP({ crypto, base32, guardrails: strictGuardrails });
    const lenient = createGuardrails({ MIN_SECRET_BYTES: 1 });

    await expect(otp.generate({ secret, guardrails: lenient })).resolves.toBeTypeOf("string");
  });
});
