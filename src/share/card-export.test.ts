import { afterEach, describe, expect, it, vi } from "vitest";
import { toPng } from "html-to-image";
import { createVerticalCardPng } from "./card-export";

vi.mock("html-to-image", () => ({
  toPng: vi.fn(),
}));

function installCanvasMock(hasContent: boolean) {
  const pixels = new Uint8ClampedArray(32 * 32 * 4);
  for (let index = 0; index < pixels.length; index += 4) {
    pixels[index] = 17;
    pixels[index + 1] = 17;
    pixels[index + 2] = 22;
    pixels[index + 3] = 255;
  }
  if (hasContent) {
    pixels[0] = 255;
  }

  const context = {
    drawImage: vi.fn(),
    getImageData: vi.fn(() => ({ data: pixels })),
  };
  const canvas = {
    width: 0,
    height: 0,
    getContext: vi.fn(() => context),
  };

  class MockImage {
    onload: (() => void) | null = null;
    onerror: (() => void) | null = null;

    set src(_value: string) {
      this.onload?.();
    }
  }

  vi.stubGlobal("Image", MockImage);
  vi.stubGlobal("document", {
    fonts: { ready: Promise.resolve() },
    createElement: vi.fn(() => canvas),
  });
}

afterEach(() => {
  vi.unstubAllGlobals();
  vi.clearAllMocks();
});

describe("vertical card export", () => {
  it("passes the on-canvas clone style and opaque background to html-to-image", async () => {
    installCanvasMock(true);
    vi.mocked(toPng).mockResolvedValue("data:image/png;base64,card");
    const target = { offsetHeight: 1920 } as HTMLElement;

    await createVerticalCardPng(target);

    expect(toPng).toHaveBeenCalledWith(target, {
      pixelRatio: 1,
      backgroundColor: "#111116",
      style: {
        position: "static",
        left: "0",
        top: "0",
        transform: "none",
        margin: "0",
      },
    });
  });

  it("rejects an image whose sampled pixels are all the background color", async () => {
    installCanvasMock(false);
    vi.mocked(toPng).mockResolvedValue("data:image/png;base64,blank");

    await expect(
      createVerticalCardPng({ offsetHeight: 1920 } as HTMLElement),
    ).rejects.toThrow("The exported card image is blank.");
  });
});
