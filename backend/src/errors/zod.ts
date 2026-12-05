import type { ZodError } from "zod";

export function formatZodErrors(
  error: ZodError
): Record<string, string[]> {
  const errors: Record<string, string[]> = {};

  for (const issue of error.issues) {
    const field =
      issue.path.length > 0
        ? issue.path.map((segment) => String(segment)).join(".")
        : "_root";

    const messages = errors[field] ?? [];
    messages.push(issue.message);
    errors[field] = messages;
  }

  if (Object.keys(errors).length === 0) {
    errors._root = [error.message];
  }

  return errors;
}
