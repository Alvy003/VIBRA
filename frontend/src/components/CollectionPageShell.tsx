import React, { useCallback, useEffect, useRef, useState } from "react";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Button } from "@/components/ui/button";
import { SharpPlay, SharpPause, SharpShuffle } from "@/components/SharpIcons";
import { Clock, Music } from "lucide-react";
import { cn } from "@/lib/utils";
import Colors from "@/constants/Colors";

export interface CollectionTrackItem {
  _id?: string;
  externalId?: string;
  title: string;
  artist?: string;
  imageUrl?: string;
  duration?: number;
}

interface CollectionTrackListProps<T extends CollectionTrackItem> {
  songs: T[];
  currentSong?: { _id?: string; externalId?: string } | null;
  isPlaying?: boolean;
  onPlaySong: (song: T, index: number) => void;
  renderActions: (song: T, index: number) => React.ReactNode;
  renderCoverBadge?: (song: T) => React.ReactNode;
  formatTime?: (duration: number) => string;
  emptyState?: React.ReactNode;
}

function defaultFormatDuration(seconds?: number): string {
  if (!seconds || !Number.isFinite(seconds) || seconds <= 0) return "—";
  const mins = Math.floor(seconds / 60);
  const secs = Math.floor(seconds % 60);
  return `${mins}:${secs.toString().padStart(2, "0")}`;
}

export function CollectionTrackList<T extends CollectionTrackItem>({
  songs,
  currentSong,
  isPlaying = false,
  onPlaySong,
  renderActions,
  renderCoverBadge,
  formatTime = defaultFormatDuration,
  emptyState,
}: CollectionTrackListProps<T>) {
  const { isCompact, isMedium, showFullDetails, setContainerRef } =
    useCollectionLayout();

  return (
    <div ref={setContainerRef} className="relative min-h-[50vh]">
      <div className="absolute inset-0 bg-vibra-bg" />
      <div className="relative">
        {showFullDetails && songs.length > 0 && (
          <div className="hidden md:grid grid-cols-[24px_4fr_minmax(60px,1fr)_48px] gap-4 px-6 py-3 text-xs font-medium text-zinc-400 uppercase tracking-wider border-b border-zinc-800">
            <div className="text-center">#</div>
            <div>Title</div>
            <div className="flex items-center">
              <Clock className="h-4 w-4" />
            </div>
            <div />
          </div>
        )}

        {songs.length === 0 ? (
          emptyState || null
        ) : (
          <div
            className={cn(
              "pb-4",
              isCompact ? "px-1" : isMedium ? "px-2" : "px-2 md:px-4"
            )}
          >
            {songs.map((song, index) => {
              const songId = song._id || song.externalId;
              const currentId = currentSong?._id || currentSong?.externalId;
              const isCurrentSong = Boolean(songId && currentId && songId === currentId);
              const key = songId || `${song.title}-${index}`;

              if (isCompact) {
                return (
                  <div
                    key={key}
                    onClick={() => onPlaySong(song, index)}
                    className={cn(
                      "group cursor-pointer rounded-lg grid grid-cols-[1fr_36px] gap-2 px-2 py-2.5",
                      "hover:bg-white/5 active:bg-white/10 transition-colors",
                      isCurrentSong && "bg-white/5"
                    )}
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <div className="relative shrink-0">
                        {song.imageUrl ? (
                          <img
                            src={song.imageUrl}
                            alt={song.title}
                            loading="lazy"
                            className="size-10 rounded object-cover"
                          />
                        ) : (
                          <div className="size-10 rounded bg-[#282828] flex items-center justify-center">
                            <Music className="size-4 text-[#7f7f7f]" />
                          </div>
                        )}
                        {isCurrentSong && isPlaying && (
                          <div className="absolute inset-0 bg-black/50 rounded flex items-center justify-center">
                            <span className="text-primary text-sm animate-pulse">♫</span>
                          </div>
                        )}
                        {renderCoverBadge?.(song)}
                      </div>
                      <div className="flex flex-col min-w-0">
                        <span
                          className={cn(
                            "font-medium truncate text-sm",
                            isCurrentSong ? "text-primary" : "text-white"
                          )}
                        >
                          {song.title}
                        </span>
                        <span className="text-[11px] text-zinc-400 truncate">
                          {song.artist}
                        </span>
                      </div>
                    </div>
                    <div
                      className="flex items-center justify-end"
                      onClick={(e) => e.stopPropagation()}
                    >
                      {renderActions(song, index)}
                    </div>
                  </div>
                );
              }

              if (isMedium) {
                return (
                  <div
                    key={key}
                    onClick={() => onPlaySong(song, index)}
                    className={cn(
                      "group cursor-pointer rounded-lg grid grid-cols-[1fr_52px_40px] gap-3 px-3 py-2.5 items-center",
                      "hover:bg-white/5 active:bg-white/10 transition-colors",
                      isCurrentSong && "bg-white/5"
                    )}
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <div className="relative shrink-0">
                        {song.imageUrl ? (
                          <img
                            src={song.imageUrl}
                            alt={song.title}
                            loading="lazy"
                            className="size-10 rounded object-cover"
                          />
                        ) : (
                          <div className="size-10 rounded bg-[#282828] flex items-center justify-center">
                            <Music className="size-4 text-[#7f7f7f]" />
                          </div>
                        )}
                        {isCurrentSong && isPlaying && (
                          <div className="absolute inset-0 bg-black/50 rounded flex items-center justify-center">
                            <span className="text-primary text-sm animate-pulse">♫</span>
                          </div>
                        )}
                        {renderCoverBadge?.(song)}
                      </div>
                      <div className="flex flex-col min-w-0">
                        <span
                          className={cn(
                            "font-medium truncate text-sm",
                            isCurrentSong ? "text-primary" : "text-white"
                          )}
                        >
                          {song.title}
                        </span>
                        <span className="text-xs text-zinc-400 truncate">
                          {song.artist}
                        </span>
                      </div>
                    </div>
                    <div className="text-xs text-zinc-400 tabular-nums text-right">
                      {formatTime(song.duration ?? 0)}
                    </div>
                    <div
                      className="flex items-center justify-end"
                      onClick={(e) => e.stopPropagation()}
                    >
                      {renderActions(song, index)}
                    </div>
                  </div>
                );
              }

              return (
                <div
                  key={key}
                  onClick={() => onPlaySong(song, index)}
                  className={cn(
                    "group cursor-pointer rounded-md grid grid-cols-[24px_4fr_minmax(60px,1fr)_48px] gap-4 px-2 py-2 items-center",
                    "hover:bg-white/5 active:bg-white/10 transition-colors",
                    isCurrentSong && "bg-white/5"
                  )}
                >
                  <div className="flex items-center justify-center text-sm text-zinc-400">
                    {isCurrentSong && isPlaying ? (
                      <span className="text-primary animate-pulse">♫</span>
                    ) : (
                      <>
                        <span className="group-hover:hidden tabular-nums">
                          {index + 1}
                        </span>
                        <SharpPlay
                          className="hidden group-hover:block h-4 w-4 text-white"
                          fill="white"
                        />
                      </>
                    )}
                  </div>

                  <div className="flex items-center gap-3 min-w-0">
                    <div className="relative shrink-0">
                      {song.imageUrl ? (
                        <img
                          src={song.imageUrl}
                          alt={song.title}
                          loading="lazy"
                          className="size-10 rounded object-cover"
                        />
                      ) : (
                        <div className="size-10 rounded bg-[#282828] flex items-center justify-center">
                          <Music className="size-4 text-[#7f7f7f]" />
                        </div>
                      )}
                      {renderCoverBadge?.(song)}
                    </div>
                    <div className="flex flex-col min-w-0">
                      <span
                        className={cn(
                          "font-medium truncate text-sm",
                          isCurrentSong ? "text-primary" : "text-white"
                        )}
                      >
                        {song.title}
                      </span>
                      <span className="text-xs text-zinc-400 truncate">
                        {song.artist}
                      </span>
                    </div>
                  </div>

                  <div className="text-sm text-zinc-400 tabular-nums">
                    {formatTime(song.duration ?? 0)}
                  </div>

                  <div
                    className="flex items-center justify-end"
                    onClick={(e) => e.stopPropagation()}
                  >
                    {renderActions(song, index)}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}

export interface CollectionLayoutState {
  contentWidth: number;
  isCompact: boolean;
  isMedium: boolean;
  showFullDetails: boolean;
}

export function useCollectionLayout(): CollectionLayoutState & {
  setContainerRef: (node: HTMLElement | null) => void;
} {
  const [contentWidth, setContentWidth] = useState(800);
  const observerRef = useRef<ResizeObserver | null>(null);
  const containerRef = useRef<HTMLElement | null>(null);

  useEffect(() => {
    observerRef.current = new ResizeObserver((entries) => {
      for (const entry of entries) {
        setContentWidth(entry.contentRect.width);
      }
    });

    if (containerRef.current) {
      observerRef.current.observe(containerRef.current);
    }

    return () => {
      observerRef.current?.disconnect();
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

  return {
    contentWidth,
    isCompact: contentWidth < 500,
    isMedium: contentWidth >= 500 && contentWidth < 700,
    showFullDetails: contentWidth >= 550,
    setContainerRef,
  };
}

interface CollectionPageShellProps {
  title: string;
  typeLabel: string;
  cover: React.ReactNode;
  coverShape?: "square" | "circle";
  subtitle?: React.ReactNode;
  meta?: React.ReactNode;
  colors: { primary: string; secondary: string };
  isPlaying?: boolean;
  onPlayToggle?: () => void;
  playDisabled?: boolean;
  isShuffle?: boolean;
  onShuffleToggle?: () => void;
  extraActions?: React.ReactNode;
  actions?: React.ReactNode;
  children: React.ReactNode;
}

export const CollectionPageShell = ({
  title,
  typeLabel,
  cover,
  coverShape = "square",
  subtitle,
  meta,
  colors,
  isPlaying = false,
  onPlayToggle,
  playDisabled = false,
  isShuffle = false,
  onShuffleToggle,
  extraActions,
  actions,
  children,
}: CollectionPageShellProps) => {
  const { isCompact, isMedium, showFullDetails, setContainerRef } =
    useCollectionLayout();
  const [showStickyHeader, setShowStickyHeader] = useState(false);
  const scrollRef = useRef<HTMLDivElement>(null);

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
    <main
      ref={setContainerRef}
      className="h-full overflow-hidden rounded-md relative"
    >
      {/* Sticky Header */}
      <div
        className={cn(
          "absolute top-0 left-0 right-0 z-30 transition-all duration-300",
          showStickyHeader
            ? "opacity-100 translate-y-0"
            : "opacity-0 -translate-y-full pointer-events-none"
        )}
      >
        <div
          className="border-b border-white/5"
          style={{
            backgroundColor:
              colors.primary !== "transparent"
                ? colors.secondary
                : "rgb(var(--vibra-bg-rgb))",
          }}
        >
          <div className="px-4 py-2.5 flex items-center gap-3">
            {onPlayToggle && (
              <Button
                onClick={onPlayToggle}
                disabled={playDisabled}
                size="icon"
                className={cn(
                  "rounded-full text-black transition-all hover:scale-105 shadow-lg shrink-0",
                  isCompact ? "w-9 h-9" : "w-10 h-10"
                )}
                style={{ backgroundColor: Colors.accent }}
                aria-label={isPlaying ? "Pause" : "Play"}
              >
                {isPlaying ? (
                  <SharpPause className={cn("text-black", isCompact ? "h-4 w-4" : "h-5 w-5")} fill="black" />
                ) : (
                  <SharpPlay className={cn("text-black ml-0.5", isCompact ? "h-4 w-4" : "h-5 w-5")} fill="black" />
                )}
              </Button>
            )}

            <div className="flex items-center gap-2 flex-1 min-w-0">
              <span
                className={cn(
                  "font-semibold text-white truncate transition-all duration-300",
                  isCompact && "text-sm"
                )}
              >
                {title}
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
                  ${colors.primary} 0%,
                  ${colors.secondary} 40%,
                  rgb(var(--vibra-bg-rgb) / 0.95) 69%,
                  rgb(var(--vibra-bg-rgb)) 100%
                )
              `,
            }}
            aria-hidden="true"
          />

          {/* Base background */}
          <div className="absolute inset-0 bg-vibra-bg -z-10" />

          <div className="relative z-10">
            {/* Header Section */}
            <div
              className={cn(
                "flex flex-col items-center gap-4 pb-6 transition-all duration-300 ease-out",
                isCompact ? "p-4" : isMedium ? "p-5" : "p-6",
                showFullDetails && "md:flex-row md:items-end md:gap-6 md:pb-8"
              )}
            >
              <div
                className="shrink-0 transition-all duration-500 ease-out"
                style={{
                  borderRadius: coverShape === "circle" ? "9999px" : undefined,
                  boxShadow:
                    colors.primary === "transparent"
                      ? "0 25px 50px -12px rgba(0,0,0,0.5)"
                      : `0 25px 50px -12px ${colors.primary}60`,
                }}
              >
                <div
                  className={cn(
                    "shadow-2xl overflow-hidden transition-all duration-300 ease-out",
                    coverShape === "circle" ? "rounded-full" : "rounded-lg",
                    isCompact
                      ? "w-[180px] h-[180px]"
                      : isMedium
                      ? "w-[180px] h-[180px]"
                      : "w-[220px] h-[220px] md:w-[200px] md:h-[200px]"
                  )}
                >
                  {cover}
                </div>
              </div>

              <div
                className={cn(
                  "flex flex-col min-w-0 flex-1 text-center transition-all duration-300 ease-out",
                  showFullDetails && "md:ml-4 md:text-left md:justify-end"
                )}
              >
                <p
                  className={cn(
                    "font-semibold uppercase tracking-widest text-vibra-secondary transition-all duration-300",
                    isCompact ? "text-[10px]" : "text-xs"
                  )}
                >
                  {typeLabel}
                </p>
                <h1
                  className={cn(
                    "font-bold my-2 text-white leading-tight line-clamp-2 transition-all duration-300 ease-out",
                    isCompact
                      ? "text-xl"
                      : isMedium
                      ? "text-2xl"
                      : "text-3xl md:text-4xl lg:text-5xl"
                  )}
                >
                  {title}
                </h1>
                {subtitle && (
                  <div className="text-sm text-vibra-secondary mb-2 line-clamp-2">
                    {subtitle}
                  </div>
                )}
                {meta && (
                  <div
                    className={cn(
                      "flex items-center gap-2 text-sm text-vibra-secondary justify-center",
                      showFullDetails && "md:justify-start"
                    )}
                  >
                    {meta}
                  </div>
                )}
              </div>
            </div>

            {onPlayToggle && !actions && (
              <>
                <div className="relative h-16 -mt-8 z-10">
                  <div className="absolute inset-0 bg-gradient-to-b from-transparent to-vibra-bg" />
                </div>
                <div
                  className={cn(
                    "relative z-20 bg-vibra-bg pb-4 flex items-center gap-3 transition-all duration-300 ease-out",
                    isCompact
                      ? "px-4 justify-center"
                      : isMedium
                      ? "px-5 justify-center"
                      : "px-6 justify-center md:justify-start"
                  )}
                >
                  <Button
                    onClick={onPlayToggle}
                    size="icon"
                    disabled={playDisabled}
                    className={cn(
                      "rounded-full bg-primary/90 hover:bg-primary flex items-center justify-center shadow-xl",
                      "transition-all duration-300 ease-out hover:scale-105 active:scale-95 disabled:opacity-50",
                      isCompact ? "w-12 h-12" : "w-14 h-14"
                    )}
                    aria-label={isPlaying ? "Pause" : "Play"}
                  >
                    {isPlaying ? (
                      <SharpPause
                        className={cn("text-black", isCompact ? "h-6 w-6" : "h-7 w-7")}
                        fill="black"
                      />
                    ) : (
                      <SharpPlay
                        className={cn("text-black ml-0.5", isCompact ? "h-6 w-6" : "h-7 w-7")}
                        fill="black"
                      />
                    )}
                  </Button>

                  {onShuffleToggle && (
                    <Button
                      onClick={onShuffleToggle}
                      size="icon"
                      variant="ghost"
                      disabled={playDisabled}
                      className={cn(
                        "rounded-full transition-colors disabled:opacity-50",
                        isShuffle
                          ? "text-vibra-accent hover:text-vibra-accent/80"
                          : "text-vibra-secondary hover:text-white",
                        isCompact ? "w-10 h-10" : "w-12 h-12"
                      )}
                      aria-label={isShuffle ? "Disable shuffle" : "Enable shuffle"}
                    >
                      <SharpShuffle className={cn(isCompact ? "h-5 w-5" : "h-6 w-6")} />
                    </Button>
                  )}

                  {extraActions}
                </div>
              </>
            )}

            {actions}
            {children}
          </div>
        </div>
      </ScrollArea>
    </main>
  );
};
