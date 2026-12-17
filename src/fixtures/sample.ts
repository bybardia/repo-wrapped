import type { RepoWrapped } from "../types";

const commitsByWeek = [
  12, 16, 11, 19, 14, 22, 17, 15, 24, 18, 21, 16, 27, 20, 18, 25, 22, 29,
  24, 19, 31, 26, 22, 28, 35, 29, 24, 32, 27, 38, 31, 25, 34, 29, 41, 36, 30,
  45, 37, 33, 48, 39, 35, 44, 52, 43, 38, 47, 56, 49, 42, 51,
];

const commitsByDay = Array.from({ length: 365 }, (_, day) =>
  day % 7 === 2 || day % 7 === 5 ? (day * 7) % 8 : (day * 11) % 4,
);

const punchCard = Array.from({ length: 7 }, (_, weekday) =>
  Array.from({ length: 24 }, (_, hour) => {
    const workHours = hour >= 9 && hour <= 17;
    const eveningPeak = hour >= 20 && hour <= 23;
    const weekdayWeight = weekday < 5 ? 2 : 1;
    return Math.max(
      0,
      (workHours ? 5 : eveningPeak ? 3 : 1) * weekdayWeight -
        ((hour + weekday) % 4),
    );
  }),
);

export const sampleRepoWrapped: RepoWrapped = {
  repo: {
    fullName: "vercel/next.js",
    description: "The React Framework for the Web",
    stars: 132_400,
    htmlUrl: "https://github.com/vercel/next.js",
  },
  totalCommits: 1_847,
  commitsByWeek,
  commitsByDay,
  busiestMonth: {
    name: "October",
    commits: 214,
  },
  busiestDay: {
    date: "2025-10-14",
    commits: 38,
  },
  longestStreakDays: 19,
  punchCard,
  peakHour: 22,
  peakWeekday: 2,
  persona: "Night Owl",
  languages: [
    { name: "TypeScript", percent: 68 },
    { name: "JavaScript", percent: 22 },
    { name: "Rust", percent: 6 },
    { name: "Other", percent: 4 },
  ],
  topContributors: [
    {
      login: "timneutkens",
      avatarUrl: "https://github.com/timneutkens.png",
      commits: 142,
    },
    {
      login: "ijjk",
      avatarUrl: "https://github.com/ijjk.png",
      commits: 119,
    },
    {
      login: "leerob",
      avatarUrl: "https://github.com/leerob.png",
      commits: 96,
    },
    {
      login: "huozhi",
      avatarUrl: "https://github.com/huozhi.png",
      commits: 83,
    },
    {
      login: "shuding",
      avatarUrl: "https://github.com/shuding.png",
      commits: 71,
    },
  ],
};
