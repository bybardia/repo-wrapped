export interface RepoWrapped {
  repo: {
    fullName: string;
    description: string;
    stars: number;
    htmlUrl: string;
  };
  totalCommits: number;
  commitsByWeek: number[];
  /** Daily counts for the trailing year, ordered oldest to newest. */
  commitsByDay: number[];
  busiestMonth: {
    name: string;
    commits: number;
  };
  busiestDay: {
    date: string;
    commits: number;
  };
  longestStreakDays: number;
  punchCard: number[][];
  peakHour: number;
  peakWeekday: number;
  persona: "Night Owl" | "Early Bird" | "9-to-5er" | "Weekend Warrior";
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
