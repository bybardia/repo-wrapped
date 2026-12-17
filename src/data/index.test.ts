import { beforeEach, describe, expect, it, vi } from "vitest";
import { loadRepoWrapped } from "./index";

const firstWeek = Date.UTC(2025, 0, 5) / 1_000;
const weekSeconds = 7 * 24 * 60 * 60;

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

function makeContributors() {
  return [
    {
      author: { login: "octo", avatar_url: "https://avatars.test/octo" },
      total: 999,
      weeks: [
        { w: firstWeek - weekSeconds, c: 90 },
        { w: firstWeek, c: 2 },
        { w: firstWeek + 51 * weekSeconds, c: 5 },
        { w: firstWeek + 52 * weekSeconds, c: 100 },
      ],
    },
    {
      author: { login: "old-contributor", avatar_url: "https://avatars.test/old" },
      total: 100,
      weeks: [{ w: firstWeek - weekSeconds, c: 100 }],
    },
    {
      author: { login: "active-top", avatar_url: "https://avatars.test/active-top" },
      total: 1,
      weeks: [{ w: firstWeek, c: 8 }],
    },
    { author: null, total: 99, weeks: [{ w: firstWeek, c: 99 }] },
  ];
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
    if (/^https:\/\/api\.github\.com\/repos\/[^/]+\/[^/]+$/.test(url)) {
      const [, , owner, repo] = new URL(url).pathname.split("/");
      return response({
        full_name: `${owner}/${repo}`,
        description: null,
        stargazers_count: 42,
        html_url: `https://github.com/${owner}/${repo}`,
        private: false,
      });
    }
    if (url.endsWith("/stats/commit_activity")) return response(makeActivity());
    if (url.endsWith("/stats/punch_card")) return response(makePunchCard());
    if (url.endsWith("/stats/contributors")) return response(makeContributors());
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

  it.each([
    ["owner/repo form", "vitejs/vite"],
    [
      "copilot repo reference",
      '<copilot-ref kind="repo" target-id="https://github.com/vitejs/vite" label="vitejs/vite" />',
    ],
    [
      "copilot repo reference without a URL in target-id",
      '<copilot-ref kind="repo" target-id="vitejs/vite" label="vitejs/vite" />',
    ],
    [
      "duplicate copilot repo references",
      '<copilot-ref kind="repo" target-id="https://github.com/vitejs/vite" label="vitejs/vite" /> and <copilot-ref kind="repo" target-id="https://github.com/vitejs/vite" label="vitejs/vite" />',
    ],
    [
      "GitHub URL with extra path",
      "https://github.com/vitejs/vite/tree/main/packages",
    ],
    [
      "copilot reference with URL suffixes",
      '<copilot-ref kind="repo" target-id="https://github.com/vitejs/vite/?tab=readme#top" label="vitejs/vite" />',
    ],
    ["surrounding whitespace", "  vitejs/vite  "],
    ["pasted URL with trailing period", "https://github.com/vitejs/vite."],
    ["GitHub URL without protocol", "github.com/vitejs/vite"],
  ])("parses %s as vitejs/vite", async (_description, input) => {
    const mockFetch = apiFetch();
    vi.stubGlobal("fetch", mockFetch);

    const result = await loadRepoWrapped(input);

    expect(result.repo.fullName).toBe("vitejs/vite");
    expect(mockFetch).toHaveBeenCalledWith(
      "https://api.github.com/repos/vitejs/vite",
      expect.anything(),
    );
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
    expect(result.busiestMonth).toEqual({ name: "January 2025", commits: 9 });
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
      { login: "active-top", avatarUrl: "https://avatars.test/active-top", commits: 8 },
      { login: "octo", avatarUrl: "https://avatars.test/octo", commits: 7 },
    ]);
  });

  it("normalizes an empty period without assigning a commit persona", async () => {
    vi.stubGlobal(
      "fetch",
      apiFetch({
        "/stats/commit_activity": () => response([]),
        "/stats/punch_card": () => response([[1, 22, 10]]),
        "/stats/contributors": () => response([]),
        "/languages": () => response({}),
      }),
    );

    const result = await loadRepoWrapped("octo/project");

    expect(result.totalCommits).toBe(0);
    expect(result.commitsByWeek).toEqual(Array<number>(52).fill(0));
    expect(result.longestStreakDays).toBe(0);
    expect(result.persona).toBe("Quiet Year");
    expect(result.languages).toEqual([]);
    expect(result.topContributors).toEqual([]);
  });

  it("keeps a repository with one active contributor", async () => {
    vi.stubGlobal(
      "fetch",
      apiFetch({
        "/stats/contributors": () =>
          response([
            {
              author: { login: "solo", avatar_url: "https://avatars.test/solo" },
              total: 2,
              weeks: [{ w: firstWeek, c: 2 }],
            },
          ]),
      }),
    );

    const result = await loadRepoWrapped("octo/project");

    expect(result.topContributors).toEqual([
      { login: "solo", avatarUrl: "https://avatars.test/solo", commits: 2 },
    ]);
  });

  it("excludes bot accounts by login suffix and author type", async () => {
    vi.stubGlobal(
      "fetch",
      apiFetch({
        "/stats/contributors": () =>
          response([
            {
              author: {
                login: "github-actions[bot]",
                avatar_url: "https://avatars.test/actions",
                type: "User",
              },
              total: 9,
              weeks: [{ w: firstWeek, c: 9 }],
            },
            {
              author: {
                login: "ci-runner",
                avatar_url: "https://avatars.test/ci",
                type: "Bot",
              },
              total: 8,
              weeks: [{ w: firstWeek, c: 8 }],
            },
            {
              author: {
                login: "human",
                avatar_url: "https://avatars.test/human",
                type: "User",
              },
              total: 2,
              weeks: [{ w: firstWeek, c: 2 }],
            },
          ]),
      }),
    );

    const result = await loadRepoWrapped("octo/project");

    expect(result.topContributors).toEqual([
      { login: "human", avatarUrl: "https://avatars.test/human", commits: 2 },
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

    vi.stubGlobal(
      "fetch",
      apiFetch({
        "/stats/punch_card": () =>
          response([
            [1, 22, 15],
            [1, 23, 15],
            [1, 0, 15],
            [1, 1, 15],
            [2, 12, 20],
          ]),
      }),
    );
    expect((await loadRepoWrapped("octo/project")).persona).toBe("9-to-5er");
  });

  it("includes the year in the busiest month", async () => {
    const activity = makeActivity();
    activity[51].days[0] = 10;
    activity[51].total = 10;
    vi.stubGlobal(
      "fetch",
      apiFetch({
        "/stats/commit_activity": () => response(activity),
      }),
    );

    const result = await loadRepoWrapped("octo/project");

    expect(result.busiestMonth).toEqual({ name: "December 2025", commits: 10 });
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
      vi.fn().mockResolvedValue(
        response({}, 403, {
          "x-ratelimit-remaining": "0",
          "x-ratelimit-reset": reset,
        }),
      ),
    );
    await expect(loadRepoWrapped("octo/project")).rejects.toThrow(
      `GitHub rate limit exceeded. Try again after ${new Date(Number(reset) * 1_000).toISOString()}.`,
    );

    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue(
        response({}, 403, {
          "x-ratelimit-remaining": "12",
          "x-ratelimit-reset": reset,
        }),
      ),
    );
    await expect(loadRepoWrapped("octo/project")).rejects.toThrow(
      "GitHub denied access to this repository.",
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

  it("rejects non-GitHub hosts with a clear message", async () => {
    const fetchMock = vi.fn();
    vi.stubGlobal("fetch", fetchMock);

    await expect(loadRepoWrapped("https://gitlab.com/vitejs/vite")).rejects.toThrow(
      "Enter a repository URL from github.com.",
    );
    await expect(loadRepoWrapped("gitlab.com/vitejs/vite")).rejects.toThrow(
      "Enter a repository URL from github.com.",
    );
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("retries three 202 stats endpoints twice with backoff and status updates", async () => {
    vi.useFakeTimers();
    const attempts = new Map<string, number>();
    const endpoints = [
      "/stats/commit_activity",
      "/stats/punch_card",
      "/stats/contributors",
    ];
    const status = vi.fn();
    const mockFetch = apiFetch(
      Object.fromEntries(
        endpoints.map((endpoint) => [
          endpoint,
          () => {
            const attempt = (attempts.get(endpoint) ?? 0) + 1;
            attempts.set(endpoint, attempt);
            if (attempt <= 2) return response(null, 202);
            if (endpoint.endsWith("commit_activity")) return response(makeActivity());
            if (endpoint.endsWith("punch_card")) return response(makePunchCard());
            return response(makeContributors());
          },
        ]),
      ),
    );
    vi.stubGlobal(
      "fetch",
      mockFetch,
    );

    const resultPromise = loadRepoWrapped("octo/project", status);
    await vi.advanceTimersByTimeAsync(2_000);
    expect(status).toHaveBeenCalledWith("GitHub is crunching the stats…");
    expect(mockFetch).toHaveBeenCalledTimes(8);
    await vi.advanceTimersByTimeAsync(4_000);
    const result = await resultPromise;
    expect(result.totalCommits).toBe(9);
    expect([...attempts.values()]).toEqual([3, 3, 3]);
    expect(status).toHaveBeenCalledTimes(2);
  });

  it("never exceeds sixteen API requests while stats are pending", async () => {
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
    await vi.advanceTimersByTimeAsync(14_000);
    await rejection;
    expect(mockFetch).toHaveBeenCalledTimes(16);
  });
});
