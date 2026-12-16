// src/layout/components/PlaybackControls.tsx
import { usePlayerStore } from "@/stores/usePlayerStore";
import { useWebConnectStore } from "@/stores/useWebConnectStore";
import { useUIStore } from "@/stores/useUIStore";
import { cn } from "@/lib/utils";
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip";
import {
  Volume1,
  Volume2,
  VolumeX,
  Maximize,
  Minimize,
} from "lucide-react";
import {
  SharpPlay,
  SharpPause,
  SharpSkipNext,
  SharpSkipBack,
  SharpShuffle,
  SharpRepeat,
  QueueIcon,
  SharpDevice,
} from "@/components/SharpIcons";
import { useEffect, useRef, useState, useCallback } from "react";
import LikeButton from "@/pages/home/components/LikeButton";
import PlaybackControlsSongOptions from "./PlaybackControlsSongOptions";
import { useLyricsStore } from "@/stores/useLyricsStore";
import { useNavigate, useLocation } from "react-router-dom";
import { MicVocal } from "lucide-react";

const formatTime = (seconds: number) => {
  if (!seconds || isNaN(seconds)) return "0:00";
  const minutes = Math.floor(seconds / 60);
  const remainingSeconds = Math.floor(seconds % 60);
  return `${minutes}:${remainingSeconds.toString().padStart(2, "0")}`;
};

// ==================== CUSTOM PROGRESS SLIDER ====================
interface ProgressSliderProps {
  value: number;
  max: number;
  onChange: (value: number) => void;
  disabled?: boolean;
  className?: string;
  showThumbAlways?: boolean;
  trackColor?: string;
  progressColor?: string;
}

const ProgressSlider = ({
  value,
  max,
  onChange,
  disabled = false,
  className = "",
  showThumbAlways = false,
  trackColor = "bg-zinc-600",
  progressColor = "bg-white",
}: ProgressSliderProps) => {
  const percent = max > 0 ? Math.max(0, Math.min(100, (value / max) * 100)) : 0;

  return (
    <div className={cn("relative group h-1 w-full", className)}>
      {/* Track */}
      <div className={cn("absolute inset-0 rounded-full", trackColor)} />
      
      {/* Progress */}
      <div
        className={cn("absolute inset-y-0 left-0 rounded-full transition-all", progressColor)}
        style={{ width: `${percent}%` }}
      />
      
      {/* Thumb - Shows on hover or always */}
      <div
        className={cn(
          "absolute top-1/2 -translate-y-1/2 w-3 h-3 rounded-full shadow-lg pointer-events-none transition-opacity",
          progressColor,
          showThumbAlways ? "opacity-100" : "opacity-0 group-hover:opacity-100"
        )}
        style={{ left: `calc(${percent}% - 6px)` }}
      />
      
      {/* Invisible input for interaction */}
      <input
        type="range"
        min={0}
        max={max || 100}
        value={value}
        onChange={(e) => onChange(Number(e.target.value))}
        disabled={disabled}
        className="absolute inset-0 w-full opacity-0 cursor-pointer disabled:cursor-not-allowed"
      />
    </div>
  );
};

// ==================== CUSTOM VOLUME SLIDER ====================
interface VolumeSliderProps {
  value: number;
  onChange: (value: number) => void;
  className?: string;
}

const VolumeSlider = ({ value, onChange, className = "" }: VolumeSliderProps) => {
  return (
    <div className={cn("relative group h-1", className)}>
      {/* Track */}
      <div className="absolute inset-0 rounded-full bg-zinc-600" />
      
      {/* Progress */}
      <div
        className="absolute inset-y-0 left-0 rounded-full bg-white/95 transition-all"
        style={{ width: `${value}%` }}
      />
      
      {/* Thumb */}
      <div
        className="absolute top-1/2 -translate-y-1/2 w-3 h-3 bg-white/95 rounded-full shadow-lg pointer-events-none opacity-0 group-hover:opacity-100 transition-opacity"
        style={{ left: `calc(${value}% - 6px)` }}
      />
      
      {/* Invisible input */}
      <input
        type="range"
        min={0}
        max={100}
        value={value}
        onChange={(e) => onChange(Number(e.target.value))}
        className="absolute inset-0 w-full opacity-0 cursor-pointer"
      />
    </div>
  );
};

// ==================== SONG OPTIONS MENU ====================
export const PlaybackControls = () => {
  const {
    currentSong,
    isPlaying,
    togglePlay,
    playNext,
    playPrevious,
    currentTime,
    duration,
    volume,
    setVolume,
    setCurrentTime,
    toggleShuffle,
    toggleRepeat,
    isShuffle,
    isRepeat,
  } = usePlayerStore();

  const { 
    sidePanelView,
    isRightSidebarCollapsed,
    setRightSidebarCollapsed,
    setSidePanelView,
    isFullscreen,
    setIsFullscreen,
    isFullscreenLyrics,
    setIsFullscreenLyrics,
    setIsFullscreenControlsVisible,
  } = useUIStore();

  const {
    devices: connectDevices,
    selectedDeviceId: remoteDeviceId,
    sendCommand: sendRemoteCommand,
  } = useWebConnectStore();
  const remoteDevice = remoteDeviceId
    ? connectDevices.find((d) => d.deviceId === remoteDeviceId) || null
    : null;
  const effectiveIsPlaying = remoteDevice ? remoteDevice.isPlaying : isPlaying;
  const displayTrack = remoteDevice?.track || currentSong;
  const hasPlayableTrack = Boolean(remoteDevice ? remoteDevice.track : currentSong);
  const [remotePosition, setRemotePosition] = useState(0);

  useEffect(() => {
    if (!remoteDevice) {
      setRemotePosition(0);
      return;
    }
    const compute = () => {
      const base = remoteDevice.position || 0;
      const dur = remoteDevice.duration || 0;
      if (!remoteDevice.isPlaying) return dur > 0 ? Math.min(dur, base) : base;
      const elapsed = Math.max(0, (Date.now() - (remoteDevice.updatedAt || Date.now())) / 1000);
      const next = base + elapsed;
      return dur > 0 ? Math.min(dur, next) : next;
    };
    setRemotePosition(compute());
    if (!remoteDevice.isPlaying) return;
    const id = setInterval(() => setRemotePosition(compute()), 500);
    return () => clearInterval(id);
  }, [
    remoteDevice?.deviceId,
    remoteDevice?.track?.id,
    remoteDevice?.position,
    remoteDevice?.duration,
    remoteDevice?.isPlaying,
    remoteDevice?.updatedAt,
  ]);

  const displayTime = remoteDevice ? remotePosition : currentTime;
  const displayDuration = remoteDevice ? remoteDevice.duration || 0 : duration;

  useEffect(() => {
    if (!remoteDevice || typeof navigator === "undefined" || !("mediaSession" in navigator)) {
      return;
    }
    const track = remoteDevice.track;
    if (track && typeof MediaMetadata !== "undefined") {
      navigator.mediaSession.metadata = new MediaMetadata({
        title: track.title,
        artist: track.artist,
        album: remoteDevice.name,
        artwork: track.imageUrl
          ? [{ src: track.imageUrl, sizes: "512x512", type: "image/jpeg" }]
          : [],
      });
    }
    navigator.mediaSession.playbackState = remoteDevice.isPlaying ? "playing" : "paused";
    navigator.mediaSession.setActionHandler("play", () => sendRemoteCommand("play"));
    navigator.mediaSession.setActionHandler("pause", () => sendRemoteCommand("pause"));
    navigator.mediaSession.setActionHandler("nexttrack", () => sendRemoteCommand("next"));
    navigator.mediaSession.setActionHandler("previoustrack", () => sendRemoteCommand("previous"));
  }, [remoteDevice, sendRemoteCommand]);

  const handlePlayPause = () => {
    if (remoteDevice) {
      sendRemoteCommand(remoteDevice.isPlaying ? "pause" : "play");
      return;
    }
    togglePlay();
  };

  const handlePrev = () => {
    if (remoteDevice) {
      sendRemoteCommand("previous");
      return;
    }
    playPrevious();
  };

  const handleNext = () => {
    if (remoteDevice) {
      sendRemoteCommand("next");
      return;
    }
    playNext();
  };

  const [isMuted, setIsMuted] = useState(false);
  const [, setIsBrowserFullscreen] = useState(false);
  const [showSongOptions, setShowSongOptions] = useState(false);
  const [songOptionsOpen, setSongOptionsOpen] = useState(false);
  const [contextMenuPos, setContextMenuPos] = useState<{ x: number; y: number } | null>(null);

  const previousVolumeRef = useRef(volume);

  // Toggle mute/unmute
  const toggleMute = useCallback(() => {
    if (isMuted) {
      setVolume(previousVolumeRef.current || 50);
      setIsMuted(false);
    } else {
      previousVolumeRef.current = volume;
      setVolume(0);
      setIsMuted(true);
    }
  }, [isMuted, volume, setVolume]);

  // Browser fullscreen (F11 style)
  const toggleBrowserFullscreen = useCallback(() => {
    if (!document.fullscreenElement) {
      document.documentElement.requestFullscreen().catch(() => {});
      setIsBrowserFullscreen(true);
    } else {
      document.exitFullscreen().catch(() => {});
      setIsBrowserFullscreen(false);
    }
  }, []);

  const navigate = useNavigate();
const location = useLocation();

const ActiveDot = () => (
  <span className="absolute -bottom-0.5 left-1/2 -translate-x-1/2 w-1 h-1 bg-primary rounded-full" />
);

const {
  fetchForSong: fetchLyricsForSong,
  hasLyrics,
} = useLyricsStore();

const isOnLyricsPage = location.pathname === "/lyrics";

useEffect(() => {
  if (!currentSong) return;
  if (duration && duration > 0) {
    fetchLyricsForSong(
      currentSong._id,
      currentSong.title,
      currentSong.artist,
      duration
    );
  } else {
    const timer = setTimeout(() => {
      fetchLyricsForSong(
        currentSong._id,
        currentSong.title,
        currentSong.artist
      );
    }, 1500);
    return () => clearTimeout(timer);
  }
}, [currentSong?._id, duration]);

  // Listen for fullscreen changes
  useEffect(() => {
    const handleFullscreenChange = () => {
      const isDocFs = !!document.fullscreenElement;
      setIsBrowserFullscreen(isDocFs);
      if (!isDocFs && isFullscreen) {
        setIsFullscreen(false);
        setIsFullscreenLyrics(false);
        setIsFullscreenControlsVisible(true);
      }
    };
    document.addEventListener('fullscreenchange', handleFullscreenChange);
    return () => document.removeEventListener('fullscreenchange', handleFullscreenChange);
  }, [isFullscreen, setIsFullscreen, setIsFullscreenLyrics, setIsFullscreenControlsVisible]);

  // Update muted state when volume changes externally
  useEffect(() => {
    if (volume === 0 && !isMuted) {
      setIsMuted(true);
    } else if (volume > 0 && isMuted) {
      setIsMuted(false);
      previousVolumeRef.current = volume;
    }
  }, [volume, isMuted]);

  // Close song options when song changes
  useEffect(() => {
    setSongOptionsOpen(false);
    setContextMenuPos(null);
    setShowSongOptions(false);
  }, [currentSong?._id]);

  // Fullscreen handlers
  const openFullscreen = useCallback(() => {
    setIsFullscreen(true);
    setIsFullscreenLyrics(isOnLyricsPage);
    setIsFullscreenControlsVisible(true);
  }, [isOnLyricsPage, setIsFullscreen, setIsFullscreenLyrics, setIsFullscreenControlsVisible]);

  const closeFullscreen = useCallback(() => {
    setIsFullscreen(false);
    setIsFullscreenLyrics(false);
    setShowSongOptions(false);
    setIsFullscreenControlsVisible(true);
  }, [setIsFullscreen, setIsFullscreenLyrics, setIsFullscreenControlsVisible]);

  // ESC key to exit fullscreen
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        if (showSongOptions) {
          setShowSongOptions(false);
        } else if (isFullscreen) {
          closeFullscreen();
        }
      }
      if (e.key === "F11" && isFullscreen) {
        e.preventDefault();
        toggleBrowserFullscreen();
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [isFullscreen, showSongOptions, closeFullscreen, toggleBrowserFullscreen]);

  // Lock body scroll when fullscreen
  useEffect(() => {
    if (isFullscreen) {
      document.body.style.overflow = 'hidden';
    } else {
      document.body.style.overflow = '';
    }
    return () => {
      document.body.style.overflow = '';
    };
  }, [isFullscreen]);

  // Prefetch next song's dominant color
  const { queue: fsQueue, currentIndex: fsCurrentIndex } = usePlayerStore();
  useEffect(() => {
    if (!currentSong || fsCurrentIndex < 0 || fsQueue.length === 0) return;
    const timer = setTimeout(() => {
      const nextIndex = fsCurrentIndex + 1;
      if (nextIndex < fsQueue.length) {
      }
    }, 2000);
    return () => clearTimeout(timer);
  }, [currentSong?._id, fsCurrentIndex, fsQueue]);

  // Seek handler
  const handleSeek = useCallback((newTime: number) => {
    if (remoteDevice) {
      sendRemoteCommand("seek", {
        position: newTime,
        expectedTrackId: remoteDevice.track?.id,
      });
      return;
    }
    setCurrentTime(newTime);
    const audio = document.querySelector("audio") as HTMLAudioElement | null;
    if (audio) audio.currentTime = newTime;
  }, [remoteDevice, sendRemoteCommand, setCurrentTime]);

  // Volume handler
  const handleVolumeChange = useCallback((newVolume: number) => {
    setVolume(newVolume);
    if (newVolume > 0) setIsMuted(false);
  }, [setVolume]);

  // Context menu handler
  const handleContextMenu = useCallback((e: React.MouseEvent) => {
    if (!currentSong) return;
    e.preventDefault();
    setContextMenuPos({ x: e.clientX, y: e.clientY });
    setSongOptionsOpen(true);
  }, [currentSong]);

  return (
    <>
    <TooltipProvider delayDuration={200}>
    <footer
      onMouseMove={() => isFullscreen && setIsFullscreenControlsVisible(true)}
      className="hidden sm:flex h-20 bg-black items-center px-4 mx-auto w-full"
    >
      {/* Left: Song Info + Like */}
      <div
        className="flex items-center gap-4 min-w-[180px] w-[30%]"
        onContextMenu={handleContextMenu}
      >
        {displayTrack ? (
          <>
            <img
              src={displayTrack.imageUrl || undefined}
              alt={displayTrack.title}
              className="w-14 h-14 object-cover rounded-md cursor-pointer hover:opacity-80 transition-opacity"
              onClick={openFullscreen}
            />
            <div className="flex-1 min-w-0">
              <div className="flex items-center gap-2">
                <span 
                  className="font-medium truncate hover:underline cursor-pointer"
                  onClick={openFullscreen}
                >
                  {displayTrack.title}
                </span>
                <LikeButton
                  song={
                    remoteDevice && remoteDevice.track
                      ? ({
                          _id: remoteDevice.track.id,
                          title: remoteDevice.track.title,
                          artist: remoteDevice.track.artist,
                          imageUrl: remoteDevice.track.imageUrl || "",
                        } as any)
                      : currentSong!
                  }
                />
              </div>
              <span className="text-sm text-vibra-secondary truncate hover:underline cursor-pointer block">
                {displayTrack.artist}
              </span>
            </div>
          </>
        ) : (
          <div className="flex items-center gap-4 opacity-50">
            <div className="w-14 h-14 bg-zinc-800 rounded-md" />
            <div>
              <div className="font-medium text-vibra-muted">No song playing</div>
              <div className="text-sm text-zinc-600">Select a song to play</div>
            </div>
          </div>
        )}
      </div>

      {/* Center: Player Controls */}
      <div className="flex flex-col items-center gap-2 flex-1 max-w-[45%]">
        {/* Control Buttons */}
        <div className="flex items-center gap-4 lg:gap-5">
          <Tooltip>
            <TooltipTrigger asChild>
              <button
                className={cn(
                  "p-1.5 rounded-full transition-colors relative focus:outline-none focus-visible:outline-none",
                  remoteDevice
                    ? "text-zinc-600 opacity-40 cursor-not-allowed"
                    : isShuffle
                    ? "text-primary hover:text-primary"
                    : "text-vibra-secondary hover:text-white",
                  !currentSong && !remoteDevice && "opacity-40 cursor-not-allowed"
                )}
                onClick={toggleShuffle}
                disabled={!currentSong || Boolean(remoteDevice)}
              >
                <SharpShuffle size={16} />
                {!remoteDevice && isShuffle && (
                  <span className="absolute -bottom-0.5 left-1/2 -translate-x-1/2 w-1 h-1 bg-primary rounded-full" />
                )}
              </button>
            </TooltipTrigger>
            <TooltipContent>{isShuffle ? "Disable shuffle" : "Enable shuffle"}</TooltipContent>
          </Tooltip>

          <Tooltip>
            <TooltipTrigger asChild>
              <button
                onClick={handlePrev}
                disabled={!hasPlayableTrack}
                className={cn(
                  "p-1.5 text-vibra-secondary hover:text-white transition-colors focus:outline-none focus-visible:outline-none",
                  !hasPlayableTrack && "opacity-40 cursor-not-allowed"
                )}
              >
                <SharpSkipBack size={16} />
              </button>
            </TooltipTrigger>
            <TooltipContent>Previous</TooltipContent>
          </Tooltip>

          <Tooltip>
            <TooltipTrigger asChild>
              <button
                className={cn(
                  "h-9 w-9 rounded-full flex items-center justify-center transition-all focus:outline-none focus-visible:outline-none",
                  hasPlayableTrack
                    ? "bg-white hover:bg-white/90 text-black"
                    : "bg-zinc-700 text-vibra-muted cursor-not-allowed"
                )}
                onClick={handlePlayPause}
                disabled={!hasPlayableTrack}
              >
                {effectiveIsPlaying ? (
                  <SharpPause size={18} />
                ) : (
                  <SharpPlay size={18} className="ml-0.5" />
                )}
              </button>
            </TooltipTrigger>
            <TooltipContent>{effectiveIsPlaying ? "Pause" : "Play"}</TooltipContent>
          </Tooltip>

          <Tooltip>
            <TooltipTrigger asChild>
              <button
                onClick={handleNext}
                disabled={!hasPlayableTrack}
                className={cn(
                  "p-1.5 text-vibra-secondary hover:text-white transition-colors focus:outline-none focus-visible:outline-none",
                  !hasPlayableTrack && "opacity-40 cursor-not-allowed"
                )}
              >
                <SharpSkipNext size={16} />
              </button>
            </TooltipTrigger>
            <TooltipContent>Next</TooltipContent>
          </Tooltip>

          <Tooltip>
            <TooltipTrigger asChild>
              <button
                className={cn(
                  "p-1.5 rounded-full transition-colors relative focus:outline-none focus-visible:outline-none",
                  remoteDevice
                    ? "text-zinc-600 opacity-40 cursor-not-allowed"
                  : isRepeat
                      ? "text-primary hover:text-primary"
                      : "text-vibra-secondary hover:text-white",
                    !currentSong && !remoteDevice && "opacity-40 cursor-not-allowed"
                )}
                onClick={toggleRepeat}
                disabled={!currentSong || Boolean(remoteDevice)}
              >
                <SharpRepeat size={16} />
                {!remoteDevice && isRepeat && (
                  <span className="absolute -bottom-0.5 left-1/2 -translate-x-1/2 w-1 h-1 bg-primary rounded-full" />
                )}
              </button>
            </TooltipTrigger>
            <TooltipContent>{isRepeat ? "Disable repeat" : "Enable repeat"}</TooltipContent>
          </Tooltip>
        </div>

        {/* Progress Bar - Custom Slider */}
        <div className="flex items-center gap-2 w-full">
          <span className="text-xs text-vibra-secondary w-10 text-right tabular-nums">
            {formatTime(displayTime)}
          </span>
          
          <ProgressSlider
            value={displayTime}
            max={displayDuration || 100}
            onChange={handleSeek}
            disabled={!hasPlayableTrack}
            className="flex-1"
            trackColor="bg-zinc-700"
            progressColor="bg-white/95"
          />
          
          <span className="text-xs text-vibra-secondary w-10 tabular-nums">
            {formatTime(displayDuration)}
          </span>
        </div>
      </div>

      {/* Right: Volume & Extra Controls */}
      <div className="flex items-center gap-1 min-w-[140px] sm:min-w-[160px] lg:min-w-[180px] w-[30%] justify-end">
        {/* Lyrics Toggle */}
        <Tooltip>
          <TooltipTrigger asChild>
            <button
              onClick={() => {
                if (isFullscreen) {
                  setIsFullscreenLyrics(!isFullscreenLyrics);
                  return;
                }
                if (isOnLyricsPage) {
                  navigate(-1);
                } else {
                  navigate("/lyrics");
                }
              }}
              disabled={!currentSong}
              className={cn(
                "p-2 rounded-lg transition-colors relative focus:outline-none focus-visible:outline-none",
                (isFullscreen ? isFullscreenLyrics : isOnLyricsPage)
                  ? "text-primary hover:text-primary"
                  : hasLyrics
                    ? "text-vibra-secondary hover:text-white"
                    : "opacity-30"
              )}
              aria-label="Lyrics"
            >
              <MicVocal className="h-4 w-4" />
              {(isFullscreen ? isFullscreenLyrics : isOnLyricsPage) && <ActiveDot />}
            </button>
          </TooltipTrigger>
          <TooltipContent>Lyrics</TooltipContent>
        </Tooltip>

        {/* Queue Toggle */}
        <Tooltip>
          <TooltipTrigger asChild>
            <button
              onClick={() => {
                if (isRightSidebarCollapsed || sidePanelView !== "queue") {
                  setRightSidebarCollapsed(false);
                  setSidePanelView("queue");
                } else {
                  setRightSidebarCollapsed(true);
                }
              }}
              disabled={Boolean(remoteDevice)}
              className={cn(
                "p-2 rounded-lg transition-colors relative focus:outline-none focus-visible:outline-none",
                remoteDevice
                  ? "text-zinc-600 opacity-40 cursor-not-allowed"
                  : sidePanelView === "queue" && !isRightSidebarCollapsed
                  ? "text-primary hover:text-primary"
                  : "text-vibra-secondary hover:text-white"
              )}
              aria-label="Queue"
            >
              <QueueIcon size={16} />
              {!remoteDevice && sidePanelView === "queue" && !isRightSidebarCollapsed && <ActiveDot />}
            </button>
          </TooltipTrigger>
          <TooltipContent>Queue</TooltipContent>
        </Tooltip>

        {/* Connect Device Picker */}
        <Tooltip>
          <TooltipTrigger asChild>
            <button
              onClick={() => {
                if (isRightSidebarCollapsed || sidePanelView !== "connect") {
                  setRightSidebarCollapsed(false);
                  setSidePanelView("connect");
                } else {
                  setRightSidebarCollapsed(true);
                }
              }}
              className={cn(
                "p-2 rounded-lg transition-colors relative focus:outline-none focus-visible:outline-none",
                (sidePanelView === "connect" && !isRightSidebarCollapsed) || remoteDevice
                  ? "text-primary hover:text-primary"
                  : "text-vibra-secondary hover:text-white"
              )}
              aria-label="Connect to a device"
            >
              <SharpDevice size={17} />
              {((sidePanelView === "connect" && !isRightSidebarCollapsed) || Boolean(remoteDevice)) && <ActiveDot />}
            </button>
          </TooltipTrigger>
          <TooltipContent>Connect to a device</TooltipContent>
        </Tooltip>

        {/* Volume Controls */}
        <div className="flex items-center gap-1">
          <Tooltip>
            <TooltipTrigger asChild>
              <button
                className="p-1 text-vibra-secondary hover:text-white transition-colors focus:outline-none focus-visible:outline-none"
                onClick={toggleMute}
                aria-label={isMuted || volume === 0 ? "Unmute" : "Mute"}
              >
                {isMuted || volume === 0 ? (
                  <VolumeX className="h-4 w-4" />
                ) : volume < 50 ? (
                  <Volume1 className="h-4 w-4" />
                ) : (
                  <Volume2 className="h-4 w-4" />
                )}
              </button>
            </TooltipTrigger>
            <TooltipContent>{isMuted || volume === 0 ? "Unmute" : "Mute"}</TooltipContent>
          </Tooltip>
          
          <VolumeSlider
            value={volume}
            onChange={handleVolumeChange}
            className="w-16 sm:w-20 lg:w-24"
          />
        </div>

        {/* Fullscreen */}
        <Tooltip>
          <TooltipTrigger asChild>
            <button
              className={cn(
                "p-2 text-vibra-secondary hover:text-white transition-colors focus:outline-none focus-visible:outline-none",
                !currentSong && "opacity-40 cursor-not-allowed"
              )}
              onClick={isFullscreen ? closeFullscreen : openFullscreen}
              disabled={!currentSong}
              aria-label={isFullscreen ? "Exit Fullscreen" : "Fullscreen"}
            >
              {isFullscreen ? (
                <Minimize className="h-4 w-4" />
              ) : (
                <Maximize className="h-4 w-4" />
              )}
            </button>
          </TooltipTrigger>
          <TooltipContent>{isFullscreen ? "Exit Fullscreen" : "Fullscreen"}</TooltipContent>
        </Tooltip>
      </div>
    </footer>
    </TooltipProvider>
      {/* Desktop Context Menu */}
      {songOptionsOpen && currentSong && contextMenuPos && (
        <div
          className="fixed inset-0 z-[9999]"
          onClick={() => {
            setSongOptionsOpen(false);
            setContextMenuPos(null);
          }}
          onContextMenu={(e) => {
            e.preventDefault();
            setSongOptionsOpen(false);
            setContextMenuPos(null);
          }}
        >
          <div
            className="bg-gradient-to-b from-vibra-bg/95 to-zinc-950/95 border border-white/10 rounded-xl shadow-2xl backdrop-blur-xl p-1 w-48"
            style={{
              position: "fixed",
              top: Math.min(contextMenuPos.y, window.innerHeight - 300),
              left: Math.min(contextMenuPos.x, window.innerWidth - 200),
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
              onClose={() => {
                setSongOptionsOpen(false);
                setContextMenuPos(null);
              }}
              variant="desktop"
            />
          </div>
        </div>
      )}
    </>
  );
};

export default PlaybackControls;