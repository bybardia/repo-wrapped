import { describe, expect, it } from "vitest";
import { sampleRepoWrapped } from "./sample";

describe("sampleRepoWrapped", () => {
  it("provides all time-series dimensions required by the shared contract", () => {
    expect(sampleRepoWrapped.commitsByWeek).toHaveLength(52);
    expect(sampleRepoWrapped.commitsByDay).toHaveLength(364);
    expect(sampleRepoWrapped.punchCard).toHaveLength(7);
    expect(sampleRepoWrapped.punchCard.every((day) => day.length === 24)).toBe(
      true,
    );
    expect(sampleRepoWrapped.topContributors.length).toBeLessThanOrEqual(5);
  });

  it("uses a Sunday period start and keeps its summary values in range", () => {
    const periodStart = new Date(`${sampleRepoWrapped.periodStart}T00:00:00Z`);
    const periodEnd = new Date(
      periodStart.valueOf() + 363 * 24 * 60 * 60 * 1000,
    );

    expect(sampleRepoWrapped.periodStart).toMatch(/^\d{4}-\d{2}-\d{2}$/);
    expect(Number.isNaN(periodStart.valueOf())).toBe(false);
    expect(periodStart.toISOString().slice(0, 10)).toBe(
      sampleRepoWrapped.periodStart,
    );
    expect(periodStart.getUTCDay()).toBe(0);
    expect(sampleRepoWrapped.busiestDay.date >= sampleRepoWrapped.periodStart).toBe(
      true,
    );
    expect(
      sampleRepoWrapped.busiestDay.date <= periodEnd.toISOString().slice(0, 10),
    ).toBe(true);
    expect(sampleRepoWrapped.peakWeekday).toBeGreaterThanOrEqual(0);
    expect(sampleRepoWrapped.peakWeekday).toBeLessThanOrEqual(6);
    expect(sampleRepoWrapped.peakHour).toBeGreaterThanOrEqual(0);
    expect(sampleRepoWrapped.peakHour).toBeLessThanOrEqual(23);
    expect(
      sampleRepoWrapped.languages.every(
        ({ percent }) => Number.isInteger(percent),
      ),
    ).toBe(true);
    expect(
      sampleRepoWrapped.languages.reduce(
        (total, { percent }) => total + percent,
        0,
      ),
    ).toBe(100);
  });
});
