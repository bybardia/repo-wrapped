import { describe, expect, it } from "vitest";
import {
  getLandscapeImageBounds,
  landscapeCanvasSize,
} from "./landscape-composition";

describe("landscape share image composition", () => {
  it("uses a 1200x675 canvas and fits the vertical image to its height", () => {
    const bounds = getLandscapeImageBounds(1080, 1920);

    expect(landscapeCanvasSize).toEqual({ width: 1200, height: 675 });
    expect(bounds).toEqual({
      x: 410.15625,
      y: 0,
      width: 379.6875,
      height: 675,
    });
  });
});
