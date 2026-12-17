import { beforeEach, describe, expect, it, vi } from "vitest";
import { loadRepoWrapped } from "./index";

const apiRoot = "https://api.github.com/repos/octo/project";
const firstWeek = Date.UTC(2025, 0, 5) / 1_000;

function makeActivity() {
  const weeks = Array.from({ length: 52 }, (_, index) => ({
    week: firstWeek + index * 7 * 24 * 60 * 60,
    total: 0,
    days: Array<number>(7).fill(0),
  }));
  weeks[0].days[0] = 1;
  weeks[0].days[1] = 1;
  weeks[0].days[6] = 1;
  weeks[0].total = 3;
  weeks[1].days[0] = 1;
  weeks[1].days[1] = 2;
  weeks[1].days[2] = 3;
  weeks[1].total = 6;
  return weeks;
}

function makePunchCard(entries: number[][] = [[1, 22, 6], [2, 3, 4]]) {
  return entries;
}

function response(data: unknown, status = 200, headers?: Record<string, string>) {
  return {
    status,
    ok: status >= 200 && status < 300,
    headers: new Headers(headers),
    json: async () => data,
  } as Response;
}

function apiFetch(overrides: Record<string, () => Response | Promise<Response>> = {}) {
  return vi.fn(async (input: RequestInfo | URL) => {
    const url = String(input);
    const override = Object.entries(overrides).find(([suffix]) => url.endsWith(suffix));
    if (override) return override[1]();
    if (url === apiRoot) {
      return response({
        full_name: "octo/project",
        description: null,
        stargazers_count: 42,
        html_url: "https://github.com/octo/project",
        private: false,
      });
    }
    if (url.endsWith("/stats/commit_activity")) return response(makeActivity());
    if (url.endsWith("/stats/punch_card")) return response(makePunchCard());
    if (url.endsWith("/stats/contributors")) {
      return response([
        { author: { login: "octo", avatar_url: "https://avatars.test/octo" }, total: 12 },
        { author: null, total: 99 },
      ]);
    }
    if (url.endsWith("/languages")) return response({ TypeScript: 2, JavaScript: 1, CSS: 1 });
    throw new Error(`Unexpected request: ${url}`);
  });
}

describe("loadRepoWrapped", () => {
  beforeEach(() => {
    vi.useRealTimers();
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
    vi.stubGlobal("sessionStorage", undefined);
  });

  it("derives repository, activity, peaks, persona, languages and contributors", async () => {
    vi.stubGlobal("fetch", apiFetch());

    const result = await loadRepoWrapped("https://github.com/octo/project");

    expect(result.repo).toEqual({
      fullName: "octo/project",
      description: "",
      stars: 42,
      htmlUrl: "https://github.com/octo/project",
    });
    expect(result.totalCommits).toBe(9);
    expect(result.commitsByWeek).toHaveLength(52);
    expect(result.commitsByWeek.slice(0, 2)).toEqual([3, 6]);
    expect(result.commitsByDay).toHaveLength(364);
    expect(result.commitsByDay.slice(0, 7)).toEqual([1, 1, 0, 0, 0, 0, 1]);
    expect(result.periodStart).toBe("2025-01-05");
    expect(result.busiestMonth).toEqual({ name: "January", commits: 9 });
    expect(result.busiestDay).toEqual({ date: "2025-01-14", commits: 3 });
    expect(result.longestStreakDays).toBe(4);
    expect(result.punchCard[1][22]).toBe(6);
    expect(result.punchCard[2][3]).toBe(4);
    expect(result.peakHour).toBe(22);
    expect(result.peakWeekday).toBe(1);
    expect(result.persona).toBe("Night Owl");
    expect(result.languages).toEqual([
      { name: "TypeScript", percent: 50 },
      { name: "CSS", percent: 25 },
      { name: "JavaScript", percent: 25 },
    ]);
    expect(result.languages.reduce((total, language) => total + language.percent, 0)).toBe(
      100,
    );
    expect(result.topContributors).toEqual([
      { login: "octo", avatarUrl: "https://avatars.test/octo", commits: 12 },
    ]);
  });

  it("classifies morning and weekend personas using the punch card", async () => {
    const morningFetch = apiFetch({
      "/stats/punch_card": () =>
        response([
          [1, 5, 6],
          [2, 8, 4],
        ]),
    });
    vi.stubGlobal("fetch", morningFetch);
    expect((await loadRepoWrapped("octo/project")).persona).toBe("Early Bird");

    const weekendFetch = apiFetch({
      "/stats/punch_card": () =>
        response([
          [0, 12, 20],
          [6, 12, 20],
          [1, 12, 60],
        ]),
    });
    vi.stubGlobal("fetch", weekendFetch);
    expect((await loadRepoWrapped("octo/project")).persona).toBe("Weekend Warrior");

    vi.stubGlobal(
      "fetch",
      apiFetch({
        "/stats/punch_card": () =>
          response([
            [0, 12, 20],
            [6, 12, 15],
            [1, 12, 65],
          ]),
      }),
    );
    expect((await loadRepoWrapped("octo/project")).persona).toBe("9-to-5er");
  });

  it("parses owner/repo inputs and caches the result per repository", async () => {
    const mockFetch = apiFetch();
    vi.stubGlobal("fetch", mockFetch);
    const values = new Map<string, string>();
    vi.stubGlobal("sessionStorage", {
      getItem: (key: string) => values.get(key) ?? null,
      setItem: (key: string, value: string) => values.set(key, value),
      removeItem: (key: string) => values.delete(key),
    });

    const first = await loadRepoWrapped("octo/project");
    const second = await loadRepoWrapped("OCTO", "PROJECT");

    expect(second).toEqual(first);
    expect(mockFetch).toHaveBeenCalledTimes(5);
  });

  it("reports missing, private and rate-limited repositories clearly", async () => {
    const fetchMock = vi.fn();
    vi.stubGlobal("fetch", fetchMock);
    await expect(loadRepoWrapped("not a repository")).rejects.toThrow(
      "Enter a repository as owner/repo or a GitHub URL",
    );
    expect(fetchMock).not.toHaveBeenCalled();

    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue(response({}, 404)),
    );
    await expect(loadRepoWrapped("octo/project")).rejects.toThrow(
      "Repository not found or private",
    );

    vi.stubGlobal(
      "fetch",
      apiFetch({
        "octo/project": () =>
          response({
            full_name: "octo/project",
            description: null,
            stargazers_count: 0,
            html_url: "https://github.com/octo/project",
            private: true,
          }),
      }),
    );
    await expect(loadRepoWrapped("octo/project")).rejects.toThrow(
      "This repository is private",
    );

    const reset = "1893456000";
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue(response({}, 403, { "x-ratelimit-reset": reset })),
    );
    await expect(loadRepoWrapped("octo/project")).rejects.toThrow(
      `GitHub rate limit exceeded. Try again after ${new Date(Number(reset) * 1_000).toISOString()}.`,
    );

    vi.stubGlobal(
      "fetch",
      apiFetch({
        "/stats/punch_card": () => response({}, 500),
      }),
    );
    await expect(loadRepoWrapped("octo/project")).rejects.toThrow(
      "GitHub request failed (500)",
    );
  });

  it("retries a 202 stats response with the required backoff", async () => {
    vi.useFakeTimers();
    let attempts = 0;
    vi.stubGlobal(
      "fetch",
      apiFetch({
        "/stats/commit_activity": () => {
          attempts += 1;
          return attempts === 1 ? response(null, 202) : response(makeActivity());
        },
      }),
    );

    const resultPromise = loadRepoWrapped("octo/project");
    await vi.advanceTimersByTimeAsync(1_000);
    const result = await resultPromise;
    expect(result.totalCommits).toBe(9);
    expect(attempts).toBe(2);
  });

  it("never exceeds eight API requests while stats are pending", async () => {
    vi.useFakeTimers();
    const mockFetch = apiFetch({
      "/stats/commit_activity": () => response(null, 202),
      "/stats/punch_card": () => response(null, 202),
      "/stats/contributors": () => response(null, 202),
      "/languages": () => response(null, 202),
    });
    vi.stubGlobal("fetch", mockFetch);

    const resultPromise = loadRepoWrapped("octo/project");
    const rejection = expect(resultPromise).rejects.toThrow(
      "GitHub is still crunching this repo, try again in a minute",
    );
    await vi.advanceTimersByTimeAsync(1_000);
    await rejection;
    expect(mockFetch).toHaveBeenCalledTimes(8);
  });
});
