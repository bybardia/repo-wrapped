import { useEffect, useRef, useState, type FormEvent } from "react";
import { StoryPlayer, SummaryCard } from "./cards";
import { loadRepoWrapped } from "./data";
import { sampleRepoWrapped } from "./fixtures/sample";
import { ShareBar, readRepoFromUrl, writeRepoToUrl } from "./share";
import type { RepoWrapped } from "./types";

export default function App() {
  const [repoUrl, setRepoUrl] = useState("");
  const [data, setData] = useState<RepoWrapped | null>(null);
  const [loading, setLoading] = useState(false);
  const [status, setStatus] = useState("");
  const [error, setError] = useState("");
  const [summaryTarget, setSummaryTarget] = useState<HTMLElement | null>(null);
  const initialLoadStarted = useRef(false);

  async function loadRepository(input: string) {
    setLoading(true);
    setData(null);
    setError("");
    setStatus("Finding the good stuff…");

    try {
      const result = await loadRepoWrapped(input, setStatus);
      window.history.replaceState(
        window.history.state,
        "",
        writeRepoToUrl(result.repo.fullName),
      );
      setRepoUrl(result.repo.fullName);
      setData(result);
      setStatus("");
    } catch (loadError) {
      setError(
        loadError instanceof Error
          ? loadError.message
          : "We couldn't load that repository. Please try again.",
      );
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    if (initialLoadStarted.current) return;
    initialLoadStarted.current = true;

    const repoFromUrl = readRepoFromUrl();
    if (repoFromUrl) {
      setRepoUrl(repoFromUrl);
      void loadRepository(repoFromUrl);
    }
  }, []);

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const input = repoUrl.trim();
    if (input) void loadRepository(input);
  }

  function handleTrySample() {
    const url = new URL(window.location.href);
    if (url.searchParams.has("repo")) {
      url.searchParams.delete("repo");
      window.history.replaceState(window.history.state, "", url);
    }
    setRepoUrl("");
    setData(sampleRepoWrapped);
    setError("");
    setStatus("");
  }

  return (
    <main className="page">
      <section className="hero" aria-labelledby="page-title">
        <p className="eyebrow">A year in open source</p>
        <h1 id="page-title">
          Your repository,
          <br />
          <span>wrapped.</span>
        </h1>
        <p className="intro">
          Meet the moments, milestones, and people behind a year of commits.
        </p>
        <form className="repo-form" onSubmit={handleSubmit}>
          <label className="visually-hidden" htmlFor="repo-url">
            Public GitHub repository URL or owner/name
          </label>
          <input
            id="repo-url"
            type="text"
            inputMode="url"
            value={repoUrl}
            onChange={(event) => setRepoUrl(event.target.value)}
            placeholder="https://github.com/owner/repo"
            autoComplete="url"
          />
          <button type="submit" disabled={loading || !repoUrl.trim()}>
            {loading ? "Finding your story…" : "See the story"}
          </button>
        </form>
        <button
          className="sample-button"
          type="button"
          onClick={handleTrySample}
          disabled={loading}
        >
          Try a sample
        </button>
        <p className="hint">Any public GitHub repository · last 12 months</p>
      </section>

      {loading && (
        <section
          className="loading-screen"
          role="status"
          aria-live="polite"
          aria-busy="true"
        >
          <div className="loading-orbit" aria-hidden="true">
            <span />
          </div>
          <p>{status}</p>
        </section>
      )}

      {error && (
        <p className="load-error" role="alert">
          {error}
        </p>
      )}

      {data && (
        <section className="story-area" aria-label={`${data.repo.fullName} story`}>
          <StoryPlayer data={data} />
          <ShareBar target={summaryTarget} repoFullName={data.repo.fullName} />
          <div
            className="summary-export-target"
            aria-hidden="true"
            ref={setSummaryTarget}
          >
            <SummaryCard data={data} />
          </div>
        </section>
      )}
    </main>
  );
}
