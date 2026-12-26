import { describe, expect, it } from "vitest";
import { addMonths, filingDeadline, isIsoDate, todayInAruba } from "./dates";
import { isEmail } from "./identity";
import {
  applyBps,
  centsToInput,
  formatAmount,
  formatQuantity,
  lineTotal,
  mulDiv,
  parseMoney,
  parsePercent,
  parseQuantity,
  tidy,
  QUANTITY_SCALE,
  toAwg,
  toInput,
} from "./money";
import { ratesForMonth, taxOnTurnover } from "./tax";

describe("email", () => {
  it.each(["ap@example.com", "a.b+c@mail.example.co", "josé@peña.aw", "o'neil@a-b.example"])(
    "accepts %s",
    (text) => expect(isEmail(text)).toBe(true),
  );

  it.each([
    "finance@example",
    "finance@-example.com",
    "finance@example-.com",
    "finance@example..com",
    "finance@exa_mple.com",
    "finance@example.c",
    "finance@example.123",
    ".finance@example.com",
    "fin..ance@example.com",
    "fin(ance@example.com",
    "two@at@example.com",
    `${"a".repeat(65)}@example.com`,
  ])("refuses %s", (text) => expect(isEmail(text)).toBe(false));
});

describe("money", () => {
  it.each([
    ["1,250.50", 125_050],
    ["1.250,50", 125_050],
    ["1250.5", 125_050],
    ["1250,5", 125_050],
    ["1.250", 125_000],
    ["1,234,567.89", 123_456_789],
    ["0,05", 5],
    [".5", 50],
    ["12 000", 1_200_000],
    ["1.250.000", 125_000_000],
    ["1250.", 125_000],
  ])("reads %s", (input, cents) => expect(parseMoney(input)).toBe(cents));

  it.each([
    "",
    ".",
    "abc",
    "-5",
    "1.2345",
    "1e5",
    "999999999999",
    "12..50",
    "12.50.",
    "1,2,3",
    "12,50.00",
    "1.250.50",
    "1 2",
    "0.125",
  ])("rejects %j", (input) => expect(parseMoney(input)).toBeNull());

  it("reads quantities and percentages", () => {
    expect(parseQuantity("1.125", "en")).toBe(1125);
    expect(parseQuantity("2,5", "en")).toBe(2500);
    expect(parseQuantity("1,250.5", "en")).toBe(1_250_500);
    expect(parseQuantity("1.2345", "en")).toBeNull();
    expect(parseQuantity("1..5", "en")).toBeNull();
    // The same text is a thousand in one language and one in the other.
    expect(parseQuantity("1.000", "es")).toBe(1_000_000);
    expect(parseQuantity("1.000", "en")).toBe(1_000);
    expect(parseQuantity("1,125", "es")).toBe(1_125);
    expect(parseQuantity("1,125", "en")).toBe(1_125_000);
    expect(tidy("1.000", parseMoney, (cents) => centsToInput(cents, "es"))).toBe("1000,00");
    expect(tidy("1..5", parseMoney, (cents) => centsToInput(cents, "es"))).toBe("1..5");
    expect(parsePercent("12.5")).toBe(1250);
    expect(parsePercent("101")).toBeNull();
  });

  it("formats per language", () => {
    expect(formatAmount(123_456_789, "en")).toBe("1,234,567.89");
    expect(formatAmount(-123_456, "nl")).toBe("-1.234,56");
    expect(formatQuantity(1_500, "pap")).toBe("1,5");
    expect(formatQuantity(12_000, "en")).toBe("12");
  });

  it("writes what can be edited as each language reads it", () => {
    expect(centsToInput(123_450, "en")).toBe("1234.50");
    expect(centsToInput(123_450, "es")).toBe("1234,50");
    expect(toInput(2_500, QUANTITY_SCALE, "es")).toBe("2,5");
    expect(parseQuantity(toInput(1_234, QUANTITY_SCALE, "es"), "es")).toBe(1_234);
  });

  it("rounds half away from zero in both directions", () => {
    expect(lineTotal(1_500, 12_345)).toBe(18_518);
    expect(applyBps(-50, 100)).toBe(-1);
    expect(toAwg(10_000, 17_900)).toBe(17_900);
    // The product, 1e20 + 1e10, does not fit in a number.
    expect(mulDiv(10_000_000_001, 10_000_000_000, 10_000_000_000)).toBe(10_000_000_001);
  });
});

describe("dates", () => {
  it("validates real calendar days", () => {
    expect(isIsoDate("2028-02-29")).toBe(true);
    expect(isIsoDate("2026-02-29")).toBe(false);
    // Years on the way to 2026, or past it.
    for (const year of ["0202", "3026", "20266"]) expect(isIsoDate(`${year}-12-01`)).toBe(false);
  });

  it("uses Aruban time", () => {
    expect(todayInAruba(Date.UTC(2027, 0, 1, 3, 59))).toBe("2026-12-31");
    expect(todayInAruba(Date.UTC(2027, 0, 1, 4, 0))).toBe("2027-01-01");
  });

  it("moves the filing deadline off the weekend", () => {
    expect(addMonths("2026-12", 1)).toBe("2027-01");
    expect(filingDeadline("2026-12")).toBe("2027-01-15"); // Friday
    expect(filingDeadline("2027-04")).toBe("2027-05-17"); // the 15th is a Saturday
    expect(filingDeadline("2026-10")).toBe("2026-11-16"); // the 15th is a Sunday
  });
});

describe("tax", () => {
  it("splits the 7% into BBO, BAVP and BAZV", () => {
    expect(taxOnTurnover(80_000, "2026-12", "standard")).toEqual({
      bbo: 2_000,
      bavp: 1_200,
      bazv: 2_400,
      total: 5_600,
    });
  });

  it("keeps the rates of every month, and guesses none", () => {
    expect(taxOnTurnover(80_000, "2022-12", "standard")?.total).toBe(4_800);
    expect(taxOnTurnover(80_000, "2023-01", "standard")?.total).toBe(5_600);
    expect(ratesForMonth("2018-07")).toMatchObject({ bbo: 150, bavp: 150, bazv: 300 });
    expect(taxOnTurnover(80_000, "2018-06", "standard")).toBeNull();
  });

  it("charges nothing under the small business exemption", () => {
    expect(taxOnTurnover(80_000, "2026-12", "small")?.total).toBe(0);
  });
});
