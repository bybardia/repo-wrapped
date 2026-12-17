import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { sampleRepoWrapped } from "../fixtures/sample";
import { formatCount, StoryPlayer, SummaryCard } from "./StoryPlayer";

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

  it("uses singular labels for one commit, day, and contributor", () => {
    const data = {
      ...sampleRepoWrapped,
      totalCommits: 1,
      longestStreakDays: 1,
      busiestMonth: { ...sampleRepoWrapped.busiestMonth, commits: 1 },
      busiestDay: { ...sampleRepoWrapped.busiestDay, commits: 1 },
      topContributors: [{ ...sampleRepoWrapped.topContributors[0], commits: 1 }],
    };
    const markup = renderToStaticMarkup(<SummaryCard data={data} />);

    expect(formatCount(1, "day")).toBe("1 day");
    expect(formatCount(1, "commit")).toBe("1 commit");
    expect(formatCount(1, "contributor")).toBe("1 contributor");
    expect(formatCount(2, "commit")).toBe("2 commits");
    expect(markup).toContain("<span>commit</span>");
    expect(markup).toContain("<strong>1 day</strong>");
    expect(markup).toContain("1 commit in one day");
    expect(markup).toContain("Top 1 contributor");
    expect(markup).not.toContain("1 commits");
    expect(markup).not.toContain("1 days");
  });

  it("keeps the summary compact with four languages and long contributor names", () => {
    const data = {
      ...sampleRepoWrapped,
      languages: [
        { name: "TypeScript", percent: 40 },
        { name: "JavaScript", percent: 30 },
        { name: "AssemblyScript", percent: 20 },
        { name: "CSS", percent: 10 },
      ],
      topContributors: [
        { ...sampleRepoWrapped.topContributors[0], login: "contributor-with-a-very-long-account-name" },
        { ...sampleRepoWrapped.topContributors[1], login: "another-very-long-contributor-account" },
        { ...sampleRepoWrapped.topContributors[2], login: "third-extremely-long-contributor-name" },
      ],
    };
    const markup = renderToStaticMarkup(<SummaryCard data={data} />);
    const languageMarkup = markup.match(
      /<div class="rw-summary-languages">([\s\S]*?)<\/div>/,
    )?.[1];

    expect(languageMarkup).toBeDefined();
    expect(languageMarkup?.match(/<span\b/g)).toHaveLength(3);
    expect(languageMarkup).not.toContain("CSS 10%");
    expect(markup).toContain("contributor-with-a-very-long-account-name");
    expect(markup).toContain("another-very-long-contributor-account");
    expect(markup).toContain("third-extremely-long-contributor-name");
    expect(markup).toContain("bybardia.github.io/repo-wrapped");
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

  it("renders a 52-bar sparkline and friendly empty-period details", () => {
    const data = {
      ...sampleRepoWrapped,
      totalCommits: 0,
      commitsByWeek: Array<number>(52).fill(0),
      commitsByDay: Array<number>(364).fill(0),
      longestStreakDays: 0,
      persona: "Quiet Year" as const,
      languages: [],
      topContributors: [],
      busiestMonth: { ...sampleRepoWrapped.busiestMonth, commits: 0 },
      busiestDay: { ...sampleRepoWrapped.busiestDay, commits: 0 },
    };
    const markup = renderToStaticMarkup(<SummaryCard data={data} />);

    expect(markup.match(/class="rw-summary-bar"/g)).toHaveLength(52);
    expect(markup).toContain("Quiet Year");
    expect(markup).toContain("No language data");
    expect(markup).toContain("No contributors to show");
    expect(markup).not.toContain("rw-summary-heatmap");
  });

  it("renders one contributor without adding empty placeholder rows", () => {
    const data = {
      ...sampleRepoWrapped,
      topContributors: sampleRepoWrapped.topContributors.slice(0, 1),
    };
    const markup = renderToStaticMarkup(<SummaryCard data={data} />);

    expect(markup.match(/class="rw-summary-contributor"/g)).toHaveLength(1);
    expect(markup).not.toContain("No contributors to show");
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
