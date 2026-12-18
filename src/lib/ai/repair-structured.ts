import { z } from "zod";

/**
 * Models sometimes overshoot a length limit in a structured answer (a 260-character tip where the schema allows 240,
 * or 31 keywords where it allows 30). Failing the whole answer for that showed users "Something went wrong", so
 * strings that are too long are cut to the limit and arrays that are too long are trimmed, then the answer is
 * checked again. Anything else wrong (a missing field, a wrong type) still fails.
 */
export function parseWithLengthRepair<T>(
  schema: z.ZodType<T>,
  input: unknown,
): ReturnType<z.ZodType<T>["safeParse"]> {
  const first = schema.safeParse(input);
  if (first.success) return first;

  const fixable = first.error.issues.filter(
    (issue) => issue.code === "too_big" && (issue.origin === "string" || issue.origin === "array"),
  );
  if (fixable.length === 0 || fixable.length !== first.error.issues.length) return first;

  const copy: unknown = structuredClone(input);
  for (const issue of fixable) {
    if (issue.code !== "too_big" || issue.path.length === 0) return first;
    const parentPath = issue.path.slice(0, -1);
    const key = issue.path[issue.path.length - 1] as string | number;
    let parent: unknown = copy;
    for (const part of parentPath) {
      if (parent === null || typeof parent !== "object") return first;
      parent = (parent as Record<string | number, unknown>)[part as string | number];
    }
    if (parent === null || typeof parent !== "object") return first;
    const container = parent as Record<string | number, unknown>;
    const value = container[key];
    const max = Number(issue.maximum);
    if (typeof value === "string") {
      container[key] = value.length > max ? `${value.slice(0, Math.max(0, max - 1)).trimEnd()}…` : value;
    } else if (Array.isArray(value)) {
      container[key] = value.slice(0, max);
    } else {
      return first;
    }
  }
  return schema.safeParse(copy);
}
