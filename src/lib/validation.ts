import { z } from "zod";

import { COUNTRIES } from "./countries";

export const ACCOUNT_TYPES = ["personal", "student", "salary_earner", "business", "company"] as const;
export type AccountType = (typeof ACCOUNT_TYPES)[number];

export const ACCOUNT_TYPE_LABELS: Record<AccountType, string> = {
  personal: "Personal",
  student: "Student",
  salary_earner: "Salary Earner",
  business: "Business",
  company: "Company",
};

export const emailSchema = z
  .string()
  .trim()
  .min(1, "Enter your email address")
  .max(255, "Email is too long")
  .email("Enter a valid email address");

/** Accepts international numbers like +234 801 234 5678; returns digits with a leading +. */
export const phoneSchema = z
  .string()
  .trim()
  .regex(/^\+?[0-9\s()-]{7,20}$/, "Enter a valid phone number, including country code")
  .transform((v) => `+${v.replace(/\D/g, "")}`)
  .refine((v) => v.length >= 8 && v.length <= 16, "Enter a valid phone number, including country code");

export const passwordSchema = z
  .string()
  .min(8, "Use at least 8 characters")
  .max(72, "Use 72 characters or fewer")
  .regex(/[A-Za-z]/, "Include at least one letter")
  .regex(/[0-9]/, "Include at least one number");

export const registerSchema = z
  .object({
    accountType: z.enum(ACCOUNT_TYPES, { errorMap: () => ({ message: "Choose an account type" }) }),
    email: emailSchema,
    phone: z.union([z.literal(""), phoneSchema]),
    password: passwordSchema,
    confirmPassword: z.string(),
    acceptTerms: z.literal(true, { errorMap: () => ({ message: "Please accept the terms to continue" }) }),
  })
  .refine((d) => d.password === d.confirmPassword, {
    path: ["confirmPassword"],
    message: "Passwords don't match",
  });

const nameField = (label: string) =>
  z
    .string()
    .trim()
    .min(1, `Enter your ${label}`)
    .max(80, `${label.charAt(0).toUpperCase()}${label.slice(1)} is too long`)
    .regex(/^[\p{L}][\p{L}\p{M}' .-]*$/u, `Use letters only for your ${label}`);

export const legalNameSchema = z.object({
  legal_first_name: nameField("first name"),
  legal_middle_name: z.union([z.literal(""), nameField("middle name")]),
  legal_last_name: nameField("last name"),
});

export function isValidDob(value: string, today = new Date()): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const d = new Date(`${value}T00:00:00Z`);
  if (Number.isNaN(d.getTime()) || d.toISOString().slice(0, 10) !== value) return false;
  const oldest = new Date(Date.UTC(today.getUTCFullYear() - 120, 0, 1));
  return d < today && d >= oldest;
}

export const identitySchema = z.object({
  date_of_birth: z.string().refine((v) => isValidDob(v), "Enter a valid date of birth"),
  country: z.enum(COUNTRIES.map((c) => c.code) as [string, ...string[]], {
    errorMap: () => ({ message: "Choose your country" }),
  }),
});

export const addressSchema = (postalRequired: boolean) =>
  z.object({
    address_line1: z.string().trim().min(3, "Enter your street address").max(120, "Address is too long"),
    address_line2: z.string().trim().max(120, "Address is too long"),
    city: z.string().trim().min(2, "Enter your city or town").max(80, "City is too long"),
    state_region: z.string().trim().min(2, "This field is required").max(80, "This is too long"),
    postal_code: postalRequired
      ? z.string().trim().min(3, "This field is required").max(16, "This is too long")
      : z.string().trim().max(16, "This is too long"),
  });

export function fieldErrors<K extends string = string>(error: z.ZodError): Partial<Record<K, string>> {
  const out: Partial<Record<string, string>> = {};
  for (const issue of error.issues) {
    const key = String(issue.path[0] ?? "form");
    if (!out[key]) out[key] = issue.message;
  }
  return out as Partial<Record<K, string>>;
}
