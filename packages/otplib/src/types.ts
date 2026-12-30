/**
 * Type definitions for otplib package
 */

import type {
  CryptoPlugin,
  Base32Plugin,
  Digits,
  HashAlgorithm,
  OTPGuardrails,
  OTPHooks,
} from "@otplib/core";
import type { HOTPOptions, VerifyResult as HOTPVerifyResult } from "@otplib/hotp";
import type { TOTPOptions, VerifyResult as TOTPVerifyResult } from "@otplib/totp";

// Re-export OTP options for type-only usage
export type { HOTPOptions };
export type { TOTPOptions };
export type { HOTPVerifyResult, TOTPVerifyResult };

/**
 * Result of `verify()`, `verifySync()` and `OTP#verify()`: the TOTP or HOTP
 * verification result, depending on the strategy used.
 *
 * Narrow on `valid` to read `delta`. TOTP-only fields (`epoch`, `timeStep`)
 * need a further check, such as `"timeStep" in result`, because HOTP results
 * do not have them.
 *
 * @example
 * ```ts
 * import { verify, type OTPVerifyResult } from "otplib";
 *
 * const result: OTPVerifyResult = await verify({ secret, token });
 * if (result.valid && "timeStep" in result) {
 *   await db.saveLastTimeStep(userId, result.timeStep);
 * }
 * ```
 */
export type OTPVerifyResult = TOTPVerifyResult | HOTPVerifyResult;

/**
 * OTP Strategy Type
 */
export type OTPStrategy = "totp" | "hotp";

/**
 * Options with plugin overrides
 */
export type OTPAuthOptions = {
  /**
   * Crypto plugin to use (default: NobleCryptoPlugin)
   */
  readonly crypto?: CryptoPlugin;

  /**
   * Base32 plugin to use (default: ScureBase32Plugin)
   */
  readonly base32?: Base32Plugin;
};

/**
 * Common options for OTP generation
 *
 * These options apply to both TOTP and HOTP strategies.
 */
export type OTPGenerateOptions = {
  /**
   * Base32-encoded secret key
   *
   * **Note**: By default, strings are assumed to be Base32 encoded.
   * If you have a raw string/passphrase, you must convert it to Uint8Array first.
   */
  secret: string | Uint8Array;

  /**
   * OTP strategy to use (default: 'totp')
   * - 'totp': Time-based OTP
   * - 'hotp': HMAC-based OTP
   */
  strategy?: OTPStrategy;

  /**
   * Crypto plugin to use (default: NobleCryptoPlugin)
   */
  crypto?: CryptoPlugin;

  /**
   * Base32 plugin to use (default: ScureBase32Plugin)
   */
  base32?: Base32Plugin;

  /**
   * Validation guardrails
   */
  guardrails?: OTPGuardrails;

  /**
   * Hash algorithm (default: 'sha1')
   */
  algorithm?: HashAlgorithm;

  /**
   * Number of digits (default: 6)
   */
  digits?: Digits;

  /**
   * Time step in seconds (default: 30)
   * Used by TOTP strategy
   */
  period?: number;

  /**
   * Current Unix epoch timestamp in seconds (default: now)
   * Used by TOTP strategy
   */
  epoch?: number;

  /**
   * Initial Unix time to start counting time steps (default: 0)
   * Used by TOTP strategy
   */
  t0?: number;

  /**
   * Counter value
   * Used by HOTP strategy (required)
   */
  counter?: number;

  /**
   * Hooks for customizing token encoding and validation.
   * Allows non-standard OTP variants (e.g., Steam Guard) to replace
   * the default numeric encoding with custom schemes.
   */
  hooks?: OTPHooks;
};

/**
 * Options for OTP verification
 *
 * Extends OTPFunctionalOptions with token and tolerance parameters.
 */
export type OTPVerifyOptions = OTPGenerateOptions & {
  /**
   * OTP code to verify
   */
  token: string;

  /**
   * Time tolerance in seconds for TOTP verification (default: 0)
   * - Number: symmetric tolerance (same for past and future)
   * - Tuple [past, future]: asymmetric tolerance
   *   Use [5, 0] for RFC-compliant past-only verification.
   */
  epochTolerance?: number | [number, number];

  /**
   * Counter tolerance for HOTP verification (default: 0)
   * - Number: creates look-ahead only tolerance [0, n]
   * - Tuple [past, future]: explicit window control
   */
  counterTolerance?: number | [number, number];

  /**
   * Minimum allowed TOTP time step for replay protection (optional)
   *
   * Rejects tokens with timeStep <= afterTimeStep.
   * Only used by TOTP strategy.
   */
  afterTimeStep?: number;
};

/**
 * OTP options with all defaults applied
 */
export type OTPGenerateOptionsWithDefaults = Required<
  Omit<OTPGenerateOptions, "counter" | "hooks">
> & {
  counter?: number;
  hooks?: OTPHooks;
};

/**
 * OTP verify options with all defaults applied
 */
export type OTPVerifyOptionsWithDefaults = OTPGenerateOptionsWithDefaults &
  Required<Omit<OTPVerifyOptions, keyof OTPGenerateOptions | "afterTimeStep">> & {
    afterTimeStep?: number;
  };

/**
 * Strategy handlers for TOTP/HOTP dispatch
 */
export type StrategyHandlers<T> = {
  totp: () => T;
  hotp: (counter: number) => T;
};
