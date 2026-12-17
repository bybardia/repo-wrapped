import type { RepoWrapped } from "../types";

export async function loadRepoWrapped(
  owner: string,
  repo: string,
): Promise<RepoWrapped> {
  void owner;
  void repo;
  throw new Error("not implemented");
}
