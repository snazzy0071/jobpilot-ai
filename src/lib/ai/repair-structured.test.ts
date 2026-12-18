import { describe, expect, it } from "vitest";
import { z } from "zod";
import { parseWithLengthRepair } from "@/lib/ai/repair-structured";

const schema = z.object({
  fixes: z.array(z.object({ message: z.string().min(1).max(10) })).max(2),
  summary: z.string().max(20),
});

describe("parseWithLengthRepair", () => {
  it("cuts strings and arrays that run past their limits", () => {
    const result = parseWithLengthRepair(schema, {
      fixes: [{ message: "this message is far too long" }, { message: "ok" }, { message: "extra" }],
      summary: "short",
    });
    expect(result.success).toBe(true);
    if (result.success) {
      expect(result.data.fixes).toHaveLength(2);
      expect(result.data.fixes[0].message.length).toBeLessThanOrEqual(10);
    }
  });

  it("still fails when a field is missing", () => {
    const result = parseWithLengthRepair(schema, { fixes: [{ message: "this message is far too long" }] });
    expect(result.success).toBe(false);
  });
});
