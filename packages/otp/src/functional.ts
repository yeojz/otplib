import {
  generateSecret as generateSecretCore,
  ConfigurationError,
  requireBase32Plugin,
  requireCryptoPlugin,
} from "@otplib/core";
import {
  generate as generateHOTP,
  generateSync as generateHOTPSync,
  verify as verifyHOTP,
  verifySync as verifyHOTPSync,
} from "@otplib/hotp";
import {
  generate as generateTOTP,
  generateSync as generateTOTPSync,
  verify as verifyTOTP,
  verifySync as verifyTOTPSync,
} from "@otplib/totp";
import { generateTOTP as generateTOTPURI, generateHOTP as generateHOTURI } from "@otplib/uri";

import { normalizeGenerateOptions, normalizeVerifyOptions } from "./normalize.js";

import type {
  OTPGenerateOptions,
  OTPVerifyOptions,
  OTPStrategy,
  StrategyHandlers,
} from "./types.js";
import type { CryptoPlugin, Base32Plugin, Digits, HashAlgorithm } from "@otplib/core";
import type { VerifyResult as HOTPVerifyResult } from "@otplib/hotp";
import type { VerifyResult as TOTPVerifyResult } from "@otplib/totp";

export type { OTPStrategy };

export type VerifyResult = TOTPVerifyResult | HOTPVerifyResult;

function executeByStrategy<T>(
  strategy: OTPStrategy,
  counter: number | undefined,
  handlers: StrategyHandlers<T>,
): T {
  if (strategy === "totp") {
    return handlers.totp();
  }
  if (strategy === "hotp") {
    if (counter === undefined) {
      throw new ConfigurationError(
        "Counter is required for HOTP strategy. Example: { strategy: 'hotp', counter: 0 }",
      );
    }
    return handlers.hotp(counter);
  }
  throw new ConfigurationError(
    `Unknown OTP strategy: ${strategy}. Valid strategies are 'totp' or 'hotp'.`,
  );
}

/**
 * Generate a random secret key for use with OTP
 *
 * The secret is encoded in Base32 format for compatibility with
 * Google Authenticator and other authenticator apps.
 *
 * @param options - Secret generation options
 * @returns Base32-encoded secret key
 * @throws {CryptoPluginMissingError} If no crypto plugin is given
 * @throws {Base32PluginMissingError} If no Base32 plugin is given
 *
 * @example
 * ```ts
 * import { generateSecret } from '@otplib/otp';
 * import { crypto } from '@otplib/plugin-crypto-node';
 * import { base32 } from '@otplib/plugin-base32-scure';
 *
 * const secret = generateSecret({ crypto, base32 });
 * // Returns a 32-character Base32 string, e.g. 'GEZDGNBVGY3TQOJQGEZDGNBVGY3TQOJQ'
 * ```
 */
export function generateSecret(options: {
  /**
   * Number of random bytes to generate (default: 20)
   * 20 bytes = 160 bits, which provides a good security margin
   */
  length?: number;

  /**
   * Crypto plugin used to generate the random bytes
   */
  crypto: CryptoPlugin;

  /**
   * Base32 plugin used to encode the secret
   */
  base32: Base32Plugin;
}): string {
  // Plain JavaScript callers can omit the options. Report the missing plugin
  // with the documented error rather than failing to destructure `undefined`.
  const given: Partial<NonNullable<typeof options>> = options ?? {};
  const { crypto, base32, length = 20 } = given;
  requireCryptoPlugin(crypto);
  requireBase32Plugin(base32);

  return generateSecretCore({ crypto, base32, length });
}

/**
 * Generate an otpauth:// URI for QR code generation
 *
 * This URI can be used to generate a QR code that can be scanned
 * by Google Authenticator and other authenticator apps.
 *
 * @param options - URI generation options
 * @returns otpauth:// URI string
 * @throws {AlgorithmUnsupportedError} If a non-empty algorithm is not supported
 *
 * @example TOTP
 * ```ts
 * import { generateURI } from '@otplib/otp';
 *
 * const uri = generateURI({
 *   issuer: 'ACME Co',
 *   label: 'john@example.com',
 *   secret: 'GEZDGNBVGY3TQOJQGEZDGNBVGY3TQOJQ',
 * });
 * // Returns: 'otpauth://totp/ACME%20Co:john%40example.com?secret=...'
 * ```
 *
 * @example HOTP
 * ```ts
 * import { generateURI } from '@otplib/otp';
 *
 * const uri = generateURI({
 *   strategy: 'hotp',
 *   issuer: 'ACME Co',
 *   label: 'john@example.com',
 *   secret: 'GEZDGNBVGY3TQOJQGEZDGNBVGY3TQOJQ',
 *   counter: 5,
 * });
 * // Returns: 'otpauth://hotp/ACME%20Co:john%40example.com?secret=...&counter=5'
 * ```
 */
export function generateURI(options: {
  /**
   * OTP strategy to use (default: 'totp')
   */
  strategy?: OTPStrategy;
  issuer: string;
  label: string;
  /**
   * Base32-encoded secret key
   *
   * **Note**: By default, strings are assumed to be Base32 encoded.
   * If you have a raw string/passphrase, you must convert it to Uint8Array first.
   */
  secret: string;
  algorithm?: HashAlgorithm;
  digits?: Digits;
  period?: number;
  counter?: number;
}): string {
  const {
    strategy = "totp",
    issuer,
    label,
    secret,
    algorithm = "sha1",
    digits = 6,
    period = 30,
    counter,
  } = options;

  return executeByStrategy(strategy, counter, {
    totp: () => generateTOTPURI({ issuer, label, secret, algorithm, digits, period }),
    hotp: (counter) => generateHOTURI({ issuer, label, secret, algorithm, digits, counter }),
  });
}

/**
 * Generate an OTP code
 *
 * Generates a one-time password based on the specified strategy.
 * - 'totp': Time-based OTP (default)
 * - 'hotp': HMAC-based OTP
 *
 * @param options - OTP generation options
 * @returns OTP code
 * @throws {AlgorithmUnsupportedError} If the algorithm is invalid or unsupported by the plugin
 * @throws {HMACError} If HMAC computation fails in the crypto plugin
 *
 * @example TOTP
 * ```ts
 * import { generateSecret, generate } from '@otplib/otp';
 * import { crypto } from '@otplib/plugin-crypto-node';
 * import { base32 } from '@otplib/plugin-base32-scure';
 *
 * const secret = generateSecret({ crypto, base32 });
 * const token = await generate({
 *   secret,
 *   crypto,
 *   base32,
 * });
 * // Returns a 6-digit string, e.g. '123456'
 * ```
 *
 * @example HOTP
 * ```ts
 * import { generateSecret, generate } from '@otplib/otp';
 * import { crypto } from '@otplib/plugin-crypto-node';
 * import { base32 } from '@otplib/plugin-base32-scure';
 *
 * const secret = generateSecret({ crypto, base32 });
 * const token = await generate({
 *   secret,
 *   crypto,
 *   base32,
 *   strategy: 'hotp',
 *   counter: 0,
 * });
 * ```
 */
export async function generate(options: OTPGenerateOptions): Promise<string> {
  const opts = normalizeGenerateOptions(options);
  const { secret, crypto, base32, algorithm, digits, hooks } = opts;
  const commonOptions = { secret, crypto, base32, algorithm, digits, hooks };

  return executeByStrategy(opts.strategy, opts.counter, {
    totp: () =>
      generateTOTP({
        ...commonOptions,
        period: opts.period,
        epoch: opts.epoch,
        t0: opts.t0,
        guardrails: opts.guardrails,
      }),
    hotp: (counter) =>
      generateHOTP({
        ...commonOptions,
        counter,
        guardrails: opts.guardrails,
      }),
  });
}

/**
 * Generate an OTP code synchronously
 *
 * This is the synchronous version of {@link generate}. It requires a crypto
 * plugin that supports synchronous HMAC operations.
 *
 * @param options - OTP generation options
 * @returns OTP code
 * @throws {AlgorithmUnsupportedError} If the algorithm is invalid or unsupported by the plugin
 * @throws {HMACError} If HMAC computation fails or the plugin does not support sync operations
 *
 * @example
 * ```ts
 * import { generateSecret, generateSync } from '@otplib/otp';
 * import { crypto } from '@otplib/plugin-crypto-node';
 * import { base32 } from '@otplib/plugin-base32-scure';
 *
 * const secret = generateSecret({ crypto, base32 });
 * const token = generateSync({
 *   secret,
 *   crypto,
 *   base32,
 * });
 * ```
 */
export function generateSync(options: OTPGenerateOptions): string {
  const opts = normalizeGenerateOptions(options);
  const { secret, crypto, base32, algorithm, digits, hooks } = opts;
  const commonOptions = { secret, crypto, base32, algorithm, digits, hooks };

  return executeByStrategy(opts.strategy, opts.counter, {
    totp: () =>
      generateTOTPSync({
        ...commonOptions,
        period: opts.period,
        epoch: opts.epoch,
        t0: opts.t0,
        guardrails: opts.guardrails,
      }),
    hotp: (counter) =>
      generateHOTPSync({
        ...commonOptions,
        counter,
        guardrails: opts.guardrails,
      }),
  });
}

/**
 * Verify an OTP code
 *
 * Verifies a provided OTP code against the expected value based on the strategy.
 * - 'totp': Time-based OTP (default, Google Authenticator compatible)
 * - 'hotp': HMAC-based OTP
 *
 * Uses constant-time comparison to prevent timing attacks.
 *
 * @param options - OTP verification options
 * @returns Verification result with validity and optional delta
 * @throws {AlgorithmUnsupportedError} If the algorithm is invalid or unsupported by the plugin
 * @throws {HMACError} If HMAC computation fails in the crypto plugin
 *
 * @example TOTP
 * ```ts
 * import { generate, generateSecret, verify } from '@otplib/otp';
 * import { crypto } from '@otplib/plugin-crypto-node';
 * import { base32 } from '@otplib/plugin-base32-scure';
 *
 * const secret = generateSecret({ crypto, base32 });
 * // One timestamp for both calls, so they can't fall in different time steps
 * const epoch = Math.floor(Date.now() / 1000);
 * const token = await generate({ secret, crypto, base32, epoch });
 * const result = await verify({
 *   secret,
 *   crypto,
 *   base32,
 *   token,
 *   epoch,
 * });
 * // Returns: { valid: true, delta: 0, epoch: ..., timeStep: ... }
 * ```
 *
 * @example HOTP
 * ```ts
 * import { generate, generateSecret, verify } from '@otplib/otp';
 * import { crypto } from '@otplib/plugin-crypto-node';
 * import { base32 } from '@otplib/plugin-base32-scure';
 *
 * const secret = generateSecret({ crypto, base32 });
 * const token = await generate({ secret, crypto, base32, strategy: 'hotp', counter: 0 });
 * const result = await verify({
 *   secret,
 *   crypto,
 *   base32,
 *   token,
 *   strategy: 'hotp',
 *   counter: 0,
 * });
 * // Returns: { valid: true, delta: 0 }
 * ```
 *
 * @example With epochTolerance for TOTP
 * ```ts
 * import { generate, generateSecret, verify } from '@otplib/otp';
 * import { crypto } from '@otplib/plugin-crypto-node';
 * import { base32 } from '@otplib/plugin-base32-scure';
 *
 * const secret = generateSecret({ crypto, base32 });
 * const epoch = Math.floor(Date.now() / 1000);
 * // A token from the previous 30-second step, as a slow user might enter it
 * const token = await generate({ secret, crypto, base32, epoch: epoch - 30 });
 * const result = await verify({
 *   secret,
 *   crypto,
 *   base32,
 *   token,
 *   epoch,
 *   epochTolerance: 30,
 * });
 * // Returns: { valid: true, delta: -1, ... }
 * ```
 */
export async function verify(options: OTPVerifyOptions): Promise<VerifyResult> {
  const opts = normalizeVerifyOptions(options);
  const { secret, token, crypto, base32, algorithm, digits, hooks } = opts;
  const commonOptions = { secret, token, crypto, base32, algorithm, digits, hooks };

  return executeByStrategy(opts.strategy, opts.counter, {
    totp: () =>
      verifyTOTP({
        ...commonOptions,
        period: opts.period,
        epoch: opts.epoch,
        t0: opts.t0,
        epochTolerance: opts.epochTolerance,
        afterTimeStep: opts.afterTimeStep,
        guardrails: opts.guardrails,
      }),
    hotp: (counter) =>
      verifyHOTP({
        ...commonOptions,
        counter,
        counterTolerance: opts.counterTolerance,
        guardrails: opts.guardrails,
      }),
  });
}

/**
 * Verify an OTP code synchronously
 *
 * This is the synchronous version of {@link verify}. It requires a crypto
 * plugin that supports synchronous HMAC operations.
 *
 * @param options - OTP verification options
 * @returns Verification result with validity and optional delta
 * @throws {AlgorithmUnsupportedError} If the algorithm is invalid or unsupported by the plugin
 * @throws {HMACError} If HMAC computation fails or the plugin does not support sync operations
 *
 * @example
 * ```ts
 * import { generateSecret, generateSync, verifySync } from '@otplib/otp';
 * import { crypto } from '@otplib/plugin-crypto-node';
 * import { base32 } from '@otplib/plugin-base32-scure';
 *
 * const secret = generateSecret({ crypto, base32 });
 * // One timestamp for both calls, so they can't fall in different time steps
 * const epoch = Math.floor(Date.now() / 1000);
 * const token = generateSync({ secret, crypto, base32, epoch });
 * const result = verifySync({
 *   secret,
 *   crypto,
 *   base32,
 *   token,
 *   epoch,
 * });
 * // Returns: { valid: true, delta: 0, ... }
 * ```
 */
export function verifySync(options: OTPVerifyOptions): VerifyResult {
  const opts = normalizeVerifyOptions(options);
  const { secret, token, crypto, base32, algorithm, digits, hooks } = opts;
  const commonOptions = { secret, token, crypto, base32, algorithm, digits, hooks };

  return executeByStrategy(opts.strategy, opts.counter, {
    totp: () =>
      verifyTOTPSync({
        ...commonOptions,
        period: opts.period,
        epoch: opts.epoch,
        t0: opts.t0,
        epochTolerance: opts.epochTolerance,
        afterTimeStep: opts.afterTimeStep,
        guardrails: opts.guardrails,
      }),
    hotp: (counter) =>
      verifyHOTPSync({
        ...commonOptions,
        counter,
        counterTolerance: opts.counterTolerance,
        guardrails: opts.guardrails,
      }),
  });
}
