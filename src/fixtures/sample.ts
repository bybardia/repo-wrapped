import type { RepoWrapped } from "../types";

const commitsByWeek = [
  12, 16, 11, 19, 14, 22, 17, 15, 24, 18, 21, 16, 27, 20, 18, 25, 22, 29,
  24, 19, 31, 26, 22, 28, 35, 29, 24, 32, 27, 38, 31, 25, 34, 29, 41, 36, 30,
  45, 37, 33, 48, 39, 35, 44, 52, 43, 38, 47, 56, 49, 42, 51,
];

const commitsByDay = Array.from({ length: 364 }, (_, day) =>
  day % 7 === 2 || day % 7 === 5 ? (day * 7) % 8 : (day * 11) % 4,
);

const punchCard = Array.from({ length: 7 }, (_, weekday) =>
  Array.from({ length: 24 }, (_, hour) => {
    const workHours = hour >= 9 && hour <= 17;
    const eveningPeak = hour >= 20 && hour <= 23;
    const weekdayWeight = weekday === 5 ? 2 : 1;
    const hourWeight = eveningPeak ? 11 - Math.abs(hour - 22) * 2 : workHours ? 2 : 1;
    return Math.max(0, hourWeight * weekdayWeight - ((hour + weekday) % 2));
  }),
);

export const sampleRepoWrapped: RepoWrapped = {
  repo: {
    fullName: "octo-studio/pixel-forge",
    description: "A fictional toolkit for creating tiny worlds.",
    stars: 2_847,
    htmlUrl: "https://github.com/octo-studio/pixel-forge",
  },
  totalCommits: 1_284,
  commitsByWeek,
  commitsByDay,
  periodStart: "2025-01-05",
  busiestMonth: {
    name: "September",
    commits: 156,
  },
  busiestDay: {
    date: "2025-10-14",
    commits: 27,
  },
  longestStreakDays: 16,
  punchCard,
  peakHour: 22,
  peakWeekday: 5,
  persona: "Night Owl",
  languages: [
    { name: "TypeScript", percent: 61 },
    { name: "Rust", percent: 24 },
    { name: "CSS", percent: 11 },
    { name: "Other", percent: 4 },
  ],
  topContributors: [
    {
      login: "pixel-pioneer",
      avatarUrl: "https://avatars.githubusercontent.com/u/9919?v=4",
      commits: 118,
    },
    {
      login: "fern-codes",
      avatarUrl: "https://avatars.githubusercontent.com/u/9919?v=4",
      commits: 93,
    },
    {
      login: "mossy-bits",
      avatarUrl: "https://avatars.githubusercontent.com/u/9919?v=4",
      commits: 76,
    },
    {
      login: "tiny-atelier",
      avatarUrl: "https://avatars.githubusercontent.com/u/9919?v=4",
      commits: 58,
    },
    {
      login: "forge-friend",
      avatarUrl: "https://avatars.githubusercontent.com/u/9919?v=4",
      commits: 41,
    },
  ],
};
