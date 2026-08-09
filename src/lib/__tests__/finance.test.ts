import { describe, it, expect } from "vitest";
import { analyze, fmt } from "@/lib/finance";

describe("analyze()", () => {
  const makeInput = (
    overrides: Partial<Parameters<typeof analyze>[0]> = {},
  ) => ({
    salary: 80000,
    expenses: 35000,
    emi: 12000,
    savings: 150000,
    price: 50000,
    fundingMode: "savings" as const,
    emiMonths: 12,
    ...overrides,
  });

  describe("verdict: go", () => {
    it("is 'go' when EMI under 25% and cushion above 3mo", () => {
      const result = analyze({
        salary: 200000,
        expenses: 50000,
        emi: 10000,
        savings: 500000,
        price: 50000,
        fundingMode: "savings" as const,
        emiMonths: 12,
      });
      // emiRatioAfter: 5% ✓, cushion after: 9mo ✓
      expect(result.verdict).toBe("go");
      expect(result.emiRatioAfter).toBeLessThan(25);
      expect(result.emergencyMonthsAfter).toBeGreaterThanOrEqual(3);
    });
  });

  describe("verdict: caution", () => {
    it("is 'caution' when cushion drops below 3mo", () => {
      const result = analyze(makeInput());
      // cushion after: (150000-50000)/35000 = 2.85mo
      expect(result.emergencyMonthsAfter).toBeLessThan(3);
      expect(result.verdict).toBe("caution");
    });

    it("is 'caution' when EMI ratio crosses 25%", () => {
      const result = analyze({
        salary: 60000,
        expenses: 20000,
        emi: 14000,
        savings: 100000,
        price: 60000,
        fundingMode: "emi" as const,
        emiMonths: 12,
      });
      // 14000 + 5000 = 19000 / 60000 = 31.6% — between 25-35%
      expect(result.emiRatioAfter).toBeGreaterThanOrEqual(25);
      expect(result.verdict).toBe("caution");
    });
  });

  describe("verdict: stop", () => {
    it("is 'stop' when EMI ratio exceeds 35%", () => {
      const result = analyze({
        salary: 50000,
        expenses: 20000,
        emi: 15000,
        savings: 100000,
        price: 120000,
        fundingMode: "emi" as const,
        emiMonths: 6,
      });
      // 15000 + 20000 = 35000 / 50000 = 70%
      expect(result.verdict).toBe("stop");
      expect(result.emiRatioAfter).toBeGreaterThan(35);
    });

    it("is 'stop' when purchase exceeds savings entirely", () => {
      const result = analyze(makeInput({ savings: 30000, price: 50000 }));
      expect(result.verdict).toBe("stop");
      expect(result.coachNotes).toEqual(
        expect.arrayContaining([
          expect.stringContaining("exceeds your savings"),
        ]),
      );
    });
  });

  describe("EMI ratio calculations", () => {
    it("calculates emiRatioBefore correctly", () => {
      expect(analyze(makeInput()).emiRatioBefore).toBeCloseTo(15, 0);
    });

    it("is unchanged in savings mode", () => {
      const r = analyze(makeInput());
      expect(r.emiRatioAfter).toBeCloseTo(r.emiRatioBefore, 1);
    });

    it("increases in EMI mode", () => {
      const r = analyze(
        makeInput({ fundingMode: "emi" as const, newEmi: 5000 }),
      );
      // emiAfter = 12000 + 5000 = 17000 → 21.25%
      expect(r.emiRatioAfter).toBeCloseTo(21.25, 1);
    });

    it("returns 0% when salary is 0", () => {
      const r = analyze(makeInput({ salary: 0 }));
      expect(r.emiRatioBefore).toBe(0);
      expect(r.emiRatioAfter).toBe(0);
    });
  });

  describe("emergency months", () => {
    it("calculates cushion correctly", () => {
      expect(analyze(makeInput()).emergencyMonthsBefore).toBeCloseTo(4.28, 1);
    });

    it("drops in savings mode", () => {
      const r = analyze(makeInput());
      expect(r.emergencyMonthsAfter).toBeLessThan(r.emergencyMonthsBefore);
    });

    it("returns 0 when expenses are 0", () => {
      const r = analyze(makeInput({ expenses: 0 }));
      expect(r.emergencyMonthsBefore).toBe(0);
      expect(r.emergencyMonthsAfter).toBe(0);
    });
  });

  describe("recovery months", () => {
    it("calculates correctly", () => {
      const r = analyze(makeInput());
      // monthlySaving = 80000-35000-12000 = 33000, recovery = 50000/33000
      expect(r.monthsToRecover).toBeCloseTo(1.52, 1);
    });

    it("returns Infinity when monthly saving is 0", () => {
      const r = analyze(makeInput({ salary: 35000, expenses: 35000, emi: 0 }));
      expect(r.monthsToRecover).toBe(Infinity);
    });
  });

  describe("coach notes", () => {
    it("includes recovery note", () => {
      expect(analyze(makeInput()).coachNotes).toEqual(
        expect.arrayContaining([expect.stringContaining("rebuild")]),
      );
    });

    it("includes 'not saving' note when saving is 0", () => {
      expect(
        analyze(makeInput({ salary: 35000, expenses: 35000, emi: 0 }))
          .coachNotes,
      ).toEqual(
        expect.arrayContaining([expect.stringContaining("not saving")]),
      );
    });
  });
});

describe("fmt()", () => {
  it("formats with ₹ and Indian locale", () => {
    expect(fmt(50000)).toBe("₹50,000");
  });

  it("formats zero", () => {
    expect(fmt(0)).toBe("₹0");
  });

  it("handles large numbers", () => {
    expect(fmt(1000000)).toBe("₹10,00,000");
  });

  it("rounds decimals", () => {
    expect(fmt(1234.56)).toBe("₹1,235");
  });
});
