// src/pages/album/AlbumPage.tsx
import { Button } from "@/components/ui/button";
import { SharpPlay, SharpPause, SharpShuffle } from "@/components/SharpIcons";
import { ScrollArea } from "@/components/ui/scroll-area";
import { useMusicStore } from "@/stores/useMusicStore";
import { usePlayerStore } from "@/stores/usePlayerStore";
import { Clock, Pencil } from "lucide-react";
import { useEffect, useState, useRef, useMemo, useCallback } from "react";
import { useParams } from "react-router-dom";
import { MobileOverlaySpacer } from "@/components/MobileOverlaySpacer";
import { useImageColors } from "@/hooks/useImageColors";
import { cn } from "@/lib/utils";
import { useAuthStore } from "@/stores/useAuthStore";
import EditAlbumDialog from "@/components/EditAlbumDialog";
import { AlbumCover } from "./components/AlbumCover";
import { useVirtualizer } from "@tanstack/react-virtual";
import { SongSkeletonRow } from "./components/SongSkeletonRow";
import { SongRow } from "./components/SongRow";

export const formatDuration = (seconds: number) => {
  const minutes = Math.floor(seconds / 60);
  const remainingSeconds = seconds % 60;
  return `${minutes}:${remainingSeconds.toString().padStart(2, "0")}`;
};

// Custom hook for responsive width detection
const useContentWidth = () => {
  const [contentWidth, setContentWidth] = useState<'compact' | 'medium' | 'full'>('full');
  const containerRef = useRef<HTMLElement | null>(null);
  const observerRef = useRef<ResizeObserver | null>(null);

  useEffect(() => {
    const checkWidth = () => {
      if (containerRef.current) {
        const width = containerRef.current.getBoundingClientRect().width;
        if (width < 500) {
          setContentWidth('compact');
        } else if (width < 700) {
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
          if (width < 500) {
            setContentWidth('compact');
          } else if (width < 700) {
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

  const setContainerRef = useCallback((node: HTMLElement | null) => {
    if (observerRef.current && containerRef.current) {
      observerRef.current.unobserve(containerRef.current);
    }
    containerRef.current = node;
    if (observerRef.current && node) {
      observerRef.current.observe(node);
    }
  }, []);

  return { contentWidth, containerRef, setContainerRef };
};

const AlbumPage = () => {
  const { albumId } = useParams();
  const { fetchAlbumById, currentAlbum, isLoading } = useMusicStore();
  const { currentSong, isPlaying, playAlbum, togglePlay, isShuffle, toggleShuffle } = usePlayerStore();
  const { contentWidth, setContainerRef } = useContentWidth();
  const { isAdmin } = useAuthStore();
  const [editDialogOpen, setEditDialogOpen] = useState(false);

  const colorSourceImage = useMemo(() => {
    if (currentAlbum?.songs?.[0]?.imageUrl) {
      return currentAlbum.songs[0].imageUrl;
    }
    return currentAlbum?.imageUrl;
  }, [currentAlbum]);

  const colors = useImageColors(colorSourceImage);

  const [showStickyHeader, setShowStickyHeader] = useState(false);
  const scrollRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (albumId) fetchAlbumById(albumId);
  }, [fetchAlbumById, albumId]);

  useEffect(() => {
    const scrollContainer = scrollRef.current?.querySelector('[data-radix-scroll-area-viewport]');
    if (!scrollContainer) return;

    const handleScroll = () => {
      const threshold = contentWidth === 'compact' ? 260 : contentWidth === 'medium' ? 300 : 340;
      setShowStickyHeader(scrollContainer.scrollTop > threshold);
    };

    scrollContainer.addEventListener('scroll', handleScroll, { passive: true });
    return () => scrollContainer.removeEventListener('scroll', handleScroll);
  }, [currentAlbum, contentWidth]);

  const handleShuffleToggle = useCallback(() => {
    toggleShuffle();
  }, [toggleShuffle]);

  const handlePlayAlbum = useCallback(() => {
    if (!currentAlbum) return;
    const isCurrentAlbumPlaying = currentAlbum?.songs.some(
      (song) => song._id === currentSong?._id
    );
    if (isCurrentAlbumPlaying) {
      togglePlay();
    } else {
      if (isShuffle) {
        const shuffledSongs = [...currentAlbum.songs];
        for (let i = shuffledSongs.length - 1; i > 0; i--) {
          const j = Math.floor(Math.random() * (i + 1));
          [shuffledSongs[i], shuffledSongs[j]] = [shuffledSongs[j], shuffledSongs[i]];
        }
        playAlbum(shuffledSongs, 0);
      } else {
        playAlbum(currentAlbum?.songs, 0);
      }
    }
  }, [currentAlbum, currentSong, isShuffle, playAlbum, togglePlay]);

  const handlePlaySong = useCallback((index: number) => {
    if (!currentAlbum) return;
    playAlbum(currentAlbum?.songs, index);
  }, [currentAlbum, playAlbum]);

  const isAlbumPlaying = currentAlbum?.songs.some((song) => song._id === currentSong?._id) && isPlaying;

  const isCompact = contentWidth === 'compact';
  const isMedium = contentWidth === 'medium';
  const showFullDetails = contentWidth === 'full';
  const variant = isCompact ? "compact" : isMedium ? "medium" : "full";

  const rowHeight = contentWidth === "compact" ? 56 : contentWidth === "medium" ? 64 : 72;

  // Calculate how many skeleton rows we need to fill the viewport
  const songCount = currentAlbum?.songs.length ?? 0;

  const songsVirtualizer = useVirtualizer({
    count: songCount,
    overscan: 5,
    estimateSize: () => rowHeight,
    getScrollElement: () =>
      scrollRef.current?.querySelector('[data-radix-scroll-area-viewport]') ?? null,
  });

  useEffect(() => {
    songsVirtualizer.measure();
  }, [contentWidth, songsVirtualizer]);

  return (
    <main
      ref={setContainerRef}
      className="h-full rounded-lg overflow-hidden relative"
    >
      {isLoading ? (
        // Initial loading state - show full skeleton page
        <div className="h-full bg-vibra-bg overflow-hidden">
          {/* Skeleton header */}
          <div className="p-6 flex flex-col items-center gap-4 md:flex-row md:items-end">
            <div className={cn(
              "rounded-lg bg-white/[0.06] animate-shimmer",
              isCompact ? "w-[180px] h-[180px]" : "w-[200px] h-[200px]"
            )} />
            <div className="flex flex-col items-center md:items-start gap-3">
              <div className="h-3 w-16 rounded bg-white/[0.06] animate-shimmer" />
              <div className="h-10 w-48 rounded bg-white/[0.06] animate-shimmer" />
              <div className="h-4 w-32 rounded bg-white/[0.06] animate-shimmer" />
            </div>
          </div>
          
          {/* Skeleton action bar */}
          <div className="px-6 pb-4 flex items-center gap-3 justify-center md:justify-start">
            <div className="w-12 h-12 rounded-full bg-white/[0.06] animate-shimmer" />
            <div className="w-14 h-14 rounded-full bg-white/[0.06] animate-shimmer" />
          </div>
          
          {/* Skeleton song rows */}
          <div className="px-4">
            {Array.from({ length: 10 }).map((_, i) => (
              <SongSkeletonRow key={i} variant={variant} />
            ))}
          </div>
        </div>
      ) : (
        <>
          {/* Sticky Header */}
          <div
            className={cn(
              "absolute top-0 left-0 right-0 z-30 transition-all duration-300 ease-out",
              showStickyHeader
                ? "opacity-100 translate-y-0"
                : "opacity-0 -translate-y-full pointer-events-none"
            )}
          >
            <div
              className="border-b border-white/5"
              style={{
                backgroundColor: colors.primary === "transparent"
                  ? "rgb(var(--vibra-bg-rgb))"
                  : colors.secondary
              }}
            >
              <div className={cn(
                "flex items-center gap-2 px-3 py-2.5 transition-all duration-300",
                !isCompact && "gap-3 px-4 py-3"
              )}>
                <Button
                  onClick={handlePlayAlbum}
                  size="icon"
                  className={cn(
                    "rounded-full bg-primary/90 hover:bg-primary flex items-center justify-center shadow-xl shrink-0",
                    "transition-all duration-300 hover:scale-105 active:scale-95",
                    isCompact ? "w-9 h-9" : "w-10 h-10"
                  )}
                >
                  {isAlbumPlaying ? (
                    <SharpPause className={cn("text-black", isCompact ? "h-4 w-4" : "h-5 w-5")} fill="black" />
                  ) : (
                    <SharpPlay className={cn("text-black ml-0.5", isCompact ? "h-4 w-4" : "h-5 w-5")} fill="black" />
                  )}
                </Button>

                <div className="flex items-center gap-2 flex-1 min-w-0">
                  <span
                    className={cn(
                      "font-semibold text-white truncate",
                      isCompact && "text-sm"
                    )}
                  >
                    {currentAlbum?.title}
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
                  height: "calc(var(--album-hero-height, 420px))",
                  background: `
                    linear-gradient(
                      180deg,
                      ${colors.primary} 0%,
                      ${colors.secondary} 40%,
                      rgb(var(--vibra-bg-rgb) / 0.95) 69%,
                      rgb(var(--vibra-bg-rgb)) 100%
                    )
                  `,
                }}
              />

              {/* Base background for songs area */}
              <div className="absolute inset-0 bg-vibra-bg -z-10" />

              <div className="relative z-10">
                {/* Album Header */}
                <div className={cn(
                  "flex flex-col items-center gap-4 pb-6 transition-all duration-300 ease-out",
                  isCompact ? "p-4" : isMedium ? "p-5" : "p-6",
                  showFullDetails && "md:flex-row md:items-end md:gap-6 md:pb-8"
                )}>
                  <div
                    className="shrink-0 transition-all duration-500 ease-out"
                    style={{
                      boxShadow: colors.primary === "transparent"
                        ? "0 25px 50px -12px rgba(0,0,0,0.5)"
                        : `0 25px 50px -12px ${colors.primary}60`,
                    }}
                  >
                    <AlbumCover
                      songs={currentAlbum?.songs}
                      imageUrl={currentAlbum?.imageUrl}
                      className={cn(
                        "shadow-2xl transition-all duration-300 ease-out",
                        isCompact ? "w-[180px] h-[180px]" :
                        isMedium ? "w-[180px] h-[180px]" :
                        "w-[220px] h-[220px] md:w-[200px] md:h-[200px]"
                      )}
                    />
                  </div>
                  
                  <div className={cn(
                    "flex flex-col min-w-0 flex-1 text-center transition-all duration-300 ease-out",
                    showFullDetails && "md:ml-4 md:text-left md:justify-end"
                  )}>
                    <p className={cn(
                      "font-semibold uppercase tracking-widest text-vibra-secondary transition-all duration-300",
                      isCompact ? "text-[10px]" : "text-xs"
                    )}>
                      Album
                    </p>
                    <h1 className={cn(
                      "font-bold my-2 text-white leading-tight line-clamp-2 transition-all duration-300 ease-out",
                      isCompact ? "text-xl" :
                      isMedium ? "text-2xl" :
                      "text-2xl sm:text-3xl md:text-4xl lg:text-[42px] md:my-2"
                    )}>
                      {currentAlbum?.title}
                    </h1>
                    <div className={cn(
                      "flex flex-wrap items-center justify-center gap-1.5 text-vibra-secondary transition-all duration-300",
                      showFullDetails && "md:justify-start",
                      isCompact ? "text-xs" : "text-sm"
                    )}>
                      <span className="font-semibold text-white/90">{currentAlbum?.artist}</span>
                      <span className="text-white/40">•</span>
                      <span>{currentAlbum?.releaseYear}</span>
                      <span className="text-white/40">•</span>
                      <span>{currentAlbum?.songs.length} songs</span>
                      <span className="text-white/40">•</span>
                      <span>By Vibra</span>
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
                    onClick={handlePlayAlbum}
                    size="icon"
                    className={cn(
                      "rounded-full bg-primary hover:bg-primary flex items-center justify-center shadow-xl",
                      "transition-all duration-300 ease-out hover:scale-105 active:scale-95",
                      isCompact ? "w-12 h-12" : "w-14 h-14"
                    )}
                  >
                    {isAlbumPlaying ? (
                      <SharpPause className={cn("text-black h-6 w-6")} fill="black"  />
                    ) : (
                      <SharpPlay className={cn("text-black ml-0.5 h-6 w-6")} fill="black"  />
                    )}
                  </Button>

                  <Button
                    onClick={handleShuffleToggle}
                    size="icon"
                    variant="ghost"
                    className={cn(
                      "rounded-full transition-all duration-300 ease-out hover:scale-105 active:scale-95 hover:bg-transparent",
                      isShuffle
                        ? "text-primary"
                        : "text-vibra-secondary hover:text-white",
                      isCompact ? "w-10 h-10" : "w-12 h-12"
                    )}
                    title={isShuffle ? "Shuffle enabled" : "Enable shuffle"}
                  >
                    <SharpShuffle className={cn(
                      "transition-all duration-300 h-6 w-6"
                    )} />
                  </Button>

                  {isAdmin && (
                    <Button
                      variant="ghost"
                      size="icon"
                      onClick={() => setEditDialogOpen(true)}
                      className={cn(
                        "rounded-full transition-all duration-300 ease-out text-vibra-secondary hover:text-white hover:scale-105 active:scale-95 hover:bg-transparent w-10 h-10"
                      )}
                    >
                      <Pencil className={cn(
                        "transition-colors h-5 w-5"
                      )} />
                    </Button>
                  )}
                </div>

                {currentAlbum && isAdmin && (
                  <EditAlbumDialog
                    isOpen={editDialogOpen}
                    onClose={() => setEditDialogOpen(false)}
                    album={currentAlbum}
                  />
                )}

                {/* Songs Section */}
                <div className="relative min-h-[50vh]">
                  <div className="absolute inset-0 bg-vibra-bg" />
                  <div className="relative">
                    {/* Table Header - Full width only */}
                    {showFullDetails && (
                      <div className="hidden md:grid grid-cols-[24px_4fr_2fr_minmax(60px,1fr)_48px] gap-4 px-6 py-3 text-xs font-medium text-zinc-400 uppercase tracking-wider border-b border-zinc-800">
                        <div className="text-center">#</div>
                        <div>Title</div>
                        <div>Release Date</div>
                        <div className="flex items-center">
                          <Clock className="h-4 w-4" />
                        </div>
                        <div></div>
                      </div>
                    )}

                    {/* Virtualized Songs List */}
                    <div
                      className={cn(
                        "relative transition-all duration-300 ease-out",
                        isCompact ? "px-1" : isMedium ? "px-2" : "px-2 md:px-4"
                      )}
                    >
                      <div
                        style={{
                          height: `${songsVirtualizer.getTotalSize()}px`,
                          position: "relative",
                        }}
                      >
                        {songsVirtualizer.getVirtualItems().map((virtualRow) => {
                          const index = virtualRow.index;
                          const song = currentAlbum?.songs[index];
                          const isCurrentSong = !!song && currentSong?._id === song._id;

                          return (
                            <div
                              key={virtualRow.key}
                              data-index={virtualRow.index}
                              ref={songsVirtualizer.measureElement}
                              style={{
                                position: "absolute",
                                top: 0,
                                left: 0,
                                width: "100%",
                                height: `${virtualRow.size}px`,
                                transform: `translateY(${virtualRow.start}px)`,
                              }}
                            >
                              {song && (
                                <SongRow
                                  song={song}
                                  index={index}
                                  isCurrentSong={isCurrentSong}
                                  isPlaying={isPlaying}
                                  variant={variant}
                                  onPlay={handlePlaySong}
                                />
                              )}
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  </div>
                </div>
              </div>
              <MobileOverlaySpacer />
            </div>
          </ScrollArea>
        </>
      )}
    </main>
  );
};

export default AlbumPage;