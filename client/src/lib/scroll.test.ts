import { afterEach, describe, expect, it, vi } from "vitest";
import { scrollToPageTop } from "./scroll";

afterEach(() => {
  vi.unstubAllGlobals();
});

/**
 * Installs a minimal `window` stub and hands back a `flush` that drains the
 * queued animation frames one batch at a time, so the two-frame deferral is
 * observable rather than assumed.
 */
function stubWindow(overrides: Record<string, unknown> = {}) {
  const scrollTo = vi.fn();
  let frames: FrameRequestCallback[] = [];
  const requestAnimationFrame = vi.fn((callback: FrameRequestCallback) => {
    frames.push(callback);
    return frames.length;
  });
  const flush = () => {
    const pending = frames;
    frames = [];
    pending.forEach((callback) => callback(0));
  };
  vi.stubGlobal("window", { scrollTo, requestAnimationFrame, ...overrides });
  return { scrollTo, requestAnimationFrame, flush };
}

describe("scrollToPageTop", () => {
  it("is a no-op when there is no window (SSR)", () => {
    expect(() => scrollToPageTop()).not.toThrow();
  });

  it("waits two frames, then scrolls smoothly to the top", () => {
    const { scrollTo, flush } = stubWindow();
    scrollToPageTop();
    expect(scrollTo).not.toHaveBeenCalled();
    flush();
    expect(scrollTo).not.toHaveBeenCalled();
    flush();
    expect(scrollTo).toHaveBeenCalledWith({ top: 0, left: 0, behavior: "smooth" });
  });

  it("skips the animation when the user prefers reduced motion", () => {
    const matchMedia = vi.fn(() => ({ matches: true }));
    const { scrollTo, flush } = stubWindow({ matchMedia });
    scrollToPageTop();
    flush();
    flush();
    expect(matchMedia).toHaveBeenCalledWith("(prefers-reduced-motion: reduce)");
    expect(scrollTo).toHaveBeenCalledWith({ top: 0, left: 0, behavior: "auto" });
  });

  it("scrolls immediately when animation frames are unavailable", () => {
    const { scrollTo } = stubWindow({ requestAnimationFrame: undefined });
    scrollToPageTop();
    expect(scrollTo).toHaveBeenCalledWith({ top: 0, left: 0, behavior: "smooth" });
  });
});
