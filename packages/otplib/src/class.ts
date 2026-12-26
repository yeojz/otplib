/**
 * OTP Wrapper Class
 *
 * A unified class that dynamically handles TOTP and HOTP strategies.
 * It extends the `@otplib/otp` class with the default crypto and Base32
 * plugins filled in for any the caller leaves out.
 */

import { OTP as BaseOTP, generateSecret } from "@otplib/otp";

import { withDefaultClassOptions } from "./defaults.js";

import type { CryptoPlugin, Base32Plugin } from "@otplib/core";
import type {
  OTPClassOptions as BaseOTPClassOptions,
  OTPGenerateOptions,
  OTPPlugins,
  OTPURIGenerateOptions,
  OTPVerifyOptions,
  VerifyResult,
} from "@otplib/otp";

export type { OTPGenerateOptions, OTPVerifyOptions, OTPURIGenerateOptions };

/**
 * Combined verify result that works for both TOTP and HOTP
 */
export type { VerifyResult };

/**
 * Options for the OTP class
 */
export type OTPClassOptions = Omit<BaseOTPClassOptions, keyof OTPPlugins> & {
  /**
   * Crypto plugin to use (default: NobleCryptoPlugin)
   */
  crypto?: CryptoPlugin;

  /**
   * Base32 plugin to use (default: ScureBase32Plugin)
   */
  base32?: Base32Plugin;
};

/**
 * OTP Class
 *
 * A wrapper class that dynamically handles TOTP and HOTP strategies.
 *
 * @example
 * ```ts
 * import { OTP } from 'otplib';
 *
 * // Create OTP instance with TOTP strategy (default)
 * const otp = new OTP({ strategy: 'totp' });
 *
 * // Generate and verify
 * const secret = otp.generateSecret();
 * const token = await otp.generate({ secret });
 * const result = await otp.verify({ secret, token });
 * ```
 *
 * @example With HOTP strategy
 * ```ts
 * import { OTP } from 'otplib';
 *
 * const otp = new OTP({ strategy: 'hotp' });
 * const token = await otp.generate({ secret: 'ABC123', counter: 0 });
 * ```
 *
 * @example Generating otpauth:// URI for authenticator apps
 * ```ts
 * import { OTP } from 'otplib';
 *
 * const otp = new OTP({ strategy: 'totp' });
 * const uri = otp.generateURI({
 *   issuer: 'MyApp',
 *   label: 'user@example.com',
 *   secret: 'ABC123',
 * });
 * ```
 */
export class OTP extends BaseOTP {
  // generate and verify use the defaults for a `null` plugin, but
  // generateSecret has always rejected one, so it keeps its own copy.
  declare private readonly secretPlugins: OTPPlugins;

  constructor(options: OTPClassOptions = {}) {
    const defaults = withDefaultClassOptions(options);
    super(defaults.options);
    // A plain property rather than a #private field, so generateSecret still
    // works on an instance reached through a Proxy or Object.create, as it did
    // before. Non-enumerable, so the instance's own keys are unchanged.
    Object.defineProperty(this, "secretPlugins", { value: defaults.secretPlugins });
  }

  /**
   * Generate a random Base32-encoded secret
   *
   * @param length - Number of random bytes to generate (default: 20)
   * @returns Base32-encoded secret
   * @throws {CryptoPluginMissingError} If the crypto plugin was given as `null`
   * @throws {Base32PluginMissingError} If the Base32 plugin was given as `null`
   */
  override generateSecret(length: number = 20): string {
    return generateSecret({ ...this.secretPlugins, length });
  }
}
