import { describe, it, expect } from "vitest";
import { fmt, getMonthYear, getCurrentMonthYear } from "@/lib/expense";

// The analysis functions (generateExpenseAdvice and calculateFinancialHealthScore)
// are not exported — they're internal to the module.  We test them indirectly
// through analyzeMonthlyExpenses, which is a good integration test.

describe("fmt()", () => {
  it("formats with ₹ and Indian locale", () => {
    expect(fmt(50000)).toBe("₹50,000");
  });

  it("formats zero", () => {
    expect(fmt(0)).toBe("₹0");
  });

  it("rounds and formats decimals", () => {
    expect(fmt(1234.56)).toBe("₹1,235");
  });
});

describe("getMonthYear()", () => {
  it("returns formatted month and year", () => {
    // January 2026
    expect(getMonthYear(2026, 1)).toMatch(/Jan 2026/);
  });

  it("handles December", () => {
    expect(getMonthYear(2026, 12)).toMatch(/Dec 2026/);
  });

  it("handles mid-year months", () => {
    expect(getMonthYear(2026, 6)).toMatch(/Jun 2026/);
  });
});

describe("getCurrentMonthYear()", () => {
  it("returns an object with year and month", () => {
    const result = getCurrentMonthYear();
    expect(result).toHaveProperty("year");
    expect(result).toHaveProperty("month");
    expect(typeof result.year).toBe("number");
    expect(typeof result.month).toBe("number");
    expect(result.month).toBeGreaterThanOrEqual(1);
    expect(result.month).toBeLessThanOrEqual(12);
  });
});
