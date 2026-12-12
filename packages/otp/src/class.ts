/**
 * OTP Wrapper Class
 *
 * A unified class that dynamically handles TOTP and HOTP strategies.
 */

import {
  createGuardrails,
  generateSecret as generateSecretCore,
  requireBase32Plugin,
  requireCryptoPlugin,
} from "@otplib/core";

import {
  generate as functionalGenerate,
  generateSync as functionalGenerateSync,
  verify as functionalVerify,
  verifySync as functionalVerifySync,
  generateURI as functionalGenerateURI,
} from "./functional.js";

import type { OTPStrategy } from "./functional.js";
import type {
  CryptoPlugin,
  Digits,
  HashAlgorithm,
  Base32Plugin,
  OTPGuardrails,
  OTPHooks,
} from "@otplib/core";
import type { VerifyResult as HOTPVerifyResult } from "@otplib/hotp";
import type { VerifyResult as TOTPVerifyResult } from "@otplib/totp";

/**
 * Combined verify result that works for both TOTP and HOTP
 */
export type VerifyResult = TOTPVerifyResult | HOTPVerifyResult;

/**
 * Options for the OTP class
 */
export type OTPClassOptions = {
  /**
   * OTP strategy to use
   * - 'totp': Time-based OTP (default)
   * - 'hotp': HMAC-based OTP
   */
  strategy?: OTPStrategy;

  /**
   * Crypto plugin to use
   */
  crypto: CryptoPlugin;

  /**
   * Base32 plugin to use
   */
  base32: Base32Plugin;

  /**
   * Validation guardrails
   */
  guardrails?: OTPGuardrails;
};

/**
 * Options for generating a token with the OTP class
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
   * Hash algorithm (default: 'sha1')
   */
  algorithm?: HashAlgorithm;

  /**
   * Number of digits (default: 6)
   */
  digits?: Digits;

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
   * Time step in seconds (default: 30)
   * Used by TOTP strategy
   */
  period?: number;

  /**
   * Counter value
   * Used by HOTP strategy (required)
   */
  counter?: number;

  /**
   * Validation guardrails
   */
  guardrails?: OTPGuardrails;

  /**
   * Hooks for customizing token encoding and validation
   */
  hooks?: OTPHooks;
};

/**
 * Options for verifying a token with the OTP class
 */
export type OTPVerifyOptions = {
  /**
   * Base32-encoded secret key
   *
   * **Note**: By default, strings are assumed to be Base32 encoded.
   * If you have a raw string/passphrase, you must convert it to Uint8Array first.
   */
  secret: string | Uint8Array;

  /**
   * OTP code to verify
   */
  token: string;

  /**
   * Hash algorithm (default: 'sha1')
   */
  algorithm?: HashAlgorithm;

  /**
   * Number of digits (default: 6)
   */
  digits?: Digits;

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
   * Time step in seconds (default: 30)
   * Used by TOTP strategy
   */
  period?: number;

  /**
   * Counter value
   * Used by HOTP strategy (required)
   */
  counter?: number;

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

  /**
   * Validation guardrails
   */
  guardrails?: OTPGuardrails;

  /**
   * Hooks for customizing token encoding and validation
   */
  hooks?: OTPHooks;
};

/**
 * Options for generating URI with the OTP class
 */
export type OTPURIGenerateOptions = {
  /**
   * Issuer name (e.g., 'ACME Co')
   */
  issuer: string;

  /**
   * Label/Account name (e.g., 'john@example.com')
   */
  label: string;

  /**
   * Base32-encoded secret key
   *
   * **Note**: By default, strings are assumed to be Base32 encoded.
   * If you have a raw string/passphrase, you must convert it to Uint8Array first.
   */
  secret: string;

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
   * Counter value (default: 0)
   * Used by HOTP strategy
   */
  counter?: number;
};

/**
 * OTP Class
 *
 * A wrapper class that dynamically handles TOTP and HOTP strategies.
 *
 * @example
 * ```ts
 * import { OTP } from '@otplib/otp';
 * import { crypto } from '@otplib/plugin-crypto-node';
 * import { base32 } from '@otplib/plugin-base32-scure';
 *
 * // Create OTP instance with TOTP strategy (default)
 * const otp = new OTP({ strategy: 'totp', crypto, base32 });
 *
 * // Generate and verify
 * const secret = otp.generateSecret();
 * const token = await otp.generate({ secret });
 * const result = await otp.verify({ secret, token });
 * ```
 *
 * @example With HOTP strategy
 * ```ts
 * import { OTP } from '@otplib/otp';
 * import { crypto } from '@otplib/plugin-crypto-node';
 * import { base32 } from '@otplib/plugin-base32-scure';
 *
 * const otp = new OTP({ strategy: 'hotp', crypto, base32 });
 * const secret = otp.generateSecret();
 * const token = await otp.generate({ secret, counter: 0 });
 * ```
 *
 * @example Generating otpauth:// URI for authenticator apps
 * ```ts
 * import { OTP } from '@otplib/otp';
 * import { crypto } from '@otplib/plugin-crypto-node';
 * import { base32 } from '@otplib/plugin-base32-scure';
 *
 * const otp = new OTP({ strategy: 'totp', crypto, base32 });
 * const uri = otp.generateURI({
 *   issuer: 'MyApp',
 *   label: 'user@example.com',
 *   secret: otp.generateSecret(),
 * });
 * ```
 */
export class OTP {
  private readonly strategy: OTPStrategy;
  private readonly crypto: CryptoPlugin;
  private readonly base32: Base32Plugin;
  private readonly guardrails: OTPGuardrails;

  /**
   * @param options - Strategy, plugins and guardrails
   * @throws {CryptoPluginMissingError} If no crypto plugin is given
   * @throws {Base32PluginMissingError} If no Base32 plugin is given
   */
  constructor(options: OTPClassOptions) {
    // Plain JavaScript callers can call `new OTP()`; report the missing
    // plugin rather than failing to destructure `undefined`.
    const given: Partial<OTPClassOptions> = options ?? {};
    const { strategy = "totp", crypto, base32, guardrails } = given;
    requireCryptoPlugin(crypto);
    requireBase32Plugin(base32);

    this.strategy = strategy;
    this.crypto = crypto;
    this.base32 = base32;
    this.guardrails = createGuardrails(guardrails);
  }

  /**
   * Get the current strategy
   */
  getStrategy(): OTPStrategy {
    return this.strategy;
  }

  /**
   * Generate a random secret key
   *
   * @param length - Number of random bytes (default: 20)
   * @returns Base32-encoded secret key
   */
  generateSecret(length: number = 20): string {
    return generateSecretCore({ crypto: this.crypto, base32: this.base32, length });
  }

  /**
   * Generate an OTP token based on the configured strategy
   *
   * @param options - Generation options
   * @returns OTP code
   * @throws {AlgorithmUnsupportedError} If the algorithm is invalid or unsupported by the plugin
   * @throws {HMACError} If HMAC computation fails in the crypto plugin
   */
  async generate(options: OTPGenerateOptions): Promise<string> {
    return functionalGenerate({
      ...options,
      strategy: this.strategy,
      crypto: this.crypto,
      base32: this.base32,
      guardrails: options.guardrails ?? this.guardrails,
    });
  }

  /**
   * Generate an OTP token based on the configured strategy synchronously
   *
   * @param options - Generation options
   * @returns OTP code
   * @throws {AlgorithmUnsupportedError} If the algorithm is invalid or unsupported by the plugin
   * @throws {HMACError} If HMAC computation fails or the plugin does not support sync operations
   */
  generateSync(options: OTPGenerateOptions): string {
    return functionalGenerateSync({
      ...options,
      strategy: this.strategy,
      crypto: this.crypto,
      base32: this.base32,
      guardrails: options.guardrails ?? this.guardrails,
    });
  }

  /**
   * Verify an OTP token based on the configured strategy
   *
   * @param options - Verification options
   * @returns Verification result with validity and optional delta
   * @throws {AlgorithmUnsupportedError} If the algorithm is invalid or unsupported by the plugin
   * @throws {HMACError} If HMAC computation fails in the crypto plugin
   */
  async verify(options: OTPVerifyOptions): Promise<VerifyResult> {
    return functionalVerify({
      ...options,
      strategy: this.strategy,
      crypto: this.crypto,
      base32: this.base32,
      guardrails: options.guardrails ?? this.guardrails,
    });
  }

  /**
   * Verify an OTP token based on the configured strategy synchronously
   *
   * @param options - Verification options
   * @returns Verification result with validity and optional delta
   * @throws {AlgorithmUnsupportedError} If the algorithm is invalid or unsupported by the plugin
   * @throws {HMACError} If HMAC computation fails or the plugin does not support sync operations
   */
  verifySync(options: OTPVerifyOptions): VerifyResult {
    return functionalVerifySync({
      ...options,
      strategy: this.strategy,
      crypto: this.crypto,
      base32: this.base32,
      guardrails: options.guardrails ?? this.guardrails,
    });
  }

  /**
   * Generate an otpauth:// URI for QR code generation
   *
   * Supports both TOTP and HOTP strategies.
   *
   * @param options - URI generation options
   * @returns otpauth:// URI string
   * @throws {AlgorithmUnsupportedError} If a non-empty algorithm is not supported
   */
  generateURI(options: OTPURIGenerateOptions): string {
    return functionalGenerateURI({
      ...options,
      strategy: this.strategy,
    });
  }
}
