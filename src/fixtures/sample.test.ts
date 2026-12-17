import { describe, expect, it } from "vitest";
import { sampleRepoWrapped } from "./sample";

describe("sampleRepoWrapped", () => {
  it("provides all time-series dimensions required by the shared contract", () => {
    expect(sampleRepoWrapped.commitsByWeek).toHaveLength(52);
    expect(sampleRepoWrapped.commitsByDay).toHaveLength(365);
    expect(sampleRepoWrapped.punchCard).toHaveLength(7);
    expect(sampleRepoWrapped.punchCard.every((day) => day.length === 24)).toBe(
      true,
    );
    expect(sampleRepoWrapped.topContributors.length).toBeLessThanOrEqual(5);
  });
});
