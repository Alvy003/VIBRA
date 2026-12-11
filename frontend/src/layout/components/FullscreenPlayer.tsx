import { useEffect, useRef, useState, useCallback } from "react";
import { AnimatePresence } from "framer-motion";
import { MoreHorizontal, Maximize2, Minimize2 } from "lucide-react";
import { usePlayerStore } from "@/stores/usePlayerStore";
import { useWebConnectStore } from "@/stores/useWebConnectStore";
import { useUIStore } from "@/stores/useUIStore";
import { useLyricsStore } from "@/stores/useLyricsStore";
import { useDominantColor } from "@/hooks/useDominantColor";
import { cn } from "@/lib/utils";
import LyricsContainer from "@/components/LyricsContainer";
import PlaybackControlsSongOptions from "./PlaybackControlsSongOptions";

const FullscreenPlayer = () => {
  const { currentSong } = usePlayerStore();
  const { devices, selectedDeviceId } = useWebConnectStore();
  const remoteDevice = devices.find((d) => d.deviceId === selectedDeviceId) || null;
  const {
    isFullscreen,
    setIsFullscreen,
    isFullscreenLyrics,
    setIsFullscreenLyrics,
    isFullscreenControlsVisible,
    setIsFullscreenControlsVisible,
    isRightSidebarCollapsed,
    setRightSidebarCollapsed,
  } = useUIStore();
  const { setLyricsVisible } = useLyricsStore();

  useEffect(() => {
    setLyricsVisible(isFullscreenLyrics);
    return () => setLyricsVisible(false);
  }, [isFullscreenLyrics, setLyricsVisible]);

  const [showSongOptions, setShowSongOptions] = useState(false);
  const [optionsPosition, setOptionsPosition] = useState<{ x: number; y: number } | null>(null);
  const [isBrowserFullscreen, setIsBrowserFullscreen] = useState(!!document.fullscreenElement);
  const controlsTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const controlsVisibleRef = useRef(isFullscreenControlsVisible);
  controlsVisibleRef.current = isFullscreenControlsVisible;

  const displayTrack = remoteDevice?.track
    ? {
        title: remoteDevice.track.title,
        artist: remoteDevice.track.artist,
        imageUrl: remoteDevice.track.imageUrl,
      }
    : currentSong;

  const dominantColor = useDominantColor(displayTrack?.imageUrl || undefined);

  const resetControlsTimer = useCallback(() => {
    if (!controlsVisibleRef.current) {
      controlsVisibleRef.current = true;
      setIsFullscreenControlsVisible(true);
    }
    if (controlsTimeoutRef.current) {
      clearTimeout(controlsTimeoutRef.current);
    }
    if (!isRightSidebarCollapsed) {
      return;
    }
    controlsTimeoutRef.current = setTimeout(() => {
      controlsVisibleRef.current = false;
      setIsFullscreenControlsVisible(false);
    }, 2800);
  }, [isRightSidebarCollapsed, setIsFullscreenControlsVisible]);

  useEffect(() => {
    if (!isFullscreen) return;
    if (!isRightSidebarCollapsed) {
      if (controlsTimeoutRef.current) {
        clearTimeout(controlsTimeoutRef.current);
      }
      setIsFullscreenControlsVisible(true);
    } else {
      resetControlsTimer();
    }
  }, [isFullscreen, isRightSidebarCollapsed, resetControlsTimer, setIsFullscreenControlsVisible]);

  useEffect(() => {
    return () => {
      if (controlsTimeoutRef.current) {
        clearTimeout(controlsTimeoutRef.current);
      }
    };
  }, []);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        if (showSongOptions) {
          setShowSongOptions(false);
        } else if (!isRightSidebarCollapsed) {
          setRightSidebarCollapsed(true);
        } else {
          setIsFullscreen(false);
          setIsFullscreenLyrics(false);
        }
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [
    showSongOptions,
    isRightSidebarCollapsed,
    setRightSidebarCollapsed,
    setIsFullscreen,
    setIsFullscreenLyrics,
  ]);

  useEffect(() => {
    const handleFsChange = () => setIsBrowserFullscreen(!!document.fullscreenElement);
    document.addEventListener("fullscreenchange", handleFsChange);
    return () => document.removeEventListener("fullscreenchange", handleFsChange);
  }, []);

  const toggleBrowserFullscreen = useCallback(() => {
    if (!document.fullscreenElement) {
      document.documentElement.requestFullscreen().catch(() => {});
    } else {
      document.exitFullscreen().catch(() => {});
    }
  }, []);

  const handleOptionsClick = useCallback((e: React.MouseEvent) => {
    e.stopPropagation();
    setOptionsPosition({ x: e.clientX, y: e.clientY });
    setShowSongOptions((prev) => !prev);
  }, []);

  if (!displayTrack) return null;

  return (
    <div
      onMouseMove={resetControlsTimer}
      onMouseDown={resetControlsTimer}
      className="relative w-full h-full overflow-hidden rounded-lg select-none"
    >
      {/* Background — Spotify-style rich dominant color */}
      <div
        className="absolute inset-0 transition-colors duration-700 ease-out"
        style={{ backgroundColor: dominantColor }}
      >
        <div className="absolute inset-0 bg-gradient-to-b from-black/25 via-black/35 to-black/75" />
        <div className="absolute inset-0 bg-[radial-gradient(circle_at_center,transparent_20%,rgba(0,0,0,0.55)_100%)]" />
      </div>

      {/* Main Content */}
      <div className="relative h-full flex flex-col z-[2]">
        {/* Top Bar — three-dots menu + browser fullscreen toggle on the right */}
        <header className="flex items-center justify-end gap-1 px-5 sm:px-7 py-4 shrink-0">
          <button
            onClick={handleOptionsClick}
            className="p-2 text-white/70 hover:text-white transition-colors"
            aria-label="More options"
          >
            <MoreHorizontal className="w-5 h-5" />
          </button>
          <button
            onClick={toggleBrowserFullscreen}
            className="p-2 text-white/70 hover:text-white transition-colors"
            aria-label={isBrowserFullscreen ? "Exit browser fullscreen" : "Enter browser fullscreen"}
            title={isBrowserFullscreen ? "Exit browser fullscreen" : "Enter browser fullscreen"}
          >
            {isBrowserFullscreen ? (
              <Minimize2 className="w-4 h-4" />
            ) : (
              <Maximize2 className="w-4 h-4" />
            )}
          </button>
        </header>

        {/* Center Area: Lyrics or Album Art */}
        <div className="flex-1 min-h-0 flex items-center justify-center px-6 sm:px-12 pb-8 overflow-hidden">
          {isFullscreenLyrics ? (
            <div className="w-full max-w-6xl h-full flex flex-col min-h-0 overflow-hidden [&_.overflow-y-auto]:[scrollbar-width:none] [&_.overflow-y-auto]:[-ms-overflow-style:none] [&_.overflow-y-auto::-webkit-scrollbar]:hidden">
              <LyricsContainer variant="desktop" />
            </div>
          ) : (
            <div
              className={cn(
                "relative shrink-0 transition-[width,height] duration-300 ease-out",
                !isRightSidebarCollapsed
                  ? "w-56 h-56 sm:w-72 sm:h-72 lg:w-80 lg:h-80"
                  : "w-64 h-64 sm:w-80 sm:h-80 lg:w-[340px] lg:h-[340px]"
              )}
            >
              <div className="w-full h-full rounded-xl overflow-hidden shadow-[0_20px_60px_rgba(0,0,0,0.65)]">
                <img
                  src={displayTrack.imageUrl || undefined}
                  alt={displayTrack.title || ""}
                  className="w-full h-full object-cover"
                />
              </div>
            </div>
          )}
        </div>

        {/* Idle Bottom-Left Song Info (shown when bottom controls slide down, hidden in lyrics mode) */}
        {!isFullscreenLyrics && (
          <div
            className={cn(
              "absolute bottom-6 left-6 sm:left-8 z-[3] max-w-md pointer-events-none transition-all duration-500 ease-out",
              isFullscreenControlsVisible
                ? "opacity-0 translate-y-2"
                : "opacity-100 translate-y-0"
            )}
          >
            <h2 className="text-xl sm:text-2xl font-bold text-white truncate drop-shadow-md">
              {displayTrack.title}
            </h2>
            <p className="text-sm sm:text-base text-white/75 truncate drop-shadow-sm">
              {displayTrack.artist}
            </p>
          </div>
        )}
      </div>

      {/* Options Menu */}
      <AnimatePresence>
        {showSongOptions && currentSong && optionsPosition && (
          <div
            className="fixed inset-0 z-[9999]"
            onClick={() => setShowSongOptions(false)}
          >
            <div
              className="bg-gradient-to-b from-zinc-900/95 to-zinc-950/95 border border-white/10 rounded-xl shadow-2xl backdrop-blur-xl p-1 w-48"
              style={{
                position: "fixed",
                top: Math.min(optionsPosition.y + 8, window.innerHeight - 300),
                left: Math.min(optionsPosition.x - 160, window.innerWidth - 200),
              }}
              onClick={(e) => e.stopPropagation()}
            >
              <PlaybackControlsSongOptions
                song={
                  remoteDevice && remoteDevice.track
                    ? ({
                        _id: remoteDevice.track.id,
                        title: remoteDevice.track.title,
                        artist: remoteDevice.track.artist,
                        imageUrl: remoteDevice.track.imageUrl || "",
                      } as any)
                    : currentSong
                }
                onClose={() => setShowSongOptions(false)}
                variant="desktop"
              />
            </div>
          </div>
        )}
      </AnimatePresence>
    </div>
  );
};

export default FullscreenPlayer;
