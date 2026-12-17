import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { sampleRepoWrapped } from "../src/fixtures/sample";
import "../src/style.css";
import { StoryPlayer } from "../src/cards/StoryPlayer";

const rootElement = document.getElementById("root");
const previewData = new URLSearchParams(location.search).has("long-name")
  ? {
      ...sampleRepoWrapped,
      repo: {
        ...sampleRepoWrapped.repo,
        fullName: "microsoft/vscode-python-environments",
      },
    }
  : sampleRepoWrapped;

if (!rootElement) {
  throw new Error("Story preview root element was not found");
}

document.body.style.minHeight = "100svh";
document.body.style.display = "grid";
document.body.style.placeItems = "center";
rootElement.style.width = "100%";
rootElement.style.minHeight = "100svh";
rootElement.style.display = "grid";
rootElement.style.placeItems = "center";

createRoot(rootElement).render(
  <StrictMode>
    <StoryPlayer data={previewData} />
  </StrictMode>,
);
