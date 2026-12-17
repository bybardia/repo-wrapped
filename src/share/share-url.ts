/// <reference types="vite/client" />

const repoFullNamePattern = /^[A-Za-z0-9-]+\/[A-Za-z0-9._-]+$/;

export function isValidRepoFullName(repoFullName: string): boolean {
  return repoFullNamePattern.test(repoFullName);
}

export function readRepoFromUrl(url: string | URL = window.location.href): string | null {
  const repoFullName = new URL(url).searchParams.get("repo");
  return repoFullName && isValidRepoFullName(repoFullName) ? repoFullName : null;
}

export function writeRepoToUrl(
  repoFullName: string,
  url: string | URL = window.location.href,
): string {
  if (!isValidRepoFullName(repoFullName)) {
    throw new Error("Repository name must be in owner/name format.");
  }

  const shareUrl = new URL(url);
  shareUrl.searchParams.set("repo", repoFullName);
  return shareUrl.toString();
}

export function createRepoShareUrl(repoFullName: string): string {
  return writeRepoToUrl(
    repoFullName,
    `${window.location.origin}${import.meta.env.BASE_URL}`,
  );
}
