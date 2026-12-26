export type {
  OTPPlugins,
  TOTPOptions,
  OTPGenerateOptions as OTPFunctionalOptions,
  OTPVerifyOptions as OTPVerifyFunctionalOptions,
} from "./types.js";

export {
  generateSecret,
  generateURI,
  generate,
  generateSync,
  verify,
  verifySync,
  type OTPStrategy,
  type VerifyResult,
} from "./functional.js";

export {
  OTP,
  type OTPClassOptions,
  type OTPGenerateOptions,
  type OTPVerifyOptions,
  type OTPURIGenerateOptions,
} from "./class.js";

export type {
  Base32Plugin,
  CryptoPlugin,
  HashAlgorithm,
  OTPResult,
  OTPGuardrails,
  OTPGuardrailsConfig,
} from "@otplib/core";

export { HOTP } from "@otplib/hotp";
export { TOTP } from "@otplib/totp";

export {
  AlgorithmError,
  AlgorithmUnsupportedError,
  HMACError,
  createGuardrails,
  stringToBytes,
  wrapResult,
  wrapResultAsync,
} from "@otplib/core";
