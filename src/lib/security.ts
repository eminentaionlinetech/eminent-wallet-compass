import { z } from "zod";

/** Transaction PIN rules shared by the browser and the server. */

export const PIN_LENGTH = 4;
export const PIN_MAX_ATTEMPTS = 5;
export const PIN_LOCK_MINUTES = 15;

const SEQUENCES = ["0123456789", "9876543210"];

/** True for PINs that are easy to guess: all one digit (1111) or a straight run (1234, 4321). */
export function isWeakPin(pin: string): boolean {
  if (/^(\d)\1+$/.test(pin)) return true;
  return SEQUENCES.some((s) => s.includes(pin));
}

export function pinFormatError(pin: string): string | null {
  if (!/^\d{4}$/.test(pin)) return "Your PIN must be exactly 4 digits";
  if (isWeakPin(pin)) return "That PIN is too easy to guess. Avoid repeated digits or runs like 1234.";
  return null;
}

export const pinSchema = z.string().regex(/^\d{4}$/, "Your PIN must be exactly 4 digits");

export const setPinSchema = z
  .object({
    pin: pinSchema,
    confirmPin: pinSchema,
    currentPin: pinSchema.optional(),
  })
  .superRefine((v, ctx) => {
    const err = pinFormatError(v.pin);
    if (err) ctx.addIssue({ code: "custom", path: ["pin"], message: err });
    if (v.pin !== v.confirmPin) ctx.addIssue({ code: "custom", path: ["confirmPin"], message: "The PINs don't match" });
  });

export type SetPinResult =
  | { result: "set" | "changed" }
  | { result: "invalid_current"; attemptsLeft: number }
  | { result: "locked"; lockedUntil: string }
  | { result: "invalid_format" | "error" };

export type PinCheck =
  | { result: "ok" }
  | { result: "not_set" }
  | { result: "invalid"; attemptsLeft: number }
  | { result: "locked"; lockedUntil: string };

export function pinErrorMessage(check: Exclude<PinCheck, { result: "ok" }>): string {
  if (check.result === "not_set") return "Set up your transaction PIN in Security Settings first.";
  if (check.result === "locked")
    return `Too many wrong PINs. Your PIN is locked until ${new Date(check.lockedUntil).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}. Nothing was sent.`;
  return `Incorrect PIN. ${check.attemptsLeft} ${check.attemptsLeft === 1 ? "try" : "tries"} left before your PIN locks for ${PIN_LOCK_MINUTES} minutes. Nothing was sent.`;
}
