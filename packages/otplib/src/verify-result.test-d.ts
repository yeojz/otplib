// Type-level tests for the verify result exports of the main entry.
// Checked by `pnpm typecheck` (tsc); vitest does not run this file and
// coverage excludes it.
import type { VerifyResult as ClassVerifyResult } from "./class.js";
import type { VerifyResult as FunctionalVerifyResult } from "./functional.js";
import type {
  HOTPVerifyResult,
  OTPVerifyResult,
  TOTPVerifyResult,
  VerifyResult,
  verify,
  verifySync,
  OTP,
} from "./index.js";
import type { VerifyResult as HOTPPackageVerifyResult } from "@otplib/hotp";
import type { VerifyResult as TOTPPackageVerifyResult } from "@otplib/totp";

type Equal<A, B> =
  (<T>() => T extends A ? 1 : 2) extends <T>() => T extends B ? 1 : 2 ? true : false;
type Assert<T extends true> = T;

// The verification APIs of the main entry return OTPVerifyResult.
export type VerifyReturns = Assert<Equal<Awaited<ReturnType<typeof verify>>, OTPVerifyResult>>;
export type VerifySyncReturns = Assert<Equal<ReturnType<typeof verifySync>, OTPVerifyResult>>;
export type ClassVerifyReturns = Assert<Equal<Awaited<ReturnType<OTP["verify"]>>, OTPVerifyResult>>;
export type ClassVerifySyncReturns = Assert<Equal<ReturnType<OTP["verifySync"]>, OTPVerifyResult>>;

// OTPVerifyResult is the union of the TOTP and HOTP results.
export type UnionShape = Assert<Equal<OTPVerifyResult, TOTPVerifyResult | HOTPVerifyResult>>;
export type TOTPNamed = Assert<Equal<TOTPVerifyResult, TOTPPackageVerifyResult>>;
export type HOTPNamed = Assert<Equal<HOTPVerifyResult, HOTPPackageVerifyResult>>;

// The subpaths keep `VerifyResult` as the same union.
export type FunctionalAlias = Assert<Equal<FunctionalVerifyResult, OTPVerifyResult>>;
export type ClassAlias = Assert<Equal<ClassVerifyResult, OTPVerifyResult>>;

// The root `VerifyResult` stays TOTP-only in v13.
export type RootVerifyResultIsTOTP = Assert<Equal<VerifyResult, TOTPPackageVerifyResult>>;

export async function usage(secret: string, token: string, v: typeof verify): Promise<void> {
  const result: OTPVerifyResult = await v({ secret, token });

  if (result.valid) {
    const delta: number = result.delta;
    void delta;

    // @ts-expect-error epoch is TOTP-only and needs narrowing past `valid`
    void result.epoch;

    if ("timeStep" in result) {
      const timeStep: number = result.timeStep;
      const epoch: number = result.epoch;
      void timeStep;
      void epoch;
    }
  }

  // @ts-expect-error the union is not assignable to the TOTP-only root type
  const totpOnly: VerifyResult = result;
  void totpOnly;
}
