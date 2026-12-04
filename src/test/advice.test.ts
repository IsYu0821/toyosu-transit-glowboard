import { describe, expect, it } from "vitest";
import { departureAdvice } from "../lib/advice";

describe("departureAdvice", () => {
  it("shows nothing at 15 minutes or more", () => {
    expect(departureAdvice(15)).toBeNull();
  });
  it("tells you to leave now under 15 minutes", () => {
    expect(departureAdvice(14)).toBe("今すぐに出発してください");
  });
  it("tells you to run under 10 minutes", () => {
    expect(departureAdvice(9)).toBe("走ってください");
  });
  it("tells you to give up under 5 minutes", () => {
    expect(departureAdvice(4)).toBe("諦めてください");
  });
});
