import { describe, it, expect } from "vitest";
import { defaultCrypto, defaultBase32, withDefaultPlugins } from "./defaults.js";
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

  describe("withDefaultPlugins", () => {
    const crypto = new NobleCryptoPlugin();
    const base32 = new ScureBase32Plugin();

    it("fills both plugins when they are omitted", () => {
      const result = withDefaultPlugins({ secret: "x" });
      expect(result).toEqual({ secret: "x", crypto: defaultCrypto, base32: defaultBase32 });
    });

    it("fills both plugins when they are null", () => {
      const result = withDefaultPlugins({
        crypto: null as unknown as undefined,
        base32: null as unknown as undefined,
      });
      expect(result.crypto).toBe(defaultCrypto);
      expect(result.base32).toBe(defaultBase32);
    });

    it("keeps plugins the caller gives", () => {
      const result = withDefaultPlugins({ crypto, base32 });
      expect(result.crypto).toBe(crypto);
      expect(result.base32).toBe(base32);
    });

    it("does not mutate the caller's options", () => {
      const options = { secret: "x" };
      withDefaultPlugins(options);
      expect(options).toEqual({ secret: "x" });
    });
  });
});
