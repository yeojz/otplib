/**
 * Default plugin instances
 *
 * Shared across functional and class APIs to ensure singleton behavior
 * and reduce memory overhead. Uses pre-instantiated frozen singletons
 * from the plugin packages.
 */
import { base32 as defaultBase32 } from "@otplib/plugin-base32-scure";
import { crypto as defaultCrypto } from "@otplib/plugin-crypto-noble";

import type { Base32Plugin, CryptoPlugin } from "@otplib/core";

export { defaultCrypto, defaultBase32 };

/**
 * Fill in the default plugins
 *
 * A plugin is replaced when it is `null` or `undefined`.
 */
export function withDefaultPlugins<T extends { crypto?: CryptoPlugin; base32?: Base32Plugin }>(
  options: T,
): T & { crypto: CryptoPlugin; base32: Base32Plugin } {
  return {
    ...options,
    crypto: options.crypto ?? defaultCrypto,
    base32: options.base32 ?? defaultBase32,
  };
}
