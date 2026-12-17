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
    const markup = renderToStaticMarkup(
      <SummaryCard data={sampleRepoWrapped} />,
    );

    expect(markup).toContain("octo-studio/pixel-forge");
    expect(markup).toContain("1,284");
    expect(markup).toContain("September");
    expect(markup).toContain("2025-10-14");
    expect(markup).toContain("Night Owl");
    expect(markup).toContain("pixel-pioneer");
  });
});
