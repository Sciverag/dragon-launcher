import { useRef, useState, useEffect, useCallback } from "react";
import Hls from "hls.js";
import { useSettingsStore } from "../../stores/settingsStore";
import { accentRgba as utilAccentRgba, interpolateColor as utilInterpolateColor } from "../../utils/colors";
import "./VideoPlayer.css";

interface videoPlayerProps {
  videoUrl: string;
  videoPoster: string | undefined;
  gameBackground: string;
  accentColor?: string;
}

export default function VideoPlayer({
  videoUrl,
  videoPoster,
  gameBackground,
  accentColor = "#8B4513",
}: videoPlayerProps) {
  const globalAudioVolume = useSettingsStore((state) => state.audioVolume);
  const setGlobalAudioVolume = useSettingsStore(
    (state) => state.setAudioVolume,
  );
  const globalAudioMuted = useSettingsStore((state) => state.audioMuted);
  const setGlobalAudioMuted = useSettingsStore((state) => state.setAudioMuted);
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const [isPlaying, setIsPlaying] = useState(true);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const [, setFrameAccentColor] = useState(accentColor);
  const [haloAccentColor, setHaloAccentColor] = useState(accentColor);
  const [haloBackdropUrl, setHaloBackdropUrl] = useState<string | null>(null);
  const videoContainerRef = useRef<HTMLDivElement | null>(null);
  const lastColorSampleRef = useRef(0);
  const accentColorRef = useRef(accentColor);
  const volumeRef = useRef(globalAudioVolume);
  const mutedRef = useRef(globalAudioMuted);
  const haloTransitionRef = useRef<number | null>(null);

  const accentRgba = useCallback(
    (alpha: number) => utilAccentRgba(alpha, haloAccentColor),
    [haloAccentColor]
  );

  const getProgressFill = useCallback(
    (progress: number) => {
      const clampedProgress = Math.max(0, Math.min(100, progress));
      return `linear-gradient(to right, ${accentColor} 0%, ${accentColor} ${clampedProgress}%, rgba(255, 255, 255, 0.18) ${clampedProgress}%, rgba(255, 255, 255, 0.18) 100%)`;
    },
    [accentColor]
  );

  const extractColorFromPixels = useCallback(
    (data: Uint8ClampedArray) => {
      const buckets = new Map<
        string,
        { count: number; r: number; g: number; b: number }
      >();

      for (let index = 0; index < data.length; index += 16) {
        const alpha = data[index + 3];
        if (alpha < 120) continue;

        const red = data[index];
        const green = data[index + 1];
        const blue = data[index + 2];
        const quantizedRed = Math.round(red / 32) * 32;
        const quantizedGreen = Math.round(green / 32) * 32;
        const quantizedBlue = Math.round(blue / 32) * 32;
        const key = `${quantizedRed}-${quantizedGreen}-${quantizedBlue}`;
        const existingBucket = buckets.get(key);

        if (existingBucket) {
          existingBucket.count += 1;
          existingBucket.r += red;
          existingBucket.g += green;
          existingBucket.b += blue;
        } else {
          buckets.set(key, { count: 1, r: red, g: green, b: blue });
        }
      }

      return buckets;
    },
    []
  );

  const calculateDominantColor = useCallback(
    (buckets: Map<string, { count: number; r: number; g: number; b: number }>
    ) => {
      const dominantBucket = [...buckets.values()].sort((left, right) => {
        const leftBrightness = left.r * 0.299 + left.g * 0.587 + left.b * 0.114;
        const rightBrightness =
          right.r * 0.299 + right.g * 0.587 + right.b * 0.114;
        return right.count - left.count || rightBrightness - leftBrightness;
      })[0];

      const red = Math.round(dominantBucket.r / dominantBucket.count);
      const green = Math.round(dominantBucket.g / dominantBucket.count);
      const blue = Math.round(dominantBucket.b / dominantBucket.count);

      const toHex = (value: number) => value.toString(16).padStart(2, "0");
      return `#${toHex(red)}${toHex(green)}${toHex(blue)}`;
    },
    []
  );

  const captureVideoFrame = useCallback(
    (video: HTMLVideoElement, width: number, height: number) => {
      const canvas = document.createElement("canvas");
      canvas.width = width;
      canvas.height = height;

      const context = canvas.getContext("2d");
      if (!context) return null;

      context.drawImage(video, 0, 0, width, height);
      return context.getImageData(0, 0, width, height);
    },
    []
  );

  const generateBackdropImage = useCallback(
    (video: HTMLVideoElement, width: number, height: number) => {
      const backdropCanvas = document.createElement("canvas");
      backdropCanvas.width = width;
      backdropCanvas.height = height;
      const backdropContext = backdropCanvas.getContext("2d");
      if (!backdropContext) return null;

      backdropContext.filter = "blur(20px) saturate(1.35) brightness(1.2)";
      backdropContext.drawImage(video, 0, 0, width, height);
      return backdropCanvas.toDataURL("image/png");
    },
    []
  );

  const animateColorTransition = useCallback(
    (
      fromColor: string,
      toColor: string,
      onColorChange: (color: string) => void
    ) => {
      if (haloTransitionRef.current) {
        window.clearTimeout(haloTransitionRef.current);
      }

      const steps = 10;
      let step = 0;

      const animate = () => {
        if (step > steps) return;
        const factor = step / steps;
        const nextColor = utilInterpolateColor.interpolate(
          fromColor,
          toColor,
          factor
        );
        onColorChange(nextColor);
        step += 1;
        haloTransitionRef.current = window.setTimeout(animate, 30);
      };

      animate();
    },
    []
  );

  const sampleFrameColor = useCallback(() => {
    const video = videoRef.current;
    if (!video || video.readyState < 2) {
      setFrameAccentColor(accentColorRef.current);
      return;
    }

    const now = Date.now();
    if (now - lastColorSampleRef.current < 250) return;
    lastColorSampleRef.current = now;

    const frameData = captureVideoFrame(video, 80, 45);
    if (!frameData) return;

    const colorBuckets = extractColorFromPixels(frameData.data);
    if (colorBuckets.size === 0) return;

    const sampledColor = calculateDominantColor(colorBuckets);
    setFrameAccentColor(sampledColor);

    const backdropUrl = generateBackdropImage(video, 320, 180);
    if (backdropUrl) {
      setHaloBackdropUrl(backdropUrl);
    }

    animateColorTransition(haloAccentColor, sampledColor, setHaloAccentColor);
  }, [
    captureVideoFrame,
    extractColorFromPixels,
    calculateDominantColor,
    generateBackdropImage,
    animateColorTransition,
    haloAccentColor,
  ]);

  const setupHlsStream = useCallback(
    (video: HTMLVideoElement, url: string, onPlay: () => void, onPause: () => void) => {
      const hls = new Hls({ autoStartLoad: true, startLevel: -1 });
      hls.loadSource(url);
      hls.attachMedia(video);
      hls.on(Hls.Events.MANIFEST_PARSED, () => {
        video.play().catch(() => {});
      });
      video.addEventListener("play", onPlay);
      video.addEventListener("pause", onPause);
      video.volume = volumeRef.current;
      video.muted = mutedRef.current;

      return () => {
        hls.destroy();
        video.removeEventListener("play", onPlay);
        video.removeEventListener("pause", onPause);
      };
    },
    []
  );

  const setupNativeStream = useCallback(
    (video: HTMLVideoElement, url: string, onPlay: () => void, onPause: () => void) => {
      video.src = url;
      video.play().catch(() => {});
      video.addEventListener("play", onPlay);
      video.addEventListener("pause", onPause);
      video.volume = volumeRef.current;
      video.muted = mutedRef.current;

      return () => {
        video.removeEventListener("play", onPlay);
        video.removeEventListener("pause", onPause);
      };
    },
    []
  );

  useEffect(() => {
    accentColorRef.current = accentColor;
  }, [accentColor]);

  useEffect(() => {
    volumeRef.current = globalAudioVolume;
    mutedRef.current = globalAudioMuted;

    if (videoRef.current) {
      videoRef.current.volume = globalAudioVolume;
      videoRef.current.muted = globalAudioMuted;
    }
  }, [globalAudioMuted, globalAudioVolume]);

  useEffect(() => {
    const video = videoRef.current;
    if (!video || !videoUrl) return;

    const handlePlay = () => setIsPlaying(true);
    const handlePause = () => setIsPlaying(false);

    const cleanupStream = Hls.isSupported()
      ? setupHlsStream(video, videoUrl, handlePlay, handlePause)
      : setupNativeStream(video, videoUrl, handlePlay, handlePause);

    return () => {
      video.pause();
      cleanupStream();
      video.querySelectorAll("source").forEach((source) => {
        source.removeAttribute("src");
      });
      video.removeAttribute("src");
      video.load();
    };
  }, [videoUrl, setupHlsStream, setupNativeStream]);

  const handlePlayPause = useCallback(() => {
    if (videoRef.current) {
      if (isPlaying) {
        videoRef.current.pause();
      } else {
        videoRef.current.play();
      }
      setIsPlaying(!isPlaying);
    }
  }, [isPlaying]);

  const handleTimeUpdate = useCallback(() => {
    if (videoRef.current) {
      setCurrentTime(videoRef.current.currentTime);
      sampleFrameColor();
    }
  }, [sampleFrameColor]);

  const handleLoadedMetadata = useCallback(() => {
    if (videoRef.current) {
      setDuration(videoRef.current.duration);
      sampleFrameColor();
    }
  }, [sampleFrameColor]);

  const handleProgressChange = useCallback(
    (e: React.ChangeEvent<HTMLInputElement>) => {
      const time = parseFloat(e.target.value);
      setCurrentTime(time);
      if (videoRef.current) {
        videoRef.current.currentTime = time;
      }
    },
    [],
  );

  const handleVolumeChange = useCallback(
    (e: React.ChangeEvent<HTMLInputElement>) => {
      const vol = parseFloat(e.target.value);
      setGlobalAudioVolume(vol);

      if (vol > 0 && globalAudioMuted) {
        setGlobalAudioMuted(false);
      }

      if (videoRef.current) {
        videoRef.current.volume = vol;
      }
    },
    [globalAudioMuted, setGlobalAudioMuted, setGlobalAudioVolume],
  );

  const handleMuteChange = () => {
    const nextMuted = !globalAudioMuted;
    setGlobalAudioMuted(nextMuted);
  };

  const formatTime = (time: number) => {
    if (!time || isNaN(time)) return "0:00";
    const minutes = Math.floor(time / 60);
    const seconds = Math.floor(time % 60);
    return `${minutes}:${seconds.toString().padStart(2, "0")}`;
  };

  return (
    <div
      className="video-container"
      ref={videoContainerRef}
      style={{
        ["--video-accent" as never]: accentColor,
        ["--video-accent-soft" as never]: accentRgba(0.62),
        ["--video-accent-strong" as never]: accentRgba(0.95),
        ["--video-halo-background" as never]: haloBackdropUrl
          ? `url("${haloBackdropUrl}")`
          : "none",
      }}
    >
      <video
        ref={videoRef}
        autoPlay
        muted={globalAudioMuted}
        loop
        playsInline
        poster={videoPoster || gameBackground}
        className="game-trailer"
        onTimeUpdate={handleTimeUpdate}
        onLoadedMetadata={handleLoadedMetadata}
        onPlaying={sampleFrameColor}
      >
        {videoUrl ? (
          <source src={videoUrl} type="application/x-mpegURL" />
        ) : null}
        Tu navegador no soporta este reproductor de video.
      </video>

      <div className="video-controls">
        <div className="progress-container">
          <input
            type="range"
            min="0"
            step="0.001"
            max={duration || 0}
            value={currentTime}
            onChange={handleProgressChange}
            className="progress-slider"
            style={{
              background: getProgressFill(
                duration > 0 ? (currentTime / duration) * 100 : 0,
              ),
            }}
          />
        </div>

        <div className="controls-bottom">
          <div className="left-controls">
            <button
              className="control-button"
              onClick={handlePlayPause}
              title={isPlaying ? "Pausar" : "Reproducir"}
            >
              <span className="material-symbols-outlined">
                {isPlaying ? "pause" : "play_arrow"}
              </span>
            </button>

            <div className="volume-control">
              <span
                onClick={handleMuteChange}
                className="material-symbols-outlined volume-icon"
              >
                {globalAudioMuted ? "volume_off" : "volume_up"}
              </span>
              <input
                type="range"
                min="0"
                max="1"
                step="0.001"
                value={globalAudioVolume}
                onChange={handleVolumeChange}
                className="volume-slider"
                style={{
                  background: getProgressFill(globalAudioVolume * 100),
                }}
              />
            </div>

            <span className="time-display">
              {formatTime(currentTime)} / {formatTime(duration)}
            </span>
          </div>
        </div>
      </div>
    </div>
  );
}
