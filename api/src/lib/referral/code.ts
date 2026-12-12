// api/src/lib/referral/code.ts — the code of a referral link /r/<code> (stored in User.refCode).
import { randomInt } from "crypto";

/** a–z and 2–9 without the look-alikes 0 o 1 l i. */
export const REF_CODE_ALPHABET = "abcdefghjkmnpqrstuvwxyz23456789";
export const REF_CODE_LENGTH = 8;

export const newRefCode = (): string =>
  Array.from({ length: REF_CODE_LENGTH }, () => REF_CODE_ALPHABET[randomInt(REF_CODE_ALPHABET.length)]).join("");

const RE = new RegExp(`^[${REF_CODE_ALPHABET}]{${REF_CODE_LENGTH}}$`);
export const isRefCode = (s: string): boolean => RE.test(s);
