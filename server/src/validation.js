import { z } from "zod";

export const registerSchema = z.object({
  name: z.string().trim().min(2, "Enter at least 2 characters for your name").max(80),
  email: z.email("Enter a valid email address"),
  password: z.string()
    .min(8, "Use at least 8 characters")
    .regex(/[A-Z]/, "Include at least one uppercase letter")
    .regex(/[0-9]/, "Include at least one number"),
  role: z.enum(["organizer", "exhibitor", "attendee"]),
  consent: z.boolean().refine(Boolean, "You must accept the data-storage consent")
});

export const loginSchema = z.object({
  email: z.email("Enter a valid email address"),
  password: z.string().min(1, "Enter your password")
});

export const eventSchema = z.object({
  title: z.string().min(3).max(120),
  date: z.coerce.date(),
  endDate: z.coerce.date().optional(),
  location: z.string().min(2),
  description: z.string().min(10),
  theme: z.string().optional(),
  category: z.string().optional(),
  capacity: z.coerce.number().int().positive().optional(),
  status: z.enum(["draft", "published", "cancelled"]).default("draft")
});

export const validate = (schema) => (req, res, next) => {
  const result = schema.safeParse(req.body);
  if (!result.success) {
    const errors = result.error.issues.map((issue) => ({ field: issue.path.join("."), message: issue.message }));
    return res.status(400).json({
      message: errors[0]?.message || "Please check the submitted information",
      errors
    });
  }
  req.validated = result.data;
  return next();
};
