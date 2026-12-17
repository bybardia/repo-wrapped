import type { RepoWrapped } from "../types";

const API_ROOT = "https://api.github.com";
const CACHE_PREFIX = "repo-wrapped:";
const MAX_REQUESTS_PER_SCAN = 16;
const MAX_STATS_RETRIES = 4;
const RETRY_DELAYS_MS = [2_000, 4_000, 8_000, 12_000];
const DAY_MS = 24 * 60 * 60 * 1_000;

type RepoResponse = {
  full_name: string;
  description: string | null;
  stargazers_count: number;
  html_url: string;
  private: boolean;
};

type CommitActivityWeek = {
  week: number;
  total: number;
  days: number[];
};

type PunchCardEntry = [weekday: number, hour: number, commits: number];

type Contributor = {
  author: {
    login: string;
    avatar_url: string;
    type?: string;
  } | null;
  total: number;
  weeks: Array<{
    w: number;
    c: number;
  }>;
};

type LanguageBytes = Record<string, number>;

type StatsData = {
  commitActivity: CommitActivityWeek[];
  punchCard: PunchCardEntry[];
  contributors: Contributor[];
  languages: LanguageBytes;
};

type ApiResult<T> = {
  response: Response;
  data?: T;
};

function parseRepositoryInput(ownerOrInput: string, repo?: string) {
  let input =
    repo === undefined
      ? ownerOrInput.trim()
      : `${ownerOrInput.trim()}/${repo.trim()}`;
  if (repo === undefined) {
    const refMatch = input.match(/<copilot-ref\b([^>]*)\/?>/i);
    if (refMatch) {
      const attributes = refMatch[1];
      const targetId = attributes.match(/\btarget-id=(["'])(.*?)\1/i)?.[2];
      const label = attributes.match(/\blabel=(["'])(.*?)\1/i)?.[2];
      input = targetId || label || input;
    }
  }
  input = input.trim().replace(/\.+$/, "");

  if (/^github\.com(?=\/|$)/i.test(input)) {
    input = `https://${input}`;
  }

  let path: string;
  if (/^[a-z][a-z\d+.-]*:\/\//i.test(input)) {
    let url: URL;
    try {
      url = new URL(input);
    } catch {
      throw new Error("Enter a repository as owner/repo or a GitHub URL.");
    }

    if (!["github.com", "www.github.com"].includes(url.hostname.toLowerCase())) {
      throw new Error("Enter a repository URL from github.com.");
    }
    path = url.pathname.replace(/^\/+|\/+$/g, "");
  } else {
    if (/^[^/]+\.[^/]+\/.+/.test(input)) {
      throw new Error("Enter a repository URL from github.com.");
    }
    path = input.replace(/^\/+|\/+$/g, "");
  }

  const parts = path.split("/");
  if (parts.length < 2 || parts.slice(0, 2).some((part) => !part)) {
    throw new Error("Enter a repository as owner/repo or a GitHub URL.");
  }

  const [ownerName, repositoryName] = parts;
  return {
    owner: ownerName,
    repo: repositoryName.replace(/\.git$/i, ""),
  };
}

function cacheStorage(): Storage | undefined {
  try {
    return typeof sessionStorage === "undefined" ? undefined : sessionStorage;
  } catch {
    return undefined;
  }
}

function isRepoWrapped(value: unknown): value is RepoWrapped {
  if (!value || typeof value !== "object") return false;
  const data = value as Partial<RepoWrapped>;
  return (
    !!data.repo &&
    typeof data.repo.fullName === "string" &&
    typeof data.repo.description === "string" &&
    typeof data.repo.stars === "number" &&
    typeof data.repo.htmlUrl === "string" &&
    Array.isArray(data.commitsByWeek) &&
    Array.isArray(data.commitsByDay) &&
    typeof data.periodStart === "string" &&
    !!data.busiestMonth &&
    !!data.busiestDay &&
    Array.isArray(data.punchCard) &&
    Array.isArray(data.languages) &&
    Array.isArray(data.topContributors)
  );
}

function apiError(response: Response) {
  if (response.status === 404) {
    return new Error(
      "Repository not found or private. Check the owner/repository name and make sure it is public.",
    );
  }

  if (response.status === 403 && response.headers.get("x-ratelimit-remaining") !== "0") {
    return new Error("GitHub denied access to this repository.");
  }

  if (response.status === 403 || response.status === 429) {
    const reset = response.headers.get("x-ratelimit-reset");
    const resetSeconds = reset === null ? Number.NaN : Number(reset);
    const resetDate = new Date(resetSeconds * 1_000);
    const resetTime = Number.isFinite(resetSeconds) && !Number.isNaN(resetDate.valueOf())
      ? resetDate.toISOString()
      : undefined;
    return new Error(
      resetTime
        ? `GitHub rate limit exceeded. Try again after ${resetTime}.`
        : "GitHub rate limit exceeded. Try again later.",
    );
  }

  return new Error(`GitHub request failed (${response.status}). Try again later.`);
}

async function fetchResult<T>(url: string): Promise<ApiResult<T>> {
  const response = await fetch(url, {
    headers: { Accept: "application/vnd.github+json" },
  });
  if (response.status === 202) return { response };
  if (!response.ok) throw apiError(response);
  return { response, data: (await response.json()) as T };
}

function wait(milliseconds: number) {
  return new Promise<void>((resolve) => setTimeout(resolve, milliseconds));
}

function dateFromWeek(week: number) {
  return new Date(week * 1_000).toISOString().slice(0, 10);
}

function emptyPeriodStart() {
  const today = new Date();
  const sunday = Date.UTC(today.getUTCFullYear(), today.getUTCMonth(), today.getUTCDate());
  const daysSinceSunday = today.getUTCDay();
  return new Date(sunday - (daysSinceSunday + 51 * 7) * DAY_MS)
    .toISOString()
    .slice(0, 10);
}

function normalizeActivity(activity: CommitActivityWeek[]) {
  const weeks = activity.slice(-52);
  const periodStart = weeks.length > 0 ? dateFromWeek(weeks[0].week) : emptyPeriodStart();
  const commitsByWeek = weeks.map((week) => week.total);
  const commitsByDay = weeks.flatMap((week) =>
    Array.from({ length: 7 }, (_, index) => week.days[index] ?? 0),
  );

  while (commitsByWeek.length < 52) commitsByWeek.push(0);
  while (commitsByDay.length < 364) commitsByDay.push(0);

  return { periodStart, commitsByWeek, commitsByDay };
}

function getBusiestMonth(periodStart: string, commitsByDay: number[]) {
  const byMonth = new Map<string, { name: string; commits: number }>();
  const monthFormatter = new Intl.DateTimeFormat("en-US", {
    month: "long",
    year: "numeric",
    timeZone: "UTC",
  });
  for (let index = 0; index < commitsByDay.length; index += 1) {
    const date = new Date(new Date(`${periodStart}T00:00:00Z`).valueOf() + index * DAY_MS);
    const key = `${date.getUTCFullYear()}-${date.getUTCMonth()}`;
    const existing = byMonth.get(key);
    byMonth.set(key, {
      name: monthFormatter.format(date),
      commits: (existing?.commits ?? 0) + commitsByDay[index],
    });
  }

  let busiest: { name: string; commits: number } | undefined;
  for (const month of byMonth.values()) {
    if (!busiest || month.commits > busiest.commits) busiest = month;
  }
  return busiest ?? { name: "January 1970", commits: 0 };
}

function getBusiestDay(periodStart: string, commitsByDay: number[]) {
  let busiestIndex = 0;
  for (let index = 1; index < commitsByDay.length; index += 1) {
    if (commitsByDay[index] > commitsByDay[busiestIndex]) busiestIndex = index;
  }
  const date = new Date(
    new Date(`${periodStart}T00:00:00Z`).valueOf() + busiestIndex * DAY_MS,
  )
    .toISOString()
    .slice(0, 10);
  return { date, commits: commitsByDay[busiestIndex] ?? 0 };
}

function getLongestStreak(commitsByDay: number[]) {
  let longest = 0;
  let current = 0;
  for (const commits of commitsByDay) {
    current = commits > 0 ? current + 1 : 0;
    longest = Math.max(longest, current);
  }
  return longest;
}

function normalizePunchCard(entries: PunchCardEntry[]) {
  const punchCard = Array.from({ length: 7 }, () => Array<number>(24).fill(0));
  for (const [weekday, hour, commits] of entries) {
    if (weekday >= 0 && weekday < 7 && hour >= 0 && hour < 24) {
      punchCard[weekday][hour] = commits;
    }
  }
  return punchCard;
}

function getPersona(
  punchCard: number[][],
  peakHour: number,
): RepoWrapped["persona"] {
  const total = punchCard.flat().reduce((sum, commits) => sum + commits, 0);
  if (total === 0) return "9-to-5er";
  if (peakHour >= 22 || peakHour <= 4) return "Night Owl";
  if (peakHour >= 5 && peakHour <= 9) return "Early Bird";

  const weekendCommits = punchCard[0].reduce((sum, count) => sum + count, 0) +
    punchCard[6].reduce((sum, count) => sum + count, 0);

  if (weekendCommits / total > 0.35) return "Weekend Warrior";
  return "9-to-5er";
}

function roundLanguagePercentages(languages: LanguageBytes) {
  const entries = Object.entries(languages).filter(([, bytes]) => bytes > 0);
  const totalBytes = entries.reduce((sum, [, bytes]) => sum + bytes, 0);
  if (totalBytes === 0) return [];

  const percentages = entries.map(([name, bytes]) => {
    const exact = (bytes / totalBytes) * 100;
    return { name, percent: Math.floor(exact), remainder: exact % 1 };
  });
  const remaining = 100 - percentages.reduce((sum, language) => sum + language.percent, 0);
  percentages
    .slice()
    .sort(
      (left, right) =>
        right.remainder - left.remainder || left.name.localeCompare(right.name),
    )
    .slice(0, remaining)
    .forEach((language) => {
      const original = percentages.find((entry) => entry.name === language.name);
      if (original) original.percent += 1;
    });

  return percentages
    .sort((left, right) => right.percent - left.percent || left.name.localeCompare(right.name))
    .map(({ name, percent }) => ({ name, percent }));
}

function getPeak(punchCard: number[][]) {
  let peakHour = 0;
  let peakHourCount = -1;
  let peakWeekday = 0;
  let peakWeekdayCount = -1;

  for (let hour = 0; hour < 24; hour += 1) {
    const count = punchCard.reduce((sum, day) => sum + day[hour], 0);
    if (count > peakHourCount) {
      peakHour = hour;
      peakHourCount = count;
    }
  }
  for (let weekday = 0; weekday < 7; weekday += 1) {
    const count = punchCard[weekday].reduce((sum, commits) => sum + commits, 0);
    if (count > peakWeekdayCount) {
      peakWeekday = weekday;
      peakWeekdayCount = count;
    }
  }
  return { peakHour, peakWeekday };
}

function contributorCommitsInPeriod(contributor: Contributor, periodStart: string) {
  const start = Date.parse(`${periodStart}T00:00:00Z`) / 1_000;
  const end = start + 52 * 7 * 24 * 60 * 60;
  return contributor.weeks.reduce(
    (total, week) => total + (week.w >= start && week.w < end ? week.c : 0),
    0,
  );
}

function buildResult(repoData: RepoResponse, stats: StatsData): RepoWrapped {
  const { periodStart, commitsByWeek, commitsByDay } = normalizeActivity(stats.commitActivity);
  const punchCard = normalizePunchCard(stats.punchCard);
  const { peakHour, peakWeekday } = getPeak(punchCard);
  const totalCommits = commitsByWeek.reduce((sum, commits) => sum + commits, 0);

  return {
    repo: {
      fullName: repoData.full_name,
      description: repoData.description ?? "",
      stars: repoData.stargazers_count,
      htmlUrl: repoData.html_url,
    },
    totalCommits,
    commitsByWeek,
    commitsByDay,
    periodStart,
    busiestMonth: getBusiestMonth(periodStart, commitsByDay),
    busiestDay: getBusiestDay(periodStart, commitsByDay),
    longestStreakDays: getLongestStreak(commitsByDay),
    punchCard,
    peakHour,
    peakWeekday,
    persona: totalCommits === 0 ? "Quiet Year" : getPersona(punchCard, peakHour),
    languages: roundLanguagePercentages(stats.languages),
    topContributors: stats.contributors
      .filter(
        (
          contributor,
        ): contributor is Contributor & {
          author: NonNullable<Contributor["author"]>;
        } =>
          contributor.author !== null &&
          !contributor.author.login.endsWith("[bot]") &&
          contributor.author.type !== "Bot",
      )
      .map((contributor) => ({
        login: contributor.author.login,
        avatarUrl: contributor.author.avatar_url,
        commits: contributorCommitsInPeriod(contributor, periodStart),
      }))
      .filter((contributor) => contributor.commits > 0)
      .sort((left, right) => right.commits - left.commits)
      .slice(0, 5)
      .map(({ login, avatarUrl, commits }) => ({ login, avatarUrl, commits })),
  };
}

export async function loadRepoWrapped(
  ownerOrInput: string,
  repoOrOnStatus?: string | ((message: string) => void),
  onStatus?: (message: string) => void,
): Promise<RepoWrapped> {
  const repo = typeof repoOrOnStatus === "string" ? repoOrOnStatus : undefined;
  const statusCallback =
    typeof repoOrOnStatus === "function" ? repoOrOnStatus : onStatus;
  const parsed = parseRepositoryInput(ownerOrInput, repo);
  const cacheKey = `${CACHE_PREFIX}${parsed.owner.toLowerCase()}/${parsed.repo.toLowerCase()}`;
  const storage = cacheStorage();
  const cached = storage?.getItem(cacheKey);
  if (cached) {
    try {
      const value: unknown = JSON.parse(cached);
      if (isRepoWrapped(value)) return value;
      storage?.removeItem(cacheKey);
    } catch {
      storage?.removeItem(cacheKey);
    }
  }

  const encodedRepo = `${encodeURIComponent(parsed.owner)}/${encodeURIComponent(parsed.repo)}`;
  const repoResult = await fetchResult<RepoResponse>(`${API_ROOT}/repos/${encodedRepo}`);
  const repoData = repoResult.data!;
  if (repoData.private) {
    throw new Error("This repository is private. Only public repositories can be wrapped.");
  }

  const stats = await fetchStatsForRepo(encodedRepo, statusCallback);
  const result = buildResult(repoData, stats);
  storage?.setItem(cacheKey, JSON.stringify(result));
  return result;
}

async function fetchStatsForRepo(
  encodedRepo: string,
  onStatus?: (message: string) => void,
): Promise<StatsData> {
  const statsEndpoints = [
    "stats/commit_activity",
    "stats/punch_card",
    "stats/contributors",
    "languages",
  ] as const;
  let requestsUsed = 1;
  let pending = [...statsEndpoints];
  const results: Partial<Record<(typeof statsEndpoints)[number], unknown>> = {};
  const attempts = new Map<(typeof statsEndpoints)[number], number>();

  const request = async (endpoint: (typeof statsEndpoints)[number]) => {
    requestsUsed += 1;
    const response = await fetch(`${API_ROOT}/repos/${encodedRepo}/${endpoint}`, {
      headers: { Accept: "application/vnd.github+json" },
    });
    if (response.status === 202) return { endpoint, pending: true };
    if (!response.ok) throw apiError(response);
    results[endpoint] = await response.json();
    return { endpoint, pending: false };
  };

  const initial = await Promise.all(pending.map(request));
  pending = initial.filter(({ pending: isPending }) => isPending).map(({ endpoint }) => endpoint);

  while (pending.length > 0 && requestsUsed < MAX_REQUESTS_PER_SCAN) {
    const retryable = pending.filter(
      (endpoint) => (attempts.get(endpoint) ?? 0) < MAX_STATS_RETRIES,
    );
    if (retryable.length === 0) break;
    const retryBatch = retryable.slice(0, MAX_REQUESTS_PER_SCAN - requestsUsed);
    if (retryBatch.length === 0) break;

    const retryIndex = Math.max(...retryBatch.map((endpoint) => attempts.get(endpoint) ?? 0));
    onStatus?.("GitHub is crunching the stats…");
    await wait(RETRY_DELAYS_MS[retryIndex]);
    for (const endpoint of retryBatch) {
      attempts.set(endpoint, (attempts.get(endpoint) ?? 0) + 1);
    }

    const retryResults = await Promise.all(retryBatch.map(request));
    pending = pending.filter((endpoint) => !retryBatch.includes(endpoint));
    pending.push(
      ...retryResults
        .filter(({ pending: isPending }) => isPending)
        .map(({ endpoint }) => endpoint),
    );
  }

  if (pending.length > 0) {
    throw new Error("GitHub is still crunching this repo, try again in a minute");
  }

  return {
    commitActivity: results["stats/commit_activity"] as CommitActivityWeek[],
    punchCard: results["stats/punch_card"] as PunchCardEntry[],
    contributors: results["stats/contributors"] as Contributor[],
    languages: results.languages as LanguageBytes,
  };
}
