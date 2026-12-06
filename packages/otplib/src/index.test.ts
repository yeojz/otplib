/**
 * otplib tests for Node.js/Vitest
 *
 * Uses the shared @otplib/otp test suite, relying on this package's default
 * plugins wherever the suite leaves them out.
 */
import { describe, it, expect, vi, afterEach } from "vitest";
import { OTP as BaseOTP } from "@otplib/otp";
import { NobleCryptoPlugin } from "@otplib/plugin-crypto-noble";
import { ScureBase32Plugin } from "@otplib/plugin-base32-scure";
import { TOTP } from "@otplib/totp";
import {
  AlgorithmError as CoreAlgorithmError,
  AlgorithmUnsupportedError as CoreAlgorithmUnsupportedError,
  HMACError as CoreHMACError,
} from "@otplib/core";
import {
  AlgorithmError,
  AlgorithmUnsupportedError,
  HMACError,
  generateSecret,
  generateURI,
  generate,
  generateSync,
  verify,
  verifySync,
  OTP,
  createGuardrails,
} from "./index.js";
import { TEST_SECRET_GUARDRAILS } from "@repo/testing";
// The shared suite lives with the API it tests, in @otplib/otp
import { createOtplibTests } from "../../otp/src/index-test.ts";

describe("error exports", () => {
  it("re-exports the relevant @otplib/core error constructors", () => {
    expect(AlgorithmError).toBe(CoreAlgorithmError);
    expect(AlgorithmUnsupportedError).toBe(CoreAlgorithmUnsupportedError);
    expect(HMACError).toBe(CoreHMACError);
  });
});

createOtplibTests({
  describe,
  it,
  expect,
  crypto: new NobleCryptoPlugin(),
  base32: new ScureBase32Plugin(),
  otplib: {
    generateSecret,
    generateURI,
    generate,
    generateSync,
    verify,
    verifySync,
    TOTP,
    OTP,
  },
});

describe("guardrails integration", () => {
  const secret = TEST_SECRET_GUARDRAILS;

  it("should allow custom guardrails in generate", async () => {
    const strictGuardrails = createGuardrails({
      MIN_SECRET_BYTES: 100,
      MAX_SECRET_BYTES: 200,
    });

    await expect(generate({ secret, guardrails: strictGuardrails })).rejects.toThrow();
  });

  it("should allow custom guardrails in generateSync", () => {
    const strictGuardrails = createGuardrails({
      MIN_SECRET_BYTES: 100,
      MAX_SECRET_BYTES: 200,
    });

    expect(() => generateSync({ secret, guardrails: strictGuardrails })).toThrow();
  });

  it("should allow custom guardrails in verify", async () => {
    const strictGuardrails = createGuardrails({
      MIN_SECRET_BYTES: 100,
      MAX_SECRET_BYTES: 200,
    });

    const token = await generate({ secret });

    await expect(verify({ secret, token, guardrails: strictGuardrails })).rejects.toThrow();
  });

  it("should allow custom guardrails in verifySync", () => {
    const strictGuardrails = createGuardrails({
      MIN_SECRET_BYTES: 100,
      MAX_SECRET_BYTES: 200,
    });

    const token = generateSync({ secret });

    expect(() => verifySync({ secret, token, guardrails: strictGuardrails })).toThrow();
  });

  it("should work with OTP class", async () => {
    const otp = new OTP();
    const strictGuardrails = createGuardrails({
      MIN_SECRET_BYTES: 100,
      MAX_SECRET_BYTES: 200,
    });

    await expect(otp.generate({ secret, guardrails: strictGuardrails })).rejects.toThrow();
  });

  it("should use class guardrails when provided in constructor", async () => {
    const strictGuardrails = createGuardrails({
      MIN_SECRET_BYTES: 100,
      MAX_SECRET_BYTES: 200,
    });
    const otp = new OTP({ guardrails: strictGuardrails });

    await expect(otp.generate({ secret })).rejects.toThrow();
  });

  it("should allow per-call guardrails overrides in OTP class", async () => {
    const strictGuardrails = createGuardrails({
      MIN_SECRET_BYTES: 100,
      MAX_SECRET_BYTES: 200,
    });
    const lenientGuardrails = createGuardrails({
      MIN_SECRET_BYTES: 1,
    });
    const otp = new OTP({ guardrails: strictGuardrails });

    await expect(otp.generate({ secret, guardrails: lenientGuardrails })).resolves.toBeTypeOf(
      "string",
    );
  });
});

describe("default plugins", () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("OTP extends the @otplib/otp class", () => {
    expect(new OTP()).toBeInstanceOf(BaseOTP);
  });

  it("uses the noble crypto plugin when none is given", async () => {
    const hmac = vi.spyOn(NobleCryptoPlugin.prototype, "hmac");

    const token = await generate({ secret: TEST_SECRET_GUARDRAILS });
    await verify({ secret: TEST_SECRET_GUARDRAILS, token });
    generateSync({ secret: TEST_SECRET_GUARDRAILS });
    await new OTP().generate({ secret: TEST_SECRET_GUARDRAILS });

    expect(hmac).toHaveBeenCalledTimes(4);
  });

  it("uses the given crypto plugin instead of the default", async () => {
    const hmac = vi.spyOn(NobleCryptoPlugin.prototype, "hmac");
    const custom = {
      name: "custom",
      hmac: () => new Uint8Array(20),
      randomBytes: (length: number) => new Uint8Array(length),
      constantTimeEqual: (a: string | Uint8Array, b: string | Uint8Array) => a === b,
    };

    await generate({ secret: TEST_SECRET_GUARDRAILS, crypto: custom });

    expect(hmac).not.toHaveBeenCalled();
  });
});
