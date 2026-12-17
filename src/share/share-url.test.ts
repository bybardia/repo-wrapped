import { describe, expect, it } from "vitest";
import { readRepoFromUrl, writeRepoToUrl } from "./share-url";

describe("shareable repository URLs", () => {
  it("reads a valid repository from the repo query parameter", () => {
    expect(readRepoFromUrl("https://example.test/?repo=owner%2Frepo")).toBe(
      "owner/repo",
    );
  });

  it("rejects malformed repository values", () => {
    expect(readRepoFromUrl("https://example.test/?repo=owner%2Frepo%2Fextra")).toBe(
      null,
    );
    expect(readRepoFromUrl("https://example.test/?repo=not-a-repository")).toBe(
      null,
    );
  });

  it("writes the repository while preserving other URL state", () => {
    expect(
      writeRepoToUrl("owner/repo", "https://example.test/story?theme=dark#year"),
    ).toBe("https://example.test/story?theme=dark&repo=owner%2Frepo#year");
  });

  it("rejects invalid repository names when writing", () => {
    expect(() => writeRepoToUrl("owner/repo/extra", "https://example.test")).toThrow(
      "Repository name must be in owner/name format.",
    );
  });
});
