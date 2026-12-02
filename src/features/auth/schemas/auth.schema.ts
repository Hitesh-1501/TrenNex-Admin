import { z } from 'zod';

export const emailSchema = z.email('Enter a valid email address.');
export const loginSchema = z.object({
  email: emailSchema,
  password: z.string().min(1, 'Enter your password.'),
});
export const resetSchema = z.object({ email: emailSchema });
export type LoginValues = z.infer<typeof loginSchema>;
export type ResetValues = z.infer<typeof resetSchema>;
