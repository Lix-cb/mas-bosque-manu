import { z } from 'zod';

import { badRequest } from './errors.ts';

/** Validates untrusted input and throws a 400 with the list of problems. */
export function parse<T extends z.ZodType>(schema: T, data: unknown): z.infer<T> {
  const result = schema.safeParse(data);
  if (!result.success) {
    throw badRequest(
      'Revisa los datos enviados.',
      result.error.issues.map((issue) => ({ path: issue.path.map(String).join('.'), message: issue.message })),
    );
  }
  return result.data;
}

/** Trimmed text with length limits. Empty strings become null when `optional` is set. */
export const text = (min: number, max: number) => z.string().trim().min(min).max(max);

export const optionalText = (max: number) =>
  z
    .string()
    .trim()
    .max(max)
    .nullish()
    .transform((value) => (value ? value : null));

/** Position on the schematic plan, from 0 to 1. */
export const mapPosition = z.number().min(0).max(1).nullish().transform((value) => value ?? null);

export const slug = z
  .string()
  .trim()
  .min(2)
  .max(60)
  .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, 'Usa minúsculas, números y guiones.');

export const actionId = z.uuid();
