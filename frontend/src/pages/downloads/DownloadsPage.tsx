// src/pages/downloads/DownloadsPage.tsx
import { useEffect, useState, useRef, useCallback } from "react";
import { useDownloads } from "@/hooks/useDownloads";
import { Button } from "@/components/ui/button";
import {   
  Trash2,
  MoreVertical,
  MoreHorizontal,
  Heart,
  ListStart,
  ListEnd,
  Music,
  Clock,
} from "lucide-react";
import { SharpDownload, SharpPlay, SharpPause, SharpShuffle } from "@/components/SharpIcons";
import { usePlayerStore } from "@/stores/usePlayerStore";
import { useMusicStore } from "@/stores/useMusicStore";
import { useAuth } from "@clerk/clerk-react";
import { ScrollArea } from "@/components/ui/scroll-area";
import { cn } from "@/lib/utils";
import { MobileOverlaySpacer } from "@/components/MobileOverlaySpacer";
import { formatDuration } from "@/pages/album/AlbumPage";
import { motion, AnimatePresence } from "framer-motion";
import { createPortal } from "react-dom";
import toast from "react-hot-toast";
import { useIsTouchDevice } from "@/hooks/useIsTouchDevice";
import BottomSheet from "@/components/ui/BottomSheet";

const DOWNLOADS_COLORS = {
  primary: "rgb(71, 85, 105)",     // slate-600
  secondary: "rgb(30, 41, 59)",    // slate-800
};

// ============================================================================
// RESPONSIVE CONTENT WIDTH HOOK
// ============================================================================
const useContentWidth = () => {
  const [contentWidth, setContentWidth] = useState<'compact' | 'medium' | 'full'>('full');
  const containerRef = useRef<HTMLDivElement | null>(null);
  const observerRef = useRef<ResizeObserver | null>(null);

  useEffect(() => {
    const checkWidth = () => {
      if (containerRef.current) {
        const width = containerRef.current.getBoundingClientRect().width;
        if (width < 520) {
          setContentWidth('compact');
        } else if (width < 768) {
          setContentWidth('medium');
        } else {
          setContentWidth('full');
        }
      }
    };

    checkWidth();

    observerRef.current = new ResizeObserver((entries) => {
      requestAnimationFrame(() => {
        for (const entry of entries) {
          const width = entry.contentRect.width;
          if (width < 520) {
            setContentWidth('compact');
          } else if (width < 768) {
            setContentWidth('medium');
          } else {
            setContentWidth('full');
          }
        }
      });
    });

    if (containerRef.current) {
      observerRef.current.observe(containerRef.current);
    }

    window.addEventListener('resize', checkWidth);

    return () => {
      observerRef.current?.disconnect();
      window.removeEventListener('resize', checkWidth);
    };
  }, []);

  const setContainerRef = useCallback((node: HTMLDivElement | null) => {
    if (observerRef.current && containerRef.current) {
      observerRef.current.unobserve(containerRef.current);
    }
    
    containerRef.current = node;
    
    if (observerRef.current && node) {
      observerRef.current.observe(node);
    }
  }, []);

  return { contentWidth, setContainerRef };
};

// ============================================================================
// DOWNLOAD SONG OPTIONS CONTEXT MENU (Desktop)
// ============================================================================
const DownloadOptionsMenu = ({
  isOpen,
  onClose,
  position,
  onPlayNext,
  onAddToQueue,
  onToggleLike,
  onRemoveDownload,
  isLiked,
}: {
  isOpen: boolean;
  onClose: () => void;
  position: { x: number; y: number };
  onPlayNext: () => void;
  onAddToQueue: () => void;
  onToggleLike: () => void;
  onRemoveDownload: () => void;
  isLiked: boolean;
}) => {
  const menuRef = useRef<HTMLDivElement>(null);
  const [adjustedPosition, setAdjustedPosition] = useState(position);

  useEffect(() => {
    if (isOpen) {
      requestAnimationFrame(() => {
        if (menuRef.current) {
          const rect = menuRef.current.getBoundingClientRect();
          const menuWidth = rect.width || 192;
          const menuHeight = rect.height || 200;
          const padding = 10;

          let x = position.x;
          let y = position.y;

          if (x + menuWidth > window.innerWidth - padding) {
            x = window.innerWidth - menuWidth - padding;
          }
          if (x < padding) x = padding;
          if (y + menuHeight > window.innerHeight - padding) {
            y = position.y - menuHeight;
            if (y < padding) y = padding;
          }

          setAdjustedPosition({ x, y });
        }
      });
    }
  }, [isOpen, position]);

  useEffect(() => {
    if (!isOpen) return;
    const handleEscape = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", handleEscape);
    return () => window.removeEventListener("keydown", handleEscape);
  }, [isOpen, onClose]);

  return createPortal(
    <AnimatePresence>
      {isOpen && (
        <>
          <div
            className="fixed inset-0 z-[9998]"
            onClick={onClose}
          />
          <motion.div
            ref={menuRef}
            initial={{ opacity: 0, scale: 0.95 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0, scale: 0.95 }}
            transition={{ duration: 0.1 }}
            className="fixed z-[9999] w-48 bg-vibra-bg border border-white/10 rounded-xl shadow-2xl p-1 overflow-hidden"
            style={{
              left: adjustedPosition.x,
              top: adjustedPosition.y,
            }}
            onClick={(e) => e.stopPropagation()}
          >
            <button
              onClick={() => { onPlayNext(); onClose(); }}
              className="w-full text-left px-3 py-2 rounded-lg hover:bg-white/10 flex items-center gap-2.5 text-sm text-zinc-200 transition-colors"
            >
              <ListStart className="h-4 w-4 text-vibra-secondary" />
              <span>Play next</span>
            </button>

            <button
              onClick={() => { onAddToQueue(); onClose(); }}
              className="w-full text-left px-3 py-2 rounded-lg hover:bg-white/10 flex items-center gap-2.5 text-sm text-zinc-200 transition-colors"
            >
              <ListEnd className="h-4 w-4 text-vibra-secondary" />
              <span>Add to queue</span>
            </button>

            <button
              onClick={() => { onToggleLike(); onClose(); }}
              className="w-full text-left px-3 py-2 rounded-lg hover:bg-white/10 flex items-center gap-2.5 text-sm text-zinc-200 transition-colors"
            >
              <Heart className={cn("h-4 w-4", isLiked ? "fill-primary text-primary" : "text-vibra-secondary")} />
              <span>{isLiked ? "Unlike" : "Like"}</span>
            </button>

            <div className="border-t border-white/10 my-1" />

            <button
              onClick={() => { onRemoveDownload(); onClose(); }}
              className="w-full text-left px-3 py-2 rounded-lg hover:bg-white/10 flex items-center gap-2.5 text-sm text-red-400 transition-colors"
            >
              <Trash2 className="h-4 w-4 text-red-400" />
              <span>Remove Download</span>
            </button>
          </motion.div>
        </>
      )}
    </AnimatePresence>,
    document.body
  );
};



// ============================================================================
// MAIN DOWNLOADS PAGE
// ============================================================================
const DownloadsPage = () => {
  const [offlineSongs, setOfflineSongs] = useState<any[]>([]);
  const [optionsOpen, setOptionsOpen] = useState(false);
  const [selectedSong, setSelectedSong] = useState<any>(null);
  const [menuPosition, setMenuPosition] = useState({ x: 0, y: 0 });
  const [showStickyHeader, setShowStickyHeader] = useState(false);
  const scrollRef = useRef<HTMLDivElement>(null);
  
  const { listDownloads, removeDownload } = useDownloads();
  const { initializeQueue, currentSong, isPlaying, togglePlay, isShuffle, toggleShuffle } = usePlayerStore();
  const { likedSongs, likeSong, unlikeSong } = useMusicStore();
  const { isSignedIn } = useAuth();
  const { contentWidth, setContainerRef } = useContentWidth();

  const isCompact = contentWidth === 'compact';
  const isMedium = contentWidth === 'medium';
  const showFullDetails = contentWidth === 'full';

  // Detect if mobile/touch device
  const [isMobile, setIsMobile] = useState(false);
  useEffect(() => {
    const isTouch = 'ontouchstart' in window || navigator.maxTouchPoints > 0;
    const isSmallScreen = window.innerWidth < 768;
    setIsMobile(isTouch || isSmallScreen);
  }, []);

  useEffect(() => {
    const fetchDownloads = async () => {
      try {
        const downloads = await listDownloads();
        setOfflineSongs(downloads);
      } catch (error) {
        console.error("Failed to fetch downloads:", error);
        setOfflineSongs([]);
      }
    };
    fetchDownloads();
  }, [listDownloads]);

  const handlePlayPause = (song: any, idx: number) => {
    // Ensure we pass the offline songs which now contain the local blob URLs
    if (currentSong?._id === song._id) {
      togglePlay();
    } else {
      // Pass the whole list so the queue works offline
      initializeQueue(offlineSongs, idx, true);
    }
  };

  const handleDelete = async (songId: string) => {
    try {
      await removeDownload(songId);
      setOfflineSongs((prev) => prev.filter((s) => s._id !== songId));
      if (currentSong?._id === songId) {
        usePlayerStore.getState().reset();
      }
      toast.custom(
        <motion.div
          initial={{ y: 30, opacity: 0 }}
          animate={{ y: 0, opacity: 1 }}
          className="bg-vibra-bg/95 text-white px-4 py-2 rounded-full shadow-lg flex items-center gap-2 border border-white/10"
        >
          <Trash2 className="h-4 w-4 text-red-400" />
          <span className="text-sm">Removed from downloads</span>
        </motion.div>,
        { duration: 1500 }
      );
    } catch (error) {
      console.error("Failed to delete download:", error);
    }
  };

  const openOptionsMenu = (song: any, e: React.MouseEvent) => {
    e.stopPropagation();
    setSelectedSong(song);
    if (!isMobile) {
      const rect = (e.target as HTMLElement).getBoundingClientRect();
      setMenuPosition({
        x: rect.right - 192,
        y: rect.bottom + 8,
      });
    }
    setOptionsOpen(true);
  };

  // Queue actions
  const addPlayNext = useCallback((song: any) => {
    const state = usePlayerStore.getState() as any;
    const { displayQueue, currentIndex, reorderQueue } = state;
    if (Array.isArray(displayQueue) && typeof reorderQueue === "function") {
      const upcoming = displayQueue.slice(currentIndex + 1).filter((s: any) => s._id !== song._id);
      reorderQueue([song, ...upcoming]);
      toast.custom(
        <motion.div
          initial={{ y: 30, opacity: 0 }}
          animate={{ y: 0, opacity: 1 }}
          className="bg-vibra-bg/95 text-white px-4 py-2 rounded-full shadow-lg flex items-center gap-2 border border-white/10"
        >
          <ListStart className="h-4 w-4 text-primary" />
          <span className="text-sm">Playing next</span>
        </motion.div>,
        { duration: 1500 }
      );
    }
  }, []);

    const isTouch = useIsTouchDevice();

  const addToQueue = useCallback((song: any) => {
    const state = usePlayerStore.getState() as any;
    const { displayQueue, currentIndex, reorderQueue } = state;
    if (Array.isArray(displayQueue) && typeof reorderQueue === "function") {
      const upcoming = displayQueue.slice(Math.max(0, currentIndex + 1));
      const nextSongs = upcoming.slice(0, 1);
      const remaining = upcoming.slice(1);
      const upcomingNew = [...nextSongs, song, ...remaining].filter(
        (s: any, idx: number, arr: any[]) => arr.findIndex((x: any) => x._id === s._id) === idx
      );
      reorderQueue(upcomingNew);
      toast.custom(
        <motion.div
          initial={{ y: 30, opacity: 0 }}
          animate={{ y: 0, opacity: 1 }}
          className="bg-vibra-bg/95 text-white px-4 py-2 rounded-full shadow-lg flex items-center gap-2 border border-white/10"
        >
          <ListEnd className="h-4 w-4 text-primary" />
          <span className="text-sm">Added to queue</span>
        </motion.div>,
        { duration: 1500 }
      );
    }
  }, []);

  const toggleLike = async (song: any) => {
    if (!isSignedIn) {
      toast.custom(
        <div className="bg-red-800/95 text-white px-4 py-2 rounded-full shadow-lg border border-red-400/30">
          <span className="text-sm">Please sign in to Like Songs</span>
        </div>,
        { duration: 1500 }
      );
      return;
    }
    
    const liked = likedSongs.some((s: any) => s._id === song._id);
    try {
      if (liked) {
        await unlikeSong(song._id);
        toast.custom(
          <div className="bg-vibra-bg/95 text-white px-4 py-2 rounded-full shadow-lg border border-white/10">
            <span className="text-sm">Removed from Liked Songs</span>
          </div>,
          { duration: 1300 }
        );
      } else {
        await likeSong(song._id);
        toast.custom(
          <div className="bg-primary/90 text-white px-4 py-2 rounded-full shadow-lg border border-primary/20">
            <span className="text-sm">Added to Liked Songs</span>
          </div>,
          { duration: 1300 }
        );
      }
    } catch (err) {
      console.error("Like toggle failed:", err);
    }
  };

  const isLiked = (songId: string) => likedSongs.some((s: any) => s._id === songId);
  const hasDownloads = offlineSongs.length > 0;
  const isPlayingDownloads = isPlaying && offlineSongs.some((s) => s._id === currentSong?._id);

  const handlePlayAll = () => {
    if (!hasDownloads) return;
    const isPlayingCurrentList = offlineSongs.some((s) => s._id === currentSong?._id);
    if (isPlayingCurrentList) {
      togglePlay();
    } else {
      const startIndex = isShuffle ? Math.floor(Math.random() * offlineSongs.length) : 0;
      initializeQueue(offlineSongs, startIndex, true);
    }
  };

  useEffect(() => {
    const scrollContainer = scrollRef.current?.querySelector(
      "[data-radix-scroll-area-viewport]"
    );
    if (!scrollContainer) return;

    const handleScroll = () => {
      setShowStickyHeader(scrollContainer.scrollTop > 220);
    };

    scrollContainer.addEventListener("scroll", handleScroll, { passive: true });
    return () => scrollContainer.removeEventListener("scroll", handleScroll);
  }, []);

  return (
    <div ref={setContainerRef} className="h-full relative overflow-hidden">
      {/* Sticky Header */}
      <div
        className={cn(
          "fixed md:absolute top-0 left-0 right-0 z-30 transition-all duration-300",
          showStickyHeader
            ? "opacity-100 translate-y-0"
            : "opacity-0 -translate-y-full pointer-events-none"
        )}
        style={{
          backgroundColor: showStickyHeader ? DOWNLOADS_COLORS.secondary : "transparent",
        }}
      >
        <div className="backdrop-blur-md bg-black/40 border-b border-white/10">
          <div className={cn(
            "flex items-center gap-2 px-3 py-2.5 transition-all duration-300",
            !isCompact && "gap-3 px-4 py-3"
          )}>
            <Button
              onClick={handlePlayAll}
              size="icon"
              disabled={!hasDownloads}
              className={cn(
                "rounded-full bg-primary/90 hover:bg-primary flex items-center justify-center shadow-xl shrink-0",
                "transition-all duration-300 hover:scale-105 active:scale-95 disabled:opacity-50",
                isCompact ? "w-9 h-9" : "w-10 h-10"
              )}
            >
              {isPlayingDownloads ? (
                <SharpPause className={cn("text-black", isCompact ? "h-4 w-4" : "h-5 w-5")} fill="black" />
              ) : (
                <SharpPlay className={cn("text-black ml-0.5", isCompact ? "h-4 w-4" : "h-5 w-5")} fill="black" />
              )}
            </Button>

            <div className="flex items-center gap-2 flex-1 min-w-0">
              <span className={cn(
                "font-semibold text-white truncate",
                isCompact && "text-sm"
              )}>
                Downloads
              </span>
            </div>
          </div>
        </div>
      </div>

      <ScrollArea ref={scrollRef} className="h-[calc(100vh-8px)] lg:h-full">
        <div className="relative min-h-full">
          {/* Gradient Hero */}
          <div
            className="absolute inset-x-0 top-0 pointer-events-none"
            style={{
              height: "420px",
              background: `
                linear-gradient(
                  180deg,
                  ${DOWNLOADS_COLORS.primary} 0%,
                  ${DOWNLOADS_COLORS.secondary} 40%,
                  rgb(var(--vibra-bg-rgb) / 0.95) 69%,
                  rgb(var(--vibra-bg-rgb)) 100%
                )
              `,
            }}
            aria-hidden="true"
          />

          {/* Base background for songs area */}
          <div className="absolute inset-0 bg-vibra-bg -z-10" />

          <div className="relative z-10">
            {/* Header Section - Responsive */}
            <div className={cn(
              "flex flex-col items-center gap-4 pb-6 transition-all duration-300 ease-out",
              isCompact ? "p-4" : isMedium ? "p-5" : "p-6 md:pt-8",
              showFullDetails && "md:flex-row md:items-end md:gap-6 md:pb-8"
            )}>
              {/* Downloads Cover */}
              <div
                className="shrink-0 transition-all duration-500 ease-out"
                style={{
                  boxShadow: `0 25px 50px -12px ${DOWNLOADS_COLORS.primary}60`,
                }}
              >
                <div
                  className={cn(
                    "rounded-lg flex items-center justify-center shadow-2xl transition-all duration-300 ease-out",
                    isCompact ? "w-[180px] h-[180px]" :
                      isMedium ? "w-[180px] h-[180px]" :
                        "w-[220px] h-[220px] md:w-[200px] md:h-[200px]"
                  )}
                  style={{ background: "linear-gradient(135deg, #475569, #1e293b)" }}
                >
                  <SharpDownload size={76} className="text-white" />
                </div>
              </div>

              <div className={cn(
                "flex flex-col min-w-0 flex-1 text-center transition-all duration-300 ease-out",
                showFullDetails && "md:ml-4 md:text-left md:justify-end"
              )}>
                <p className={cn(
                  "font-semibold uppercase tracking-widest text-vibra-secondary transition-all duration-300",
                  isCompact ? "text-[10px]" : "text-xs"
                )}>
                  Offline Library
                </p>
                <h1 className={cn(
                  "font-bold my-2 text-white leading-tight line-clamp-2 transition-all duration-300 ease-out",
                  isCompact ? "text-xl" :
                    isMedium ? "text-2xl" :
                      "text-2xl sm:text-3xl md:text-4xl lg:text-[42px] md:my-2"
                )}>
                  Downloads
                </h1>
                <div className={cn(
                  "flex flex-wrap items-center justify-center gap-1.5 text-vibra-secondary transition-all duration-300",
                  showFullDetails && "md:justify-start",
                  isCompact ? "text-xs" : "text-sm"
                )}>
                  <span className="font-semibold text-white/90">Available Offline</span>
                  <span className="text-white/40">•</span>
                  <span>{offlineSongs.length} {offlineSongs.length === 1 ? "song" : "songs"}</span>
                </div>
              </div>
            </div>

            {/* Transition Scrim */}
            <div className="relative h-16 -mt-8 z-10">
              <div className="absolute inset-0 bg-gradient-to-b from-transparent to-vibra-bg" />
            </div>

            {/* Action Bar */}
            <div className={cn(
              "relative z-20 bg-vibra-bg pb-4 flex items-center gap-3 transition-all duration-300 ease-out",
              isCompact ? "px-4 justify-center" :
                isMedium ? "px-5 justify-center" :
                  "px-6 justify-center md:justify-start"
            )}>
              <Button
                onClick={handlePlayAll}
                size="icon"
                disabled={!hasDownloads}
                className={cn(
                  "rounded-full bg-primary/90 hover:bg-primary flex items-center justify-center shadow-xl",
                  "transition-all duration-300 ease-out hover:scale-105 active:scale-95 disabled:opacity-50",
                  isCompact ? "w-12 h-12" : "w-14 h-14"
                )}
              >
                {isPlayingDownloads ? (
                  <SharpPause className={cn("text-black", isCompact ? "h-6 w-6" : "h-8 w-8")} fill="black" />
                ) : (
                  <SharpPlay className={cn("text-black ml-0.5", isCompact ? "h-6 w-6" : "h-8 w-8")} fill="black" />
                )}
              </Button>

              <Button
                onClick={toggleShuffle}
                size="icon"
                variant="ghost"
                className={cn(
                  "rounded-full transition-all duration-300 ease-out hover:scale-105 active:scale-95 hover:bg-transparent",
                  isShuffle ? "text-primary" : "text-vibra-secondary hover:text-white",
                  isCompact ? "w-10 h-10" : "w-12 h-12"
                )}
                title={isShuffle ? "Shuffle enabled" : "Enable shuffle"}
              >
                <SharpShuffle className={cn("transition-all duration-300", isCompact ? "h-6 w-6" : "h-7 w-7")} />
              </Button>
            </div>

            {/* Songs Section */}
            <div className="relative min-h-[50vh]">
              <div className="absolute inset-0 bg-vibra-bg" />
              <div className="relative">
                {/* Table Header - Full width only */}
                {showFullDetails && hasDownloads && (
                  <div className="hidden md:grid grid-cols-[24px_4fr_minmax(60px,1fr)_48px] gap-4 px-6 py-3 text-xs font-medium text-zinc-400 uppercase tracking-wider border-b border-zinc-800">
                    <div className="text-center">#</div>
                    <div>Title</div>
                    <div className="flex items-center">
                      <Clock className="h-4 w-4" />
                    </div>
                    <div></div>
                  </div>
                )}

                {!hasDownloads ? (
                  <div className="flex flex-col items-center justify-center py-20 text-zinc-500">
                    <div className="w-20 h-20 rounded-xl bg-white/5 flex items-center justify-center mb-4">
                      <Music className="w-10 h-10 text-zinc-500" />
                    </div>
                    <p className="font-medium text-lg text-zinc-300">No downloads yet</p>
                    <p className="text-sm mt-2 text-zinc-500 text-center max-w-xs">
                      Songs you download will be available offline here
                    </p>
                  </div>
                ) : (
                  <div className={cn(
                    "transition-all duration-300 ease-out pb-4",
                    isCompact ? "px-1" : isMedium ? "px-2" : "px-2 md:px-4"
                  )}>
                    {offlineSongs.map((song, idx) => {
                      const isCurrent = currentSong?._id === song._id;
                      const isCurrentPlaying = isCurrent && isPlaying;

                      if (isCompact) {
                        return (
                          <div
                            key={song._id}
                            onClick={() => handlePlayPause(song, idx)}
                            className={cn(
                              "group cursor-pointer rounded-lg",
                              "grid grid-cols-[1fr_36px] gap-2 px-2 py-2.5",
                              "transition-all duration-200 ease-out",
                              "hover:bg-white/5 active:bg-white/10",
                              isCurrent && "bg-white/5"
                            )}
                          >
                            <div className="flex items-center gap-2.5 min-w-0">
                              <div className="relative shrink-0">
                                <img
                                  src={song.imageUrl || "/placeholder.svg"}
                                  alt={song.title}
                                  className="size-10 rounded object-cover transition-transform duration-200 group-hover:scale-105"
                                />
                                {isCurrentPlaying && (
                                  <div className="absolute inset-0 bg-black/50 rounded flex items-center justify-center">
                                    <span className="text-primary text-sm animate-pulse">♫</span>
                                  </div>
                                )}
                                <div className="absolute -bottom-1 -right-1 w-4 h-4 bg-gradient-to-br from-slate-800 to-slate-700 rounded-full flex items-center justify-center border border-vibra-bg">
                                  <SharpDownload size={10} />
                                </div>
                              </div>
                              <div className="flex flex-col min-w-0">
                                <span className={cn(
                                  "font-medium truncate text-sm transition-colors duration-200",
                                  isCurrent ? "text-primary" : "text-white"
                                )}>
                                  {song.title}
                                </span>
                                <span className="text-[11px] text-zinc-400 truncate">
                                  {song.artist}
                                </span>
                              </div>
                            </div>

                            <div className="flex items-center justify-center" onClick={(e) => openOptionsMenu(song, e)}>
                              <Button variant="ghost" size="icon" className="h-8 w-8 rounded-full hover:bg-white/10">
                                {!isTouch ? (
                                  <MoreHorizontal className="h-4 w-4 text-vibra-secondary" />
                                ) : (
                                  <MoreVertical className="h-4 w-4 text-vibra-secondary" />
                                )}
                              </Button>
                            </div>
                          </div>
                        );
                      }

                      if (isMedium) {
                        return (
                          <div
                            key={song._id}
                            onClick={() => handlePlayPause(song, idx)}
                            className={cn(
                              "group cursor-pointer rounded-lg",
                              "grid grid-cols-[24px_1fr_50px_36px] gap-3 px-3 py-2.5",
                              "transition-all duration-200 ease-out",
                              "hover:bg-white/5 active:bg-white/10",
                              isCurrent && "bg-white/5"
                            )}
                          >
                            <div className="flex items-center justify-center text-zinc-400 text-xs">
                              {isCurrentPlaying ? (
                                <span className="text-primary animate-pulse">♫</span>
                              ) : (
                                <>
                                  <span className="group-hover:hidden">{idx + 1}</span>
                                  <SharpPlay className="h-3.5 w-3.5 hidden group-hover:block text-white" fill="white" />
                                </>
                              )}
                            </div>

                            <div className="flex items-center gap-3 min-w-0">
                              <div className="relative shrink-0">
                                <img
                                  src={song.imageUrl || "/placeholder.svg"}
                                  alt={song.title}
                                  className="size-10 rounded object-cover transition-transform duration-200 group-hover:scale-105"
                                />
                                <div className="absolute -bottom-1 -right-1 w-4 h-4 bg-gradient-to-br from-slate-800 to-slate-700 rounded-full flex items-center justify-center border border-vibra-bg">
                                  <SharpDownload size={10} />
                                </div>
                              </div>
                              <div className="flex flex-col min-w-0">
                                <span className={cn(
                                  "font-medium truncate text-sm transition-colors duration-200",
                                  isCurrent ? "text-primary" : "text-white"
                                )}>
                                  {song.title}
                                </span>
                                <span className="text-xs text-zinc-400 truncate">
                                  {song.artist}
                                </span>
                              </div>
                            </div>

                            <div className="flex items-center justify-end text-xs text-zinc-400">
                              {song.duration ? formatDuration(song.duration) : "—"}
                            </div>

                            <div className="flex items-center justify-center" onClick={(e) => openOptionsMenu(song, e)}>
                              <Button variant="ghost" size="icon" className="h-8 w-8 rounded-full hover:bg-white/10">
                                {!isTouch ? (
                                  <MoreHorizontal className="h-4 w-4 text-vibra-secondary" />
                                ) : (
                                  <MoreVertical className="h-4 w-4 text-vibra-secondary" />
                                )}
                              </Button>
                            </div>
                          </div>
                        );
                      }

                      return (
                        <div
                          key={song._id}
                          onClick={() => handlePlayPause(song, idx)}
                          className={cn(
                            "group cursor-pointer rounded-lg",
                            "grid grid-cols-[1fr_44px] md:grid-cols-[24px_4fr_minmax(60px,1fr)_48px] gap-3 md:gap-4 px-2 md:px-4 py-2.5",
                            "transition-all duration-200 ease-out",
                            "hover:bg-white/5 active:bg-white/10",
                            isCurrent && "bg-white/5"
                          )}
                        >
                          <div className="hidden md:flex items-center justify-center text-zinc-400">
                            {isCurrentPlaying ? (
                              <span className="text-primary animate-pulse">♫</span>
                            ) : (
                              <>
                                <span className="group-hover:hidden">{idx + 1}</span>
                                <SharpPlay className="h-4 w-4 hidden group-hover:block text-white" fill="white" />
                              </>
                            )}
                          </div>

                          <div className="flex items-center gap-3 min-w-0">
                            <div className="relative shrink-0">
                              <img
                                src={song.imageUrl || "/placeholder.svg"}
                                alt={song.title}
                                className="size-11 md:size-10 rounded object-cover transition-transform duration-200 group-hover:scale-105"
                              />
                              {isCurrentPlaying && (
                                <div className="md:hidden absolute inset-0 bg-black/50 rounded flex items-center justify-center">
                                  <span className="text-primary text-sm animate-pulse">♫</span>
                                </div>
                              )}
                              <div className="absolute -bottom-1 -right-1 w-4 h-4 bg-gradient-to-br from-slate-800 to-slate-700 rounded-full flex items-center justify-center border border-vibra-bg">
                                <SharpDownload size={10} />
                              </div>
                            </div>
                            <div className="flex flex-col min-w-0">
                              <span className={cn(
                                "font-medium truncate text-sm md:text-base transition-colors duration-200",
                                isCurrent ? "text-primary" : "text-white"
                              )}>
                                {song.title}
                              </span>
                              <span className="text-xs md:text-sm text-zinc-400 truncate">
                                {song.artist}
                              </span>
                            </div>
                          </div>

                          <div className="hidden md:flex items-center text-sm text-zinc-400">
                            {song.duration ? formatDuration(song.duration) : "—"}
                          </div>

                          <div className="flex items-center justify-center" onClick={(e) => openOptionsMenu(song, e)}>
                            <Button variant="ghost" size="icon" className="h-8 w-8 rounded-full hover:bg-white/10">
                              {!isTouch ? (
                                <MoreHorizontal className="h-5 w-5 text-vibra-secondary" />
                              ) : (
                                <MoreVertical className="h-5 w-5 text-vibra-secondary" />
                              )}
                            </Button>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
        <MobileOverlaySpacer />
      </ScrollArea>

      {/* Options Menu/Sheet */}
      {isMobile ? (
        <BottomSheet
          isOpen={optionsOpen}
          onClose={() => setOptionsOpen(false)}
          snapPoints={[0.38]}
          header={
            selectedSong && (
              <div className="flex items-center gap-3 px-4 pb-4 border-b border-zinc-800">
                <img
                  src={selectedSong?.imageUrl}
                  alt={selectedSong?.title}
                  className="w-12 h-12 rounded-lg object-cover ring-1 ring-white/10"
                />
                <div className="flex-1 min-w-0">
                  <p className="font-semibold text-white truncate">
                    {selectedSong?.title}
                  </p>
                  <p className="text-sm text-vibra-secondary truncate">
                    {selectedSong?.artist}
                  </p>
                </div>
                <div className="px-2 py-1 bg-primary/20 rounded-full">
                  <span className="text-xs text-primary">Offline</span>
                </div>
              </div>
            )
          }
        >
          <div className="p-4 space-y-1">
            <button
              onClick={() => {
                selectedSong && addPlayNext(selectedSong);
                setOptionsOpen(false);
              }}
              className="w-full text-left px-2 py-3.5 rounded-xl 
                active:bg-white/10 flex items-center gap-3 
                text-[15px] text-zinc-200 transition-colors"
            >
              <ListStart className="h-5 w-5 text-vibra-secondary" />
              <span>Play next</span>
            </button>

            <button
              onClick={() => {
                selectedSong && addToQueue(selectedSong);
                setOptionsOpen(false);
              }}
              className="w-full text-left px-2 py-3.5 rounded-xl 
                active:bg-white/10 flex items-center gap-3 
                text-[15px] text-zinc-200 transition-colors"
            >
              <ListEnd className="h-5 w-5 text-vibra-secondary" />
              <span>Add to queue</span>
            </button>

            <button
              onClick={() => {
                selectedSong && toggleLike(selectedSong);
                setOptionsOpen(false);
              }}
              className="w-full text-left px-2 py-3.5 rounded-xl 
                active:bg-white/10 flex items-center gap-3 
                text-[15px] text-zinc-200 transition-colors"
            >
              <Heart
                className={cn(
                  "h-5 w-5",
                  selectedSong && isLiked(selectedSong._id)
                    ? "fill-primary text-primary"
                    : "text-vibra-secondary"
                )}
              />
              <span>
                {selectedSong && isLiked(selectedSong._id)
                  ? "Unlike"
                  : "Like"}
              </span>
            </button>

            <div className="border-t border-zinc-800 my-2" />

            <button
              onClick={() => {
                selectedSong && handleDelete(selectedSong._id);
                setOptionsOpen(false);
              }}
              className="w-full text-left px-2 py-3.5 rounded-xl 
                active:bg-white/10 flex items-center gap-3 
                text-[15px] text-red-400 transition-colors"
            >
              <Trash2 className="h-5 w-5 text-red-400" />
              <span>Remove Download</span>
            </button>
          </div>
        </BottomSheet>
      ) : (
        <DownloadOptionsMenu
          isOpen={optionsOpen}
          onClose={() => setOptionsOpen(false)}
          position={menuPosition}
          onPlayNext={() => selectedSong && addPlayNext(selectedSong)}
          onAddToQueue={() => selectedSong && addToQueue(selectedSong)}
          onToggleLike={() => selectedSong && toggleLike(selectedSong)}
          onRemoveDownload={() =>
            selectedSong && handleDelete(selectedSong._id)
          }
          isLiked={selectedSong ? isLiked(selectedSong._id) : false}
        />
      )}
    </div>
  );
};

export default DownloadsPage;