/**
 * otplib tests for Node.js/Vitest
 *
 * Uses the shared @otplib/otp test suite, relying on this package's default
 * plugins wherever the suite leaves them out.
 */
import { describe, it, expect, vi, afterEach } from "vitest";
import { OTP as BaseOTP } from "@otplib/otp";
import { NobleCryptoPlugin } from "@otplib/plugin-crypto-noble";
import { ScureBase32Plugin } from "@otplib/plugin-base32-scure";
import { TOTP } from "@otplib/totp";
import {
  AlgorithmError as CoreAlgorithmError,
  AlgorithmUnsupportedError as CoreAlgorithmUnsupportedError,
  HMACError as CoreHMACError,
  // Not re-exported by otplib, so these come from core
  Base32PluginMissingError,
  CryptoPluginMissingError,
} from "@otplib/core";
import {
  AlgorithmError,
  AlgorithmUnsupportedError,
  HMACError,
  generateSecret,
  generateURI,
  generate,
  generateSync,
  verify,
  verifySync,
  OTP,
  createGuardrails,
} from "./index.js";
import { TEST_SECRET_GUARDRAILS } from "@repo/testing";
// The shared suite lives with the API it tests, in @otplib/otp
import { createOtplibTests } from "../../otp/src/index-test.ts";

describe("error exports", () => {
  it("re-exports the relevant @otplib/core error constructors", () => {
    expect(AlgorithmError).toBe(CoreAlgorithmError);
    expect(AlgorithmUnsupportedError).toBe(CoreAlgorithmUnsupportedError);
    expect(HMACError).toBe(CoreHMACError);
  });
});

createOtplibTests({
  describe,
  it,
  expect,
  crypto: new NobleCryptoPlugin(),
  base32: new ScureBase32Plugin(),
  otplib: {
    generateSecret,
    generateURI,
    generate,
    generateSync,
    verify,
    verifySync,
    TOTP,
    OTP,
  },
});

describe("guardrails integration", () => {
  const secret = TEST_SECRET_GUARDRAILS;

  it("should allow custom guardrails in generate", async () => {
    const strictGuardrails = createGuardrails({
      MIN_SECRET_BYTES: 100,
      MAX_SECRET_BYTES: 200,
    });

    await expect(generate({ secret, guardrails: strictGuardrails })).rejects.toThrow();
  });

  it("should allow custom guardrails in generateSync", () => {
    const strictGuardrails = createGuardrails({
      MIN_SECRET_BYTES: 100,
      MAX_SECRET_BYTES: 200,
    });

    expect(() => generateSync({ secret, guardrails: strictGuardrails })).toThrow();
  });

  it("should allow custom guardrails in verify", async () => {
    const strictGuardrails = createGuardrails({
      MIN_SECRET_BYTES: 100,
      MAX_SECRET_BYTES: 200,
    });

    const token = await generate({ secret });

    await expect(verify({ secret, token, guardrails: strictGuardrails })).rejects.toThrow();
  });

  it("should allow custom guardrails in verifySync", () => {
    const strictGuardrails = createGuardrails({
      MIN_SECRET_BYTES: 100,
      MAX_SECRET_BYTES: 200,
    });

    const token = generateSync({ secret });

    expect(() => verifySync({ secret, token, guardrails: strictGuardrails })).toThrow();
  });

  it("should work with OTP class", async () => {
    const otp = new OTP();
    const strictGuardrails = createGuardrails({
      MIN_SECRET_BYTES: 100,
      MAX_SECRET_BYTES: 200,
    });

    await expect(otp.generate({ secret, guardrails: strictGuardrails })).rejects.toThrow();
  });

  it("should use class guardrails when provided in constructor", async () => {
    const strictGuardrails = createGuardrails({
      MIN_SECRET_BYTES: 100,
      MAX_SECRET_BYTES: 200,
    });
    const otp = new OTP({ guardrails: strictGuardrails });

    await expect(otp.generate({ secret })).rejects.toThrow();
  });

  it("should allow per-call guardrails overrides in OTP class", async () => {
    const strictGuardrails = createGuardrails({
      MIN_SECRET_BYTES: 100,
      MAX_SECRET_BYTES: 200,
    });
    const lenientGuardrails = createGuardrails({
      MIN_SECRET_BYTES: 1,
    });
    const otp = new OTP({ guardrails: strictGuardrails });

    await expect(otp.generate({ secret, guardrails: lenientGuardrails })).resolves.toBeTypeOf(
      "string",
    );
  });
});

describe("default plugins", () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("OTP extends the @otplib/otp class", () => {
    expect(new OTP()).toBeInstanceOf(BaseOTP);
  });

  it("uses the noble crypto plugin when none is given", async () => {
    const hmac = vi.spyOn(NobleCryptoPlugin.prototype, "hmac");

    const token = await generate({ secret: TEST_SECRET_GUARDRAILS });
    await verify({ secret: TEST_SECRET_GUARDRAILS, token });
    generateSync({ secret: TEST_SECRET_GUARDRAILS });
    await new OTP().generate({ secret: TEST_SECRET_GUARDRAILS });

    expect(hmac).toHaveBeenCalledTimes(4);
  });

  it("uses the given crypto plugin instead of the default", async () => {
    const hmac = vi.spyOn(NobleCryptoPlugin.prototype, "hmac");
    const custom = {
      name: "custom",
      hmac: () => new Uint8Array(20),
      randomBytes: (length: number) => new Uint8Array(length),
      constantTimeEqual: (a: string | Uint8Array, b: string | Uint8Array) => a === b,
    };

    await generate({ secret: TEST_SECRET_GUARDRAILS, crypto: custom });

    expect(hmac).not.toHaveBeenCalled();
  });
});

// otplib has always treated a `null` plugin differently by path. generate and
// verify fall back to the default, while generateSecret, functional or on the
// class, passes it to the plugin check, which rejects it.
describe("null plugins", () => {
  const nullPlugin = null as unknown as undefined;

  it("generateSecret rejects a null crypto or Base32 plugin", () => {
    expect(() => generateSecret({ crypto: nullPlugin })).toThrow(CryptoPluginMissingError);
    expect(() => generateSecret({ base32: nullPlugin })).toThrow(Base32PluginMissingError);
  });

  it("generateSecret still uses the defaults when the options are null", () => {
    expect(generateSecret(null as unknown as undefined)).toMatch(/^[A-Z2-7]{32}$/);
  });

  it("the OTP class's generateSecret rejects a null crypto or Base32 plugin", () => {
    expect(() => new OTP({ crypto: nullPlugin }).generateSecret()).toThrow(
      CryptoPluginMissingError,
    );
    expect(() => new OTP({ base32: nullPlugin }).generateSecret()).toThrow(
      Base32PluginMissingError,
    );
  });

  it("generate and verify use the defaults for a null plugin, functional and on the class", async () => {
    // A fixed epoch keeps every call in one time step, whatever the clock says
    const epoch = 1_700_000_000;
    const secret = TEST_SECRET_GUARDRAILS;
    const options = { secret, epoch, crypto: nullPlugin, base32: nullPlugin };
    const token = await generate(options);

    expect(generateSync(options)).toBe(token);
    expect((await verify({ ...options, token })).valid).toBe(true);
    expect(verifySync({ ...options, token }).valid).toBe(true);

    const otp = new OTP({ crypto: nullPlugin, base32: nullPlugin });
    expect(await otp.generate({ secret, epoch })).toBe(token);
    expect((await otp.verify({ secret, epoch, token })).valid).toBe(true);
  });

  // On main each plugin was read once. A getter whose later reads differ, such
  // as a one-shot loader, must still give generateSecret the caller's plugin.
  describe.each([undefined, null])("a plugin getter that later returns %s", (later) => {
    // Real HMAC, with all-zero random bytes so the secret shows which plugin ran
    const plugin = new (class extends NobleCryptoPlugin {
      override randomBytes(length: number): Uint8Array {
        return new Uint8Array(length);
      }
    })();
    let reads = 0;
    const options = () => {
      reads = 0;
      return {
        get crypto() {
          reads++;
          return reads === 1 ? plugin : (later as unknown as undefined);
        },
      };
    };

    it("is read once by generateSecret", () => {
      expect(generateSecret(options())).toBe("A".repeat(32));
      expect(reads).toBe(1);
    });

    it("is read once by the OTP class, for generateSecret and generate", async () => {
      const otp = new OTP(options());
      expect(otp.generateSecret()).toBe("A".repeat(32));
      await otp.generate({ secret: TEST_SECRET_GUARDRAILS });
      expect(reads).toBe(1);
    });
  });

  // Methods run with `this` set to the wrapper, not the instance, so state
  // kept in a #private field can't be read. On main every method worked.
  describe.each([
    ["a Proxy", (otp: OTP) => new Proxy(otp, {})],
    ["Object.create", (otp: OTP) => Object.create(otp) as OTP],
  ])("an OTP reached through %s", (_, wrap) => {
    it("generates a secret", () => {
      expect(wrap(new OTP()).generateSecret()).toMatch(/^[A-Z2-7]{32}$/);
    });

    it("still rejects a null plugin in generateSecret", () => {
      const nullPlugin = null as unknown as undefined;
      expect(() => wrap(new OTP({ crypto: nullPlugin })).generateSecret()).toThrow(
        CryptoPluginMissingError,
      );
    });

    it("generates and verifies a token", async () => {
      const otp = wrap(new OTP());
      const epoch = 1_700_000_000;
      const token = await otp.generate({ secret: TEST_SECRET_GUARDRAILS, epoch });
      expect((await otp.verify({ secret: TEST_SECRET_GUARDRAILS, epoch, token })).valid).toBe(true);
    });
  });

  it("keeps the same own enumerable keys on an OTP instance as before", () => {
    expect(Object.keys(new OTP())).toEqual(["strategy", "crypto", "base32", "guardrails"]);
  });

  it("the OTP class's generateSecret uses the plugins it was given", () => {
    const randomBytes = vi.fn((length: number) => new Uint8Array(length));
    const crypto = { ...new NobleCryptoPlugin(), name: "custom", randomBytes } as never;

    expect(new OTP({ crypto }).generateSecret(16)).toBe("A".repeat(26));
    expect(randomBytes).toHaveBeenCalledWith(16);
  });
});

describe("options exposed through getters", () => {
  // Classes expose options through accessors on the prototype, often backed by
  // private fields. A spread copies only own enumerable properties, so it would
  // drop every one of these fields.
  const secret = TEST_SECRET_GUARDRAILS;
  const epoch = 1_700_000_000;
  const timeStep = Math.floor(epoch / 30);

  it("OTP reads strategy and guardrails from getters", async () => {
    class ClassOptions {
      #strict = createGuardrails({ MIN_SECRET_BYTES: 100, MAX_SECRET_BYTES: 200 });
      get strategy() {
        return "hotp" as const;
      }
      get guardrails() {
        return this.#strict;
      }
    }

    const otp = new OTP(new ClassOptions());

    expect(otp.getStrategy()).toBe("hotp");
    await expect(otp.generate({ secret, counter: 0 })).rejects.toThrow();
  });

  it("generate reads every option from getters", async () => {
    class GenerateOptions {
      #secret = secret;
      get secret() {
        return this.#secret;
      }
      get strategy() {
        return "hotp" as const;
      }
      get counter() {
        return 5;
      }
      get digits() {
        return 8 as const;
      }
    }

    const expected = await generate({ secret, strategy: "hotp", counter: 5, digits: 8 });

    await expect(generate(new GenerateOptions())).resolves.toBe(expected);
    expect(generateSync(new GenerateOptions())).toBe(expected);
  });

  it("verify reads afterTimeStep from a getter", async () => {
    const token = await generate({ secret, epoch });

    class VerifyOptions {
      get secret() {
        return secret;
      }
      get token() {
        return token;
      }
      get epoch() {
        return epoch;
      }
      get afterTimeStep() {
        return timeStep;
      }
    }

    await expect(verify({ secret, token, epoch })).resolves.toMatchObject({ valid: true });
    await expect(verify(new VerifyOptions())).resolves.toMatchObject({ valid: false });
    expect(verifySync(new VerifyOptions())).toMatchObject({ valid: false });
  });

  it("generateSecret reads length from a getter", () => {
    class SecretOptions {
      get length() {
        return 32;
      }
    }

    expect(generateSecret(new SecretOptions())).toHaveLength(generateSecret({ length: 32 }).length);
    expect(generateSecret(new SecretOptions()).length).not.toBe(generateSecret().length);
  });
});
