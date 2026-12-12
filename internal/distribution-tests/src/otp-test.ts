/**
 * @otplib/otp distribution test suite
 *
 * Runs the otplib distribution suite against the built @otplib/otp, with the
 * crypto and Base32 plugins bound explicitly since it has no defaults.
 */

import { TOTP } from "@otplib/totp";
import * as otp from "@otplib/otp";

import { createOtplibDistributionTests } from "./otplib-test.ts";

import type { OtplibDistributionTestContext } from "./otplib-test.ts";

export function createOtpDistributionTests(
  ctx: Omit<OtplibDistributionTestContext, "otplib" | "label">,
): void {
  const { crypto, base32 } = ctx;

  class BoundOTP extends otp.OTP {
    constructor(options: Omit<otp.OTPClassOptions, "crypto" | "base32"> = {}) {
      super({ crypto, base32, ...options });
    }
  }

  createOtplibDistributionTests({
    ...ctx,
    label: "@otplib/otp Distribution",
    otplib: {
      generateSecret: (options) => otp.generateSecret({ crypto, base32, ...options }),
      generateURI: otp.generateURI,
      generate: (options) => otp.generate({ crypto, base32, ...options }),
      generateSync: (options) => otp.generateSync({ crypto, base32, ...options }),
      verify: (options) => otp.verify({ crypto, base32, ...options }),
      verifySync: (options) => otp.verifySync({ crypto, base32, ...options }),
      TOTP,
      OTP: BoundOTP,
    },
  });
}
