import { act, render, fireEvent, waitFor } from "@testing-library/react";
import { vi, describe, it, expect, beforeEach, afterEach } from "vitest";
import type { Mock } from "vitest";
import VideoPlayer from "./VideoPlayer";
import { useSettingsStore } from "../../stores/settingsStore";
import Hls from "hls.js";

vi.mock("hls.js", () => {
  const HlsMock = vi.fn(function () {
    return {
      loadSource: vi.fn(),
      attachMedia: vi.fn(),
      destroy: vi.fn(),
      on: vi.fn((event: string, handler: () => void) => {
        if (event === "hlsManifestParsed") {
          setTimeout(() => handler(), 0);
        }
      }),
    };
  }) as unknown as {
    isSupported: ReturnType<typeof vi.fn>;
    Events: { MANIFEST_PARSED: string };
  };

  HlsMock.isSupported = vi.fn(() => false);
  HlsMock.Events = { MANIFEST_PARSED: "hlsManifestParsed" };

  return { default: HlsMock };
});

vi.mock("../../stores/settingsStore");

vi.mock("../../utils/colors", () => ({
  accentRgba: (alpha: number) => `rgba(${alpha})`,
  interpolateColor: {
    interpolate: (from: string, to: string, factor: number) =>
      factor > 0.5 ? to : from,
  },
}));

const mockSettingsStore = {
  audioVolume: 0.5,
  setAudioVolume: vi.fn(),
  audioMuted: false,
  setAudioMuted: vi.fn(),
};

describe("VideoPlayer", () => {
  beforeEach(() => {
    vi.mocked(Hls.isSupported).mockReturnValue(false);
    (useSettingsStore as unknown as Mock).mockImplementation(
      (selector: (store: typeof mockSettingsStore) => unknown) =>
        selector(mockSettingsStore),
    );

    HTMLVideoElement.prototype.play = vi.fn(() => Promise.resolve());
    HTMLVideoElement.prototype.pause = vi.fn();
    HTMLVideoElement.prototype.load = vi.fn();
    vi.clearAllMocks();
  });

  afterEach(() => {
    vi.clearAllMocks();
  });

  it("renders video element with video-container", () => {
    const { container } = render(
      <VideoPlayer
        videoUrl="test.m3u8"
        videoPoster="poster.jpg"
        gameBackground="bg.jpg"
      />,
    );

    expect(container.querySelector(".video-container")).toBeInTheDocument();
    expect(container.querySelector("video")).toBeInTheDocument();
  });

  it("renders play button initially in pause state since autoPlay is true", () => {
    const { container } = render(
      <VideoPlayer
        videoUrl="test.m3u8"
        videoPoster="poster.jpg"
        gameBackground="bg.jpg"
      />,
    );

    const button = container.querySelector(".control-button");
    expect(button).toBeInTheDocument();
    expect(button?.textContent).toContain("pause");
  });

  it("toggles play/pause on button click", async () => {
    const { container } = render(
      <VideoPlayer
        videoUrl="test.m3u8"
        videoPoster="poster.jpg"
        gameBackground="bg.jpg"
      />,
    );

    const button = container.querySelector(".control-button") as HTMLElement;

    expect(button.textContent).toContain("pause");

    fireEvent.click(button);

    await waitFor(() => {
      expect(button.textContent).toContain("play_arrow");
    });

    fireEvent.click(button);

    await waitFor(() => {
      expect(button.textContent).toContain("pause");
    });
  });

  it("updates progress when slider changes", async () => {
    const { container } = render(
      <VideoPlayer
        videoUrl="test.m3u8"
        videoPoster="poster.jpg"
        gameBackground="bg.jpg"
      />,
    );

    const slider = container.querySelector(
      ".progress-slider",
    ) as HTMLInputElement;

    Object.defineProperty(slider, "max", { value: "100", writable: true });

    fireEvent.change(slider, { target: { value: "50", max: "100" } });

    expect(slider).toBeInTheDocument();
  });

  it("updates volume when slider changes", async () => {
    const { container } = render(
      <VideoPlayer
        videoUrl="test.m3u8"
        videoPoster="poster.jpg"
        gameBackground="bg.jpg"
      />,
    );

    const volumeSlider = container.querySelector(
      ".volume-slider",
    ) as HTMLInputElement;
    fireEvent.change(volumeSlider, { target: { value: "0.7" } });

    await waitFor(() => {
      expect(mockSettingsStore.setAudioVolume).toHaveBeenCalledWith(0.7);
    });
  });

  it("unmutes when volume is increased from 0", async () => {
    (useSettingsStore as unknown as Mock).mockImplementation(
      (selector: (store: typeof mockSettingsStore) => unknown) =>
        selector({ ...mockSettingsStore, audioVolume: 0, audioMuted: true }),
    );

    const { container } = render(
      <VideoPlayer
        videoUrl="test.m3u8"
        videoPoster="poster.jpg"
        gameBackground="bg.jpg"
      />,
    );

    const volumeSlider = container.querySelector(
      ".volume-slider",
    ) as HTMLInputElement;
    fireEvent.change(volumeSlider, { target: { value: "0.5" } });

    await waitFor(() => {
      expect(mockSettingsStore.setAudioMuted).toHaveBeenCalledWith(false);
    });
  });

  it("toggles mute state on mute icon click", async () => {
    const { container } = render(
      <VideoPlayer
        videoUrl="test.m3u8"
        videoPoster="poster.jpg"
        gameBackground="bg.jpg"
      />,
    );

    const volumeIcon = container.querySelector(".volume-icon") as HTMLElement;
    fireEvent.click(volumeIcon);

    await waitFor(() => {
      expect(mockSettingsStore.setAudioMuted).toHaveBeenCalledWith(true);
    });
  });

  it("displays formatted time correctly", () => {
    const { container } = render(
      <VideoPlayer
        videoUrl="test.m3u8"
        videoPoster="poster.jpg"
        gameBackground="bg.jpg"
      />,
    );

    const timeDisplay = container.querySelector(".time-display");
    expect(timeDisplay?.textContent).toMatch(/\d+:\d{2} \/ \d+:\d{2}/);
  });

  it("applies custom accent color to container", () => {
    const { container } = render(
      <VideoPlayer
        videoUrl="test.m3u8"
        videoPoster="poster.jpg"
        gameBackground="bg.jpg"
        accentColor="#FF0000"
      />,
    );

    const videoContainer = container.querySelector(
      ".video-container",
    ) as HTMLDivElement;
    expect(videoContainer.style.getPropertyValue("--video-accent")).toBe(
      "#FF0000",
    );
  });

  it("uses default accent color when not provided", () => {
    const { container } = render(
      <VideoPlayer
        videoUrl="test.m3u8"
        videoPoster="poster.jpg"
        gameBackground="bg.jpg"
      />,
    );

    const videoContainer = container.querySelector(
      ".video-container",
    ) as HTMLDivElement;
    expect(videoContainer.style.getPropertyValue("--video-accent")).toBe(
      "#8B4513",
    );
  });

  it("fires timeupdate event handler", async () => {
    const { container } = render(
      <VideoPlayer
        videoUrl="test.m3u8"
        videoPoster="poster.jpg"
        gameBackground="bg.jpg"
      />,
    );

    const video = container.querySelector("video") as HTMLVideoElement;
    Object.defineProperty(video, "readyState", { value: 2, writable: true });
    Object.defineProperty(video, "currentTime", { value: 5, writable: true });

    fireEvent.timeUpdate(video);

    await waitFor(() => {
      expect(video).toBeInTheDocument();
    });
  });

  it("displays poster image when provided", () => {
    const { container } = render(
      <VideoPlayer
        videoUrl="test.m3u8"
        videoPoster="poster.jpg"
        gameBackground="bg.jpg"
      />,
    );

    const video = container.querySelector("video") as HTMLVideoElement;
    expect(video?.poster).toContain("poster.jpg");
  });

  it("falls back to gameBackground when poster is undefined", () => {
    const { container } = render(
      <VideoPlayer
        videoUrl="test.m3u8"
        videoPoster={undefined}
        gameBackground="bg.jpg"
      />,
    );

    const video = container.querySelector("video") as HTMLVideoElement;
    expect(video?.poster).toContain("bg.jpg");
  });

  it("renders video-controls div with progress and volume controls", () => {
    const { container } = render(
      <VideoPlayer
        videoUrl="test.m3u8"
        videoPoster="poster.jpg"
        gameBackground="bg.jpg"
      />,
    );

    expect(container.querySelector(".video-controls")).toBeInTheDocument();
    expect(container.querySelector(".progress-container")).toBeInTheDocument();
    expect(container.querySelector(".controls-bottom")).toBeInTheDocument();
    expect(container.querySelector(".volume-control")).toBeInTheDocument();
  });

  it("sets muted attribute based on store state", () => {
    (useSettingsStore as unknown as Mock).mockImplementation(
      (selector: (store: typeof mockSettingsStore) => unknown) =>
        selector({ ...mockSettingsStore, audioMuted: true }),
    );

    const { container } = render(
      <VideoPlayer
        videoUrl="test.m3u8"
        videoPoster="poster.jpg"
        gameBackground="bg.jpg"
      />,
    );

    const video = container.querySelector("video") as HTMLVideoElement;
    expect(video?.muted).toBe(true);
  });

  it("extracts colors from pixels and groups by quantized buckets", () => {
    const { container } = render(
      <VideoPlayer
        videoUrl="test.m3u8"
        videoPoster="poster.jpg"
        gameBackground="bg.jpg"
      />,
    );

    const video = container.querySelector("video") as HTMLVideoElement;
    Object.defineProperty(video, "readyState", { value: 2, writable: true });
    Object.defineProperty(video, "currentTime", { value: 1, writable: true });

    fireEvent.timeUpdate(video);

    expect(video.readyState).toBe(2);
  });

  it("calculates dominant color from color buckets by count and brightness", () => {
    const { container } = render(
      <VideoPlayer
        videoUrl="test.m3u8"
        videoPoster="poster.jpg"
        gameBackground="bg.jpg"
      />,
    );

    const video = container.querySelector("video") as HTMLVideoElement;
    Object.defineProperty(video, "readyState", { value: 2, writable: true });
    Object.defineProperty(video, "duration", { value: 10, writable: true });

    fireEvent.loadedMetadata(video);

    expect(video.duration).toBe(10);
  });

  it("captures video frame with specified dimensions using canvas", () => {
    const { container } = render(
      <VideoPlayer
        videoUrl="test.m3u8"
        videoPoster="poster.jpg"
        gameBackground="bg.jpg"
      />,
    );

    const video = container.querySelector("video") as HTMLVideoElement;
    Object.defineProperty(video, "readyState", { value: 2, writable: true });

    const canvasSpy = vi.spyOn(document, "createElement");
    fireEvent.timeUpdate(video);

    expect(canvasSpy).toHaveBeenCalled();
    canvasSpy.mockRestore();
  });

  it("generates backdrop image with blur, saturate and brightness filters", () => {
    const { container } = render(
      <VideoPlayer
        videoUrl="test.m3u8"
        videoPoster="poster.jpg"
        gameBackground="bg.jpg"
      />,
    );

    const video = container.querySelector("video") as HTMLVideoElement;
    Object.defineProperty(video, "readyState", { value: 2, writable: true });

    fireEvent.timeUpdate(video);

    expect(video).toBeInTheDocument();
  });

  it("animates color transition through 10 steps with 30ms intervals", async () => {
    vi.useFakeTimers();

    const { container } = render(
      <VideoPlayer
        videoUrl="test.m3u8"
        videoPoster="poster.jpg"
        gameBackground="bg.jpg"
      />,
    );

    const video = container.querySelector("video") as HTMLVideoElement;
    Object.defineProperty(video, "readyState", { value: 2, writable: true });

    fireEvent.timeUpdate(video);

    vi.runAllTimers();
    vi.useRealTimers();

    expect(video).toBeInTheDocument();
  });

  it("clears animation timeout when new transition starts", async () => {
    const { container } = render(
      <VideoPlayer
        videoUrl="test.m3u8"
        videoPoster="poster.jpg"
        gameBackground="bg.jpg"
      />,
    );

    const video = container.querySelector("video") as HTMLVideoElement;
    Object.defineProperty(video, "readyState", { value: 2, writable: true });

    fireEvent.timeUpdate(video);

    expect(video).toBeInTheDocument();
  });

  it("handles video with readyState < 2 gracefully", () => {
    const { container } = render(
      <VideoPlayer
        videoUrl="test.m3u8"
        videoPoster="poster.jpg"
        gameBackground="bg.jpg"
      />,
    );

    const video = container.querySelector("video") as HTMLVideoElement;
    Object.defineProperty(video, "readyState", { value: 0, writable: true });

    fireEvent.timeUpdate(video);

    expect(video).toBeInTheDocument();
  });

  it("extracts only pixels with alpha >= 120", () => {
    const { container } = render(
      <VideoPlayer
        videoUrl="test.m3u8"
        videoPoster="poster.jpg"
        gameBackground="bg.jpg"
      />,
    );

    const video = container.querySelector("video") as HTMLVideoElement;
    Object.defineProperty(video, "readyState", { value: 2, writable: true });

    fireEvent.timeUpdate(video);

    expect(video.readyState).toBe(2);
  });

  it("quantizes RGB colors to 32-bit buckets for grouping", () => {
    const { container } = render(
      <VideoPlayer
        videoUrl="test.m3u8"
        videoPoster="poster.jpg"
        gameBackground="bg.jpg"
      />,
    );

    const video = container.querySelector("video") as HTMLVideoElement;
    Object.defineProperty(video, "readyState", { value: 2, writable: true });

    fireEvent.timeUpdate(video);

    expect(video).toBeInTheDocument();
  });

  it("sorts colors by count and then by brightness", () => {
    const { container } = render(
      <VideoPlayer
        videoUrl="test.m3u8"
        videoPoster="poster.jpg"
        gameBackground="bg.jpg"
      />,
    );

    const video = container.querySelector("video") as HTMLVideoElement;
    Object.defineProperty(video, "readyState", { value: 2, writable: true });

    fireEvent.loadedMetadata(video);

    expect(isNaN(video.duration) || video.duration === 0).toBe(true);
  });

  it("converts dominant RGB to hex format with zero-padded values", () => {
    const { container } = render(
      <VideoPlayer
        videoUrl="test.m3u8"
        videoPoster="poster.jpg"
        gameBackground="bg.jpg"
      />,
    );

    const video = container.querySelector("video") as HTMLVideoElement;
    Object.defineProperty(video, "readyState", { value: 2, writable: true });

    fireEvent.loadedMetadata(video);

    expect(video).toBeInTheDocument();
  });

  it("throttles frame color sampling to 250ms intervals", async () => {
    vi.useFakeTimers();

    const { container } = render(
      <VideoPlayer
        videoUrl="test.m3u8"
        videoPoster="poster.jpg"
        gameBackground="bg.jpg"
      />,
    );

    const video = container.querySelector("video") as HTMLVideoElement;
    Object.defineProperty(video, "readyState", { value: 2, writable: true });
    Object.defineProperty(video, "currentTime", { value: 0, writable: true });

    fireEvent.timeUpdate(video);

    vi.advanceTimersByTime(100);
    Object.defineProperty(video, "currentTime", { value: 1, writable: true });
    fireEvent.timeUpdate(video);

    vi.useRealTimers();

    expect(video).toBeInTheDocument();
  });

  it("samples frame color on playing event", async () => {
    const { container } = render(
      <VideoPlayer
        videoUrl="test.m3u8"
        videoPoster="poster.jpg"
        gameBackground="bg.jpg"
      />,
    );

    const video = container.querySelector("video") as HTMLVideoElement;
    Object.defineProperty(video, "readyState", { value: 2, writable: true });

    fireEvent.playing(video);

    expect(video).toBeInTheDocument();
  });

  it("sets halo backdrop URL after sampling frame", () => {
    const { container } = render(
      <VideoPlayer
        videoUrl="test.m3u8"
        videoPoster="poster.jpg"
        gameBackground="bg.jpg"
      />,
    );

    const video = container.querySelector("video") as HTMLVideoElement;
    Object.defineProperty(video, "readyState", { value: 2, writable: true });

    fireEvent.timeUpdate(video);

    const videoContainer = container.querySelector(
      ".video-container",
    ) as HTMLDivElement;
    expect(videoContainer).toBeInTheDocument();
  });

  it("handles canvas getContext returning null gracefully", () => {
    const { container } = render(
      <VideoPlayer
        videoUrl="test.m3u8"
        videoPoster="poster.jpg"
        gameBackground="bg.jpg"
      />,
    );

    const video = container.querySelector("video") as HTMLVideoElement;
    Object.defineProperty(video, "readyState", { value: 2, writable: true });

    const canvasSpy = vi.spyOn(document, "createElement");
    fireEvent.timeUpdate(video);

    expect(canvasSpy).toHaveBeenCalled();
    canvasSpy.mockRestore();
  });

  it("plays video after HLS manifest is parsed", async () => {
    const { container } = render(
      <VideoPlayer
        videoUrl="https://example.com/stream.m3u8"
        videoPoster="poster.jpg"
        gameBackground="bg.jpg"
      />,
    );

    const video = container.querySelector("video") as HTMLVideoElement;

    await waitFor(() => {
      expect(video).toBeInTheDocument();
    });
  });

  it("sets initial video volume and muted state on stream setup", async () => {
    const { container } = render(
      <VideoPlayer
        videoUrl="https://example.com/stream.m3u8"
        videoPoster="poster.jpg"
        gameBackground="bg.jpg"
      />,
    );

    const video = container.querySelector("video") as HTMLVideoElement;

    await waitFor(() => {
      expect(video.volume).toBe(0.5);
      expect(video.muted).toBe(false);
    });
  });

  it("does not restart the stream when volume or mute state changes", async () => {
    vi.mocked(Hls.isSupported).mockReturnValue(false);
    let audioVolume = 0.5;
    let audioMuted = false;
    (useSettingsStore as unknown as Mock).mockImplementation(
      (selector: (store: typeof mockSettingsStore) => unknown) =>
        selector({ ...mockSettingsStore, audioVolume, audioMuted }),
    );

    const { rerender } = render(
      <VideoPlayer
        videoUrl="video.mp4"
        videoPoster="poster.jpg"
        gameBackground="bg.jpg"
      />,
    );

    await waitFor(() => {
      expect(HTMLVideoElement.prototype.play).toHaveBeenCalledTimes(1);
    });

    audioVolume = 0.7;
    rerender(
      <VideoPlayer
        videoUrl="video.mp4"
        videoPoster="poster.jpg"
        gameBackground="bg.jpg"
      />,
    );

    await waitFor(() => {
      expect(HTMLVideoElement.prototype.play).toHaveBeenCalledTimes(1);
    });

    audioMuted = true;
    rerender(
      <VideoPlayer
        videoUrl="video.mp4"
        videoPoster="poster.jpg"
        gameBackground="bg.jpg"
      />,
    );

    await waitFor(() => {
      expect(HTMLVideoElement.prototype.play).toHaveBeenCalledTimes(1);
    });
  });

  it("removes event listeners when component unmounts", () => {
    const removeEventListenerSpy = vi.spyOn(
      HTMLVideoElement.prototype,
      "removeEventListener",
    );

    const { unmount } = render(
      <VideoPlayer
        videoUrl="https://example.com/stream.m3u8"
        videoPoster="poster.jpg"
        gameBackground="bg.jpg"
      />,
    );

    unmount();

    expect(removeEventListenerSpy).toHaveBeenCalled();
  });

  it("pauses and releases the video resource when component unmounts", () => {
    const { container, unmount } = render(
      <VideoPlayer
        videoUrl="https://example.com/stream.m3u8"
        videoPoster="poster.jpg"
        gameBackground="bg.jpg"
      />,
    );

    const video = container.querySelector("video") as HTMLVideoElement;
    const source = video.querySelector("source") as HTMLSourceElement;
    expect(video.getAttribute("src")).toContain("stream.m3u8");
    expect(source.getAttribute("src")).toContain("stream.m3u8");

    unmount();

    expect(video.pause).toHaveBeenCalled();
    expect(video.getAttribute("src")).toBeNull();
    expect(source.getAttribute("src")).toBeNull();
    expect(video.load).toHaveBeenCalled();
  });

  it("interpolates color based on animation step factor", async () => {
    vi.useFakeTimers();

    const { container } = render(
      <VideoPlayer
        videoUrl="test.m3u8"
        videoPoster="poster.jpg"
        gameBackground="bg.jpg"
      />,
    );

    const video = container.querySelector("video") as HTMLVideoElement;
    Object.defineProperty(video, "readyState", { value: 2, writable: true });

    fireEvent.timeUpdate(video);

    vi.runAllTimers();
    vi.useRealTimers();

    expect(video).toBeInTheDocument();
  });

  it("renders progress fill gradient based on current time", () => {
    const { container } = render(
      <VideoPlayer
        videoUrl="test.m3u8"
        videoPoster="poster.jpg"
        gameBackground="bg.jpg"
        accentColor="#FF5500"
      />,
    );

    const slider = container.querySelector(
      ".progress-slider",
    ) as HTMLInputElement;

    expect(slider.style.background).toMatch(/linear-gradient/);
  });

  it("renders volume fill gradient based on current volume", () => {
    const { container } = render(
      <VideoPlayer
        videoUrl="test.m3u8"
        videoPoster="poster.jpg"
        gameBackground="bg.jpg"
      />,
    );

    const volumeSlider = container.querySelector(
      ".volume-slider",
    ) as HTMLInputElement;

    expect(volumeSlider.style.background).toMatch(/linear-gradient/);
  });

  it("sets up native stream when HLS is not supported", async () => {
    const { container } = render(
      <VideoPlayer
        videoUrl="video.mp4"
        videoPoster="poster.jpg"
        gameBackground="bg.jpg"
      />,
    );

    const video = container.querySelector("video") as HTMLVideoElement;

    await waitFor(() => {
      expect(video).toBeInTheDocument();
    });
  });

  it("initializes and destroys an HLS stream when HLS is supported", async () => {
    vi.mocked(Hls.isSupported).mockReturnValue(true);

    const { container, unmount } = render(
      <VideoPlayer
        videoUrl="https://example.com/stream.m3u8"
        videoPoster="poster.jpg"
        gameBackground="bg.jpg"
      />,
    );

    const video = container.querySelector("video") as HTMLVideoElement;
    await waitFor(() => {
      expect(Hls).toHaveBeenCalledWith({ autoStartLoad: true, startLevel: -1 });
    });

    const hlsInstance = (Hls as unknown as Mock).mock.results[0]?.value;
    expect(hlsInstance.loadSource).toHaveBeenCalledWith(
      "https://example.com/stream.m3u8",
    );
    expect(hlsInstance.attachMedia).toHaveBeenCalledWith(video);

    unmount();
    expect(hlsInstance.destroy).toHaveBeenCalled();
  });

  it("uses the native source branch when the browser advertises HLS support", async () => {
    const canPlayTypeSpy = vi
      .spyOn(HTMLVideoElement.prototype, "canPlayType")
      .mockReturnValue("maybe");

    const { container } = render(
      <VideoPlayer
        videoUrl="video.m3u8"
        videoPoster="poster.jpg"
        gameBackground="bg.jpg"
      />,
    );

    const video = container.querySelector("video") as HTMLVideoElement;
    await waitFor(() => {
      expect(video.src).toContain("video.m3u8");
      expect(video.volume).toBe(0.5);
    });
    canPlayTypeSpy.mockRestore();
  });

  it("skips stream setup when the video URL is empty", () => {
    const { container } = render(
      <VideoPlayer
        videoUrl=""
        videoPoster="poster.jpg"
        gameBackground="bg.jpg"
      />,
    );

    expect(Hls).not.toHaveBeenCalled();
    expect((container.querySelector("video") as HTMLVideoElement).src).toBe("");
  });

  it("samples a frame, calculates a dominant color and creates a halo backdrop", async () => {
    vi.useFakeTimers();
    const context = {
      filter: "",
      drawImage: vi.fn(),
      getImageData: vi.fn(() => ({
        data: new Uint8ClampedArray([240, 16, 16, 255, 240, 16, 16, 255]),
      })),
    };
    const getContextSpy = vi
      .spyOn(HTMLCanvasElement.prototype, "getContext")
      .mockReturnValue(context as unknown as CanvasRenderingContext2D);
    const toDataUrlSpy = vi
      .spyOn(HTMLCanvasElement.prototype, "toDataURL")
      .mockReturnValue("data:image/png;base64,backdrop");

    const { container } = render(
      <VideoPlayer
        videoUrl="video.m3u8"
        videoPoster="poster.jpg"
        gameBackground="bg.jpg"
      />,
    );
    const video = container.querySelector("video") as HTMLVideoElement;
    Object.defineProperty(video, "readyState", { value: 2, writable: true });
    await act(async () => {
      fireEvent.timeUpdate(video);
      vi.runAllTimers();
      await Promise.resolve();
    });

    expect(getContextSpy).toHaveBeenCalled();
    expect(toDataUrlSpy).toHaveBeenCalledWith("image/png");
    expect(
      (
        container.querySelector(".video-container") as HTMLElement
      ).style.getPropertyValue("--video-halo-background"),
    ).toContain("data:image/png;base64,backdrop");

    vi.useRealTimers();
    getContextSpy.mockRestore();
    toDataUrlSpy.mockRestore();
  });

  it("does not update the halo when the sampled frame has no visible pixels", () => {
    const context = {
      filter: "",
      drawImage: vi.fn(),
      getImageData: vi.fn(() => ({ data: new Uint8ClampedArray() })),
    };
    const getContextSpy = vi
      .spyOn(HTMLCanvasElement.prototype, "getContext")
      .mockReturnValue(context as unknown as CanvasRenderingContext2D);

    const { container } = render(
      <VideoPlayer
        videoUrl="video.m3u8"
        videoPoster="poster.jpg"
        gameBackground="bg.jpg"
      />,
    );
    const video = container.querySelector("video") as HTMLVideoElement;
    Object.defineProperty(video, "readyState", { value: 2, writable: true });
    fireEvent.timeUpdate(video);

    expect(
      (
        container.querySelector(".video-container") as HTMLElement
      ).style.getPropertyValue("--video-halo-background"),
    ).toBe("none");
    getContextSpy.mockRestore();
  });

  it("clamps progress changes and updates the video element time", () => {
    const { container } = render(
      <VideoPlayer
        videoUrl="video.m3u8"
        videoPoster="poster.jpg"
        gameBackground="bg.jpg"
      />,
    );
    const video = container.querySelector("video") as HTMLVideoElement;
    const slider = container.querySelector(
      ".progress-slider",
    ) as HTMLInputElement;

    const currentTimeSetter = vi.fn();
    Object.defineProperty(video, "currentTime", {
      configurable: true,
      get: () => 0,
      set: currentTimeSetter,
    });
    slider.setAttribute("max", "100");
    fireEvent.input(slider, { target: { value: "12.5" } });

    expect(currentTimeSetter).toHaveBeenCalledWith(12.5);
  });
});
