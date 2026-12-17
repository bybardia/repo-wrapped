import { useState } from "react";
import { toPng } from "html-to-image";
import { composeLandscapeImage } from "./landscape-composition";
import { createRepoShareUrl, isValidRepoFullName } from "./share-url";
import "./share-bar.css";

export type ShareBarProps = {
  target: HTMLElement | null;
  repoFullName: string;
};

async function prepareAvatarImages(target: HTMLElement): Promise<void> {
  const targetImage = target.matches("img") ? [target as HTMLImageElement] : [];
  const images = [
    ...targetImage,
    ...target.querySelectorAll<HTMLImageElement>("img"),
  ].filter((image) => {
    try {
      return new URL(image.src).hostname === "avatars.githubusercontent.com";
    } catch {
      return false;
    }
  });

  await Promise.all(
    images.map(
      (image) =>
        new Promise<void>((resolve, reject) => {
          if (image.crossOrigin !== "anonymous") {
            const source = image.src;
            image.crossOrigin = "anonymous";
            image.src = source;
          }

          if (image.complete) {
            if (image.naturalWidth > 0) {
              resolve();
            } else {
              reject(new Error("A GitHub avatar could not be loaded."));
            }
            return;
          }

          image.addEventListener("load", () => resolve(), { once: true });
          image.addEventListener(
            "error",
            () => reject(new Error("A GitHub avatar could not be loaded.")),
            { once: true },
          );
        }),
    ),
  );
}

function downloadPng(dataUrl: string, fileName: string): void {
  const link = document.createElement("a");
  link.download = fileName;
  link.href = dataUrl;
  link.click();
}

export function ShareBar({ target, repoFullName }: ShareBarProps) {
  const [exporting, setExporting] = useState(false);
  const [message, setMessage] = useState("");
  const canShare = isValidRepoFullName(repoFullName);

  async function handleDownload() {
    if (!target || exporting) return;

    setExporting(true);
    setMessage("");
    try {
      await prepareAvatarImages(target);
      if (target.offsetHeight <= 0) {
        throw new Error("The card has no visible height.");
      }

      const verticalImage = await toPng(target, {
        pixelRatio: 1920 / target.offsetHeight,
      });
      const landscapeImage = await composeLandscapeImage(verticalImage);
      const fileBase = repoFullName.replace(/[^A-Za-z0-9-]+/g, "-");
      downloadPng(verticalImage, `${fileBase}-1080x1920.png`);
      downloadPng(landscapeImage, `${fileBase}-1200x675.png`);
      setMessage("Your share images are ready.");
    } catch {
      setMessage("Couldn't create the images. Check your connection and try again.");
    } finally {
      setExporting(false);
    }
  }

  function handleShareOnX() {
    if (!canShare) return;

    const intentUrl = new URL("https://x.com/intent/post");
    intentUrl.searchParams.set("text", "My repo's year, wrapped 🎁");
    intentUrl.searchParams.set("url", createRepoShareUrl(repoFullName));
    window.open(intentUrl.toString(), "_blank", "noopener,noreferrer");
  }

  return (
    <div className="share-bar">
      <button
        className="share-bar__button share-bar__button--primary"
        type="button"
        onClick={handleDownload}
        disabled={!target || exporting}
      >
        {exporting ? "Creating images…" : "Download card"}
      </button>
      <button
        className="share-bar__button"
        type="button"
        onClick={handleShareOnX}
        disabled={!canShare}
      >
        Share on X
      </button>
      <span className="share-bar__message" role="status" aria-live="polite">
        {message}
      </span>
    </div>
  );
}
