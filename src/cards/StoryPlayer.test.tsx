import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { sampleRepoWrapped } from "../fixtures/sample";
import { StoryPlayer, SummaryCard } from "./StoryPlayer";

describe("story cards", () => {
  it("renders a nine-step player starting with the repository intro", () => {
    const markup = renderToStaticMarkup(
      <StoryPlayer data={sampleRepoWrapped} />,
    );

    expect(markup).toContain('aria-roledescription="story player"');
    expect(markup.match(/class="rw-progress-track"/g)).toHaveLength(9);
    expect(markup).toContain("pixel-forge");
    expect(markup).toContain("A year in open source");
  });

  it("renders a self-contained summary with the key year stats", () => {
    const data = {
      ...sampleRepoWrapped,
      busiestMonth: {
        ...sampleRepoWrapped.busiestMonth,
        name: "September 2025",
      },
    };
    const markup = renderToStaticMarkup(
      <SummaryCard data={data} />,
    );

    expect(markup).toContain("octo-studio/pixel-forge");
    expect(markup).toContain("Repo Wrapped");
    expect(markup).toContain("bybardia.github.io/repo-wrapped");
    expect(markup).toContain("1,284");
    expect(markup).toContain("September");
    expect(markup).toContain("2025 · 156 commits");
    expect(markup).toContain("Oct 14, 2025");
    expect(markup).toContain("Night Owl");
    expect(markup).toContain("pixel-pioneer");
    expect(markup).toContain("fern-codes");
    expect(markup).toContain("mossy-bits");
    expect(markup).not.toContain("RW / 52");
  });

  it("sets a shrink-to-fit name size for long repository names", () => {
    const data = {
      ...sampleRepoWrapped,
      repo: {
        ...sampleRepoWrapped.repo,
        fullName: "microsoft/vscode-python-environments",
      },
    };
    const markup = renderToStaticMarkup(<StoryPlayer data={data} />);

    expect(markup).toContain("vscode-python-environments");
    expect(markup).toContain("--repo-name-size:");
  });

  it("keeps the sample punch-card peak at the declared night-owl hour", () => {
    const peak = sampleRepoWrapped.punchCard.flatMap((hours, weekday) =>
      hours.map((commits, hour) => ({ commits, weekday, hour })),
    ).reduce((highest, current) =>
      current.commits > highest.commits ? current : highest,
    );

    expect(sampleRepoWrapped.peakHour).toBe(22);
    expect(peak.hour).toBe(sampleRepoWrapped.peakHour);
    expect(peak.weekday).toBe(sampleRepoWrapped.peakWeekday);
  });
});
