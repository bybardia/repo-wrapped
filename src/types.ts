export interface RepoWrapped {
  repo: {
    fullName: string;
    /** Empty string when GitHub returns a null description. */
    description: string;
    stars: number;
    htmlUrl: string;
  };
  totalCommits: number;
  commitsByWeek: number[];
  /** 364 daily counts for the 52 weeks, ordered oldest to newest. */
  commitsByDay: number[];
  /** ISO date (YYYY-MM-DD) for the Sunday starting the first week. */
  periodStart: string;
  busiestMonth: {
    name: string;
    commits: number;
  };
  busiestDay: {
    date: string;
    commits: number;
  };
  longestStreakDays: number;
  /** Rows use GitHub weekday indexes: 0 = Sunday through 6 = Saturday. */
  punchCard: number[][];
  /** Peak commit hour in the 24-hour clock, from 0 through 23. */
  peakHour: number;
  /** GitHub weekday index: 0 = Sunday through 6 = Saturday. */
  peakWeekday: number;
  persona:
    | "Night Owl"
    | "Early Bird"
    | "9-to-5er"
    | "Weekend Warrior"
    | "Quiet Year";
  /** Integer percentages across all languages must sum to 100. */
  languages: Array<{
    name: string;
    percent: number;
  }>;
  topContributors: Array<{
    login: string;
    avatarUrl: string;
    commits: number;
  }>;
}
