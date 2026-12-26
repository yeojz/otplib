import { describe, it, expect } from "vitest";
import { createGuardrails } from "@otplib/core";
import {
  defaultCrypto,
  defaultBase32,
  secretPluginsOrDefaults,
  withDefaultClassOptions,
  withDefaultGenerateOptions,
  withDefaultSecretOptions,
  withDefaultVerifyOptions,
} from "./defaults.js";
import { NobleCryptoPlugin } from "@otplib/plugin-crypto-noble";
import { ScureBase32Plugin } from "@otplib/plugin-base32-scure";

describe("defaults", () => {
  describe("defaultCrypto", () => {
    it("should be an instance of NobleCryptoPlugin", () => {
      expect(defaultCrypto).toBeInstanceOf(NobleCryptoPlugin);
    });

    it("should be frozen", () => {
      expect(Object.isFrozen(defaultCrypto)).toBe(true);
    });
  });

  describe("defaultBase32", () => {
    it("should be an instance of ScureBase32Plugin", () => {
      expect(defaultBase32).toBeInstanceOf(ScureBase32Plugin);
    });

    it("should be frozen", () => {
      expect(Object.isFrozen(defaultBase32)).toBe(true);
    });
  });

  describe("option helpers", () => {
    const crypto = new NobleCryptoPlugin();
    const base32 = new ScureBase32Plugin();
    const noPlugin = null as unknown as undefined;

    it("withDefaultSecretOptions fills both plugins when options are omitted", () => {
      expect(withDefaultSecretOptions(undefined)).toEqual({
        length: undefined,
        crypto: defaultCrypto,
        base32: defaultBase32,
      });
    });

    it("withDefaultSecretOptions passes a null plugin through for the plugin check", () => {
      expect(withDefaultSecretOptions({ crypto: noPlugin, base32: noPlugin })).toEqual({
        length: undefined,
        crypto: null,
        base32: null,
      });
    });

    it("secretPluginsOrDefaults fills only undefined plugins", () => {
      expect(secretPluginsOrDefaults({})).toEqual({ crypto: defaultCrypto, base32: defaultBase32 });
      expect(secretPluginsOrDefaults({ crypto: noPlugin })).toEqual({
        crypto: null,
        base32: defaultBase32,
      });
      expect(secretPluginsOrDefaults({ crypto, base32 })).toEqual({ crypto, base32 });
    });

    it("withDefaultSecretOptions keeps the length and plugins the caller gives", () => {
      expect(withDefaultSecretOptions({ length: 32, crypto, base32 })).toEqual({
        length: 32,
        crypto,
        base32,
      });
    });

    it("withDefaultClassOptions fills both plugins when they are null, for generate and verify", () => {
      const { options, secretPlugins } = withDefaultClassOptions({
        crypto: noPlugin,
        base32: noPlugin,
      });
      expect(options.crypto).toBe(defaultCrypto);
      expect(options.base32).toBe(defaultBase32);
      // generateSecret keeps the null, so the plugin check rejects it
      expect(secretPlugins).toEqual({ crypto: null, base32: null });
    });

    it("withDefaultClassOptions keeps the fields the caller gives", () => {
      const guardrails = createGuardrails();
      expect(withDefaultClassOptions({ strategy: "hotp", guardrails, crypto, base32 })).toEqual({
        options: { strategy: "hotp", guardrails, crypto, base32 },
        secretPlugins: { crypto, base32 },
      });
    });

    it("withDefaultGenerateOptions copies every field and fills the plugins", () => {
      const hooks = {};
      const guardrails = createGuardrails();
      const options = {
        secret: "x",
        strategy: "hotp" as const,
        algorithm: "sha256" as const,
        digits: 8 as const,
        period: 60,
        epoch: 1,
        t0: 2,
        counter: 3,
        guardrails,
        hooks,
      };
      expect(withDefaultGenerateOptions(options)).toEqual({
        ...options,
        crypto: defaultCrypto,
        base32: defaultBase32,
      });
    });

    it("withDefaultVerifyOptions copies the verify fields and keeps the plugins", () => {
      const options = {
        secret: "x",
        token: "123456",
        epochTolerance: [5, 0] as [number, number],
        counterTolerance: 2,
        afterTimeStep: 4,
        crypto,
        base32,
      };
      expect(withDefaultVerifyOptions(options)).toMatchObject(options);
    });

    it("does not mutate the caller's options", () => {
      const options = { secret: "x" };
      withDefaultGenerateOptions(options);
      expect(options).toEqual({ secret: "x" });
    });
  });
});
