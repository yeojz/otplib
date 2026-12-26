/**
 * Type definitions for otplib package
 *
 * The same options as `@otplib/otp`, with the crypto and Base32 plugins
 * optional because this package supplies defaults.
 */

import type { CryptoPlugin, Base32Plugin } from "@otplib/core";
import type { HOTPOptions } from "@otplib/hotp";
import type {
  OTPFunctionalOptions,
  OTPPlugins,
  OTPStrategy,
  OTPVerifyFunctionalOptions,
} from "@otplib/otp";
import type { TOTPOptions } from "@otplib/totp";

// Re-export OTP options for type-only usage
export type { HOTPOptions };
export type { TOTPOptions };
export type { OTPStrategy };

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
export type OTPGenerateOptions = Omit<OTPFunctionalOptions, keyof OTPPlugins> & {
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
 * Options for OTP verification
 *
 * Extends OTPGenerateOptions with token and tolerance parameters.
 */
export type OTPVerifyOptions = Omit<OTPVerifyFunctionalOptions, keyof OTPPlugins> &
  Pick<OTPGenerateOptions, "crypto" | "base32">;
