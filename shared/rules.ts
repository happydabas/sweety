import { z } from "zod";
export const slots = [
  "Morning (fasting)",
  "After breakfast",
  "After lunch",
  "After dinner",
];
export const validDay = (today: string) =>
  z.iso
    .date("Choose a valid date.")
    .refine((d) => d <= today, "Date cannot be in the future.");
export const reading = (today: string) =>
  z.object({
    value: z
      .number("Please enter a glucose value.")
      .int("Please enter a whole number.")
      .min(40, "Value must be between 40 and 600 mg/dl.")
      .max(600, "Value must be between 40 and 600 mg/dl."),
    day: validDay(today),
    slot: z.int().min(0).max(3),
  });
