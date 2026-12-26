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

type OptionalPlugins = {
  readonly crypto?: CryptoPlugin;
  readonly base32?: Base32Plugin;
};

// otplib has always treated a `null` plugin differently by path, and these
// helpers keep that. generate and verify fill `null` with the default.
// generateSecret, functional or on the class, fills only `undefined`, so a
// `null` plugin reaches the plugin check and throws
// CryptoPluginMissingError or Base32PluginMissingError.

/**
 * The caller's plugins, or the defaults where they are `null` or `undefined`
 */
function pluginsOrDefaults({ crypto, base32 }: OptionalPlugins): OTPPlugins {
  return { crypto: crypto ?? defaultCrypto, base32: base32 ?? defaultBase32 };
}

/**
 * The caller's plugins, or the defaults where they are `undefined`
 *
 * A `null` plugin is passed through, so the plugin check rejects it.
 */
export function secretPluginsOrDefaults({ crypto, base32 }: OptionalPlugins): OTPPlugins {
  return {
    crypto: crypto === undefined ? defaultCrypto : crypto,
    base32: base32 === undefined ? defaultBase32 : base32,
  };
}

// The functions below read each field off the caller's object by name rather
// than spreading it. A spread copies only own enumerable properties, so it
// would drop fields that come from a getter on a class or from a prototype.
// Each field is read exactly once, as otplib always has, so a getter that
// returns something different on a later read can't change the result.

export function withDefaultSecretOptions(
  options: ({ readonly length?: number } & OptionalPlugins) | undefined,
): { length?: number } & OTPPlugins {
  const given = options ?? {};
  return { length: given.length, ...secretPluginsOrDefaults(given) };
}

/**
 * The class's options with the defaults filled in, plus the plugins its
 * generateSecret uses, which treat `null` differently. Both come from one read
 * of each plugin, so a getter can't give the two different plugins.
 */
export function withDefaultClassOptions(options: WithOptionalPlugins<OTPClassOptions>): {
  options: EveryField<OTPClassOptions>;
  secretPlugins: OTPPlugins;
} {
  const plugins: OptionalPlugins = { crypto: options.crypto, base32: options.base32 };
  const result: EveryField<OTPClassOptions> = {
    strategy: options.strategy,
    guardrails: options.guardrails,
    ...pluginsOrDefaults(plugins),
  };
  return { options: result, secretPlugins: secretPluginsOrDefaults(plugins) };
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
