import "server-only";
import { randomInt } from "node:crypto";
import { secretHash } from "@/lib/auth/secret-hash";
import { countRecoveryCodeHashes, deleteRecoveryCodeHashes, replaceRecoveryCodeHashes, spendRecoveryCodeHash } from "./queries";

const ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
const COUNT = 10;
/** two groups of five, shown with a dash and typed with or without it */
const SHAPE = /^[A-Za-z2-9]{5}-?[A-Za-z2-9]{5}$/;

const normalize = (value: string): string => value.replace(/[\s-]/g, "").toUpperCase();
const hash = (value: string): string => secretHash("merchant-recovery", normalize(value));

export const looksLikeRecoveryCode = (value: string): boolean => SHAPE.test(value.trim());

function newCode(): string {
  const group = (): string => Array.from({ length: 5 }, () => ALPHABET[randomInt(ALPHABET.length)]).join("");
  return `${group()}-${group()}`;
}

/** ten new codes replace any older ones. the plain codes are shown once and never stored */
export async function issueRecoveryCodes(userId: string): Promise<string[]> {
  const codes = Array.from({ length: COUNT }, newCode);
  await replaceRecoveryCodeHashes(userId, codes.map(hash));
  return codes;
}

export const recoveryCodesLeft = (userId: string): Promise<number> => countRecoveryCodeHashes(userId);

export const spendRecoveryCode = (userId: string, code: string): Promise<boolean> => spendRecoveryCodeHash(userId, hash(code));

export const clearRecoveryCodes = (userId: string): Promise<void> => deleteRecoveryCodeHashes(userId);
