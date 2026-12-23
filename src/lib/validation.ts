import { z } from "zod";

export const INDIAN_STATES = [
  "Andaman and Nicobar Islands", "Andhra Pradesh", "Arunachal Pradesh", "Assam", "Bihar", "Chandigarh", "Chhattisgarh",
  "Dadra and Nagar Haveli and Daman and Diu", "Delhi", "Goa", "Gujarat", "Haryana", "Himachal Pradesh", "Jammu and Kashmir",
  "Jharkhand", "Karnataka", "Kerala", "Ladakh", "Lakshadweep", "Madhya Pradesh", "Maharashtra", "Manipur", "Meghalaya",
  "Mizoram", "Nagaland", "Odisha", "Puducherry", "Punjab", "Rajasthan", "Sikkim", "Tamil Nadu", "Telangana", "Tripura",
  "Uttar Pradesh", "Uttarakhand", "West Bengal",
] as const;

export const BOARDS = ["CBSE", "ICSE", "State", "IB", "Cambridge", "Other"] as const;

const name = (label: string) =>
  z.string().trim().min(1, `${label} is required`).max(60, `${label} is too long`)
    .regex(/^[\p{L} .'-]+$/u, `${label} can only contain letters, spaces, . ' -`);
const optName = z.string().trim().max(100).regex(/^[\p{L} .'-]*$/u, "Use letters only").optional().or(z.literal(""));
const phone = z.string().trim().transform((s) => s.replace(/[\s-]/g, "").replace(/^(\+91|91|0)(?=\d{10}$)/, ""))
  .pipe(z.string().regex(/^[6-9]\d{9}$/, "Enter a 10-digit Indian mobile number"));
const optPhone = z.string().trim().optional().or(z.literal(""))
  .transform((s) => (s ?? "").replace(/[\s-]/g, "").replace(/^(\+91|91|0)(?=\d{10}$)/, ""))
  .pipe(z.string().regex(/^([6-9]\d{9})?$/, "Enter a 10-digit Indian mobile number"));

/** Shown when none of the three parent / guardian names is filled in. */
export const PARENT_NAMES_MESSAGE = "Fill in at least one name: father, mother or guardian";

/**
 * Rule: at least one of father's, mother's or guardian's name must be filled in (spaces do not count).
 * Used by registration and the Account page; the database enforces the same rule.
 * The error is reported on "parent_names" so the form can mark all three boxes.
 */
const hasParentName = (p: { father_name?: string; mother_name?: string; guardian_name?: string }) =>
  [p.father_name, p.mother_name, p.guardian_name].some((v) => typeof v === "string" && v.trim() !== "");
const oneParentName = {
  message: PARENT_NAMES_MESSAGE, path: ["parent_names"],
  when: () => true, // report it together with the step's other errors, not only after they are fixed
};

/** Field groups for each step of the registration wizard. */
export const stepSchemas = {
  student: z.object({
    first_name: name("First name"),
    last_name: name("Last name"),
    date_of_birth: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Choose a date of birth").refine((d) => {
      const age = (Date.now() - new Date(d).getTime()) / (365.25 * 864e5);
      return age >= 6 && age <= 16;
    }, "The student should be between 6 and 16 years old"),
    gender: z.enum(["female", "male", "other", "prefer_not"]).optional().or(z.literal("")),
    grade: z.coerce.number().int().refine((g) => [3, 4, 5, 6, 7, 8].includes(g), "Choose a class"),
  }),
  school: z.object({
    // Required: teachers see the students of their own school (matched by this name).
    school_name: z.string().trim().min(2, "School name is required").max(160),
    school_board: z.enum(BOARDS).optional().or(z.literal("")),
    school_city: z.string().trim().min(2, "School city is required").max(80),
    section: z.string().trim().max(10).optional().or(z.literal("")),
    roll_number: z.string().trim().max(20).optional().or(z.literal("")),
  }),
  address: z.object({
    address_line1: z.string().trim().min(3, "House / street is required").max(200),
    address_line2: z.string().trim().max(200).optional().or(z.literal("")),
    city: z.string().trim().min(2, "City / town is required").max(80),
    district: z.string().trim().max(80).optional().or(z.literal("")),
    state: z.enum(INDIAN_STATES, { message: "Choose a state" }),
    pincode: z.string().trim().regex(/^[1-9]\d{5}$/, "Enter a 6-digit PIN code"),
  }),
  parents: z.object({
    father_name: optName,
    mother_name: optName,
    guardian_name: optName,
    registered_by: z.enum(["father", "mother", "guardian"], { message: "Tell us who is registering" }),
    parent_phone: phone,
    alt_phone: optPhone,
    parent_email: z.string().trim().toLowerCase().email("Enter a valid email"),
  }).refine(hasParentName, oneParentName),
  account: z.object({
    email: z.string().trim().toLowerCase().email("Enter a valid email"),
    password: z.string().min(10, "Use at least 10 characters")
      .regex(/[A-Za-z]/, "Add a letter").regex(/\d/, "Add a number"),
    confirm_password: z.string(),
    parent_consent: z.literal("on", { message: "A parent or guardian must agree to continue" }),
    camera_consent: z.literal("on").optional(),
    updates_opt_in: z.literal("on").optional(),
    terms: z.literal("on", { message: "Please accept the terms" }),
  }).refine((a) => a.password === a.confirm_password, { message: "Passwords do not match", path: ["confirm_password"] }),
};

export type StepKey = keyof typeof stepSchemas;
export const STEP_ORDER: StepKey[] = ["student", "school", "address", "parents", "account"];

export function fieldErrors(error: z.ZodError): Record<string, string> {
  const out: Record<string, string> = {};
  for (const issue of error.issues) {
    const k = String(issue.path[0] ?? "_");
    if (!out[k]) out[k] = issue.message;
  }
  return out;
}

/** Fields a student/parent may edit later on the Account page (not class, DOB or consent). */
export const profileUpdateSchema = z.object({
  school_name: stepSchemas.school.shape.school_name,
  school_board: stepSchemas.school.shape.school_board,
  school_city: stepSchemas.school.shape.school_city,
  section: stepSchemas.school.shape.section,
  roll_number: stepSchemas.school.shape.roll_number,
  ...stepSchemas.address.shape,
  father_name: optName,
  mother_name: optName,
  guardian_name: optName,
  parent_phone: phone,
  alt_phone: optPhone,
  parent_email: z.string().trim().toLowerCase().email("Enter a valid email"),
  updates_opt_in: z.literal("on").optional(),
}).refine(hasParentName, oneParentName);
