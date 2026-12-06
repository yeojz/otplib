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
import type {
  OTPClassOptions,
  OTPFunctionalOptions,
  OTPPlugins,
  OTPVerifyFunctionalOptions,
} from "@otplib/otp";

export { defaultCrypto, defaultBase32 };

/**
 * Every field of `T`, none of them optional
 *
 * Typing the object literals below with this makes leaving a field out a
 * type error, so a field added to `@otplib/otp` cannot be silently dropped.
 */
type EveryField<T> = { [K in keyof Required<T>]: T[K] };

/**
 * `T` with the plugins optional, as `otplib` accepts it
 */
type WithOptionalPlugins<T> = Omit<T, keyof OTPPlugins> & {
  readonly crypto?: CryptoPlugin;
  readonly base32?: Base32Plugin;
};

/**
 * The caller's plugins, or the defaults where they are `null` or `undefined`
 */
function pluginsOrDefaults(options: {
  readonly crypto?: CryptoPlugin;
  readonly base32?: Base32Plugin;
}): OTPPlugins {
  return {
    crypto: options.crypto ?? defaultCrypto,
    base32: options.base32 ?? defaultBase32,
  };
}

// The functions below read each field off the caller's object by name rather
// than spreading it. A spread copies only own enumerable properties, so it
// would drop fields that come from a getter on a class or from a prototype.

export function withDefaultSecretOptions(
  options:
    | { readonly length?: number; readonly crypto?: CryptoPlugin; readonly base32?: Base32Plugin }
    | undefined,
): { length?: number } & OTPPlugins {
  const given = options ?? {};
  return { length: given.length, ...pluginsOrDefaults(given) };
}

export function withDefaultClassOptions(
  options: WithOptionalPlugins<OTPClassOptions>,
): EveryField<OTPClassOptions> {
  const result: EveryField<OTPClassOptions> = {
    strategy: options.strategy,
    guardrails: options.guardrails,
    ...pluginsOrDefaults(options),
  };
  return result;
}

export function withDefaultGenerateOptions(
  options: WithOptionalPlugins<OTPFunctionalOptions>,
): EveryField<OTPFunctionalOptions> {
  const result: EveryField<OTPFunctionalOptions> = {
    secret: options.secret,
    strategy: options.strategy,
    algorithm: options.algorithm,
    digits: options.digits,
    period: options.period,
    epoch: options.epoch,
    t0: options.t0,
    counter: options.counter,
    guardrails: options.guardrails,
    hooks: options.hooks,
    ...pluginsOrDefaults(options),
  };
  return result;
}

export function withDefaultVerifyOptions(
  options: WithOptionalPlugins<OTPVerifyFunctionalOptions>,
): EveryField<OTPVerifyFunctionalOptions> {
  const result: EveryField<OTPVerifyFunctionalOptions> = {
    ...withDefaultGenerateOptions(options),
    token: options.token,
    epochTolerance: options.epochTolerance,
    counterTolerance: options.counterTolerance,
    afterTimeStep: options.afterTimeStep,
  };
  return result;
}
