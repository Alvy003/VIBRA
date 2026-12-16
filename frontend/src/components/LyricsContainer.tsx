// src/components/LyricsContainer.tsx
import { useCallback, useEffect, useRef, useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { useLyricsStore } from "@/stores/useLyricsStore";
import { usePlayerStore } from "@/stores/usePlayerStore";
import LyricsView from "@/components/LyricsView";
import { LocateFixed } from "lucide-react";
import { cn } from "@/lib/utils";

interface LyricsContainerProps {
  variant: "desktop" | "mobile";
  dominantColor?: string;
  onTapLyricsArea?: () => void;
  className?: string;
}

// ─── Loading Skeleton ───
const LyricsLoadingSkeleton = () => {
  const lineWidths = [45, 72, 60, 80, 55, 68, 50, 75, 42, 65, 58, 70];

  return (
    <div className="flex flex-col items-center justify-center h-full px-8 gap-4">
      {lineWidths.map((width, i) => (
        <motion.div
          key={i}
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: i * 0.06, duration: 0.3 }}
          className="relative overflow-hidden rounded-full"
          style={{ width: `${width}%` }}
        >
          <div className="h-4 rounded-full bg-white/[0.06]" />
          <motion.div
            className="absolute inset-0 rounded-full"
            style={{
              background:
                "linear-gradient(90deg, transparent 0%, rgba(255,255,255,0.08) 50%, transparent 100%)",
            }}
            animate={{ x: ["-100%", "100%"] }}
            transition={{
              duration: 1.8,
              repeat: Infinity,
              ease: "easeInOut",
              delay: i * 0.08,
            }}
          />
        </motion.div>
      ))}
    </div>
  );
};

// ─── No Lyrics Fallback (Spotify-style) ───
const NoLyricsView = ({ variant }: { variant: "desktop" | "mobile" }) => {
  return (
    <div
      className={cn(
        "flex items-center justify-center h-full",
        variant === "mobile" ? "px-8" : "px-12"
      )}
    >
      <motion.p
        initial={{ opacity: 0, y: 12 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{
          delay: 0.15,
          duration: 0.5,
          ease: [0.25, 0.46, 0.45, 0.94],
        }}
        className={cn(
          "text-left font-bold text-white/95 tracking-tight leading-snug select-none",
          variant === "mobile" ? "text-xl max-w-[270px]" : "text-[28px] max-w-[440px]"
        )}
      >
        Hmm. We don&apos;t know the lyrics
        <br />
        for this one.
      </motion.p>
    </div>
  );
};


// ─── Shared Plain / Unsynced Lyrics View ───
export const PlainLyricsView = ({
  text,
  variant,
  dominantColor,
}: {
  text: string;
  variant: "desktop" | "mobile";
  dominantColor?: string;
}) => {
  const lines = text.split("\n");

  return (
    <div
      className={cn(
        "h-full overflow-y-auto overscroll-contain scroll-smooth",
        variant === "mobile" ? "px-6 pt-8 pb-36" : "px-8 pt-20 pb-28"
      )}
    >
      <div
        className={cn(
          "mx-auto flex flex-col",
          variant === "mobile" ? "max-w-lg gap-3" : "max-w-2xl gap-4"
        )}
      >
        {lines.map((line, i) => {
          const trimmed = line.trim();
          if (!trimmed) return <div key={i} className="h-4" />;
          return (
            <motion.p
              key={i}
              initial={{ opacity: 0, y: 6 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: Math.min(i * 0.02, 0.4), duration: 0.3 }}
              style={{
                color: dominantColor
                  ? `color-mix(in oklch, ${dominantColor} 22%, #ffffff)`
                  : "rgba(255, 255, 255, 0.9)",
              }}
              className={cn(
                "text-left leading-[1.4] tracking-tight transition-colors duration-500",
                variant === "mobile"
                  ? "text-[21px] font-bold"
                  : "text-[26px] lg:text-[30px] font-bold"
              )}
            >
              {trimmed}
            </motion.p>
          );
        })}
      </div>
    </div>
  );
};

// ─── Unsynced Lyrics View ───
const UnsyncedLyricsView = ({
  variant,
  dominantColor,
}: {
  variant: "desktop" | "mobile";
  dominantColor?: string;
}) => {
  const { unsyncedLyrics, plainLyrics } = useLyricsStore();
  const text = unsyncedLyrics || plainLyrics;

  if (!text) return <NoLyricsView variant={variant} />;

  return (
    <PlainLyricsView
      text={text}
      variant={variant}
      dominantColor={dominantColor}
    />
  );
};

// ─── Main Container ───
const LyricsContainer = ({
  variant,
  onTapLyricsArea,
  className,
}: LyricsContainerProps) => {
  const { isLoading, hasLyrics, syncedLyrics, showUnsyncedMode } =
    useLyricsStore();
  const { currentSong } = usePlayerStore();

  const [showSyncButton, setShowSyncButton] = useState(false);
  const syncTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const handleUserScroll = useCallback(() => {
    if (syncedLyrics && syncedLyrics.length > 0 && !showUnsyncedMode) {
      setShowSyncButton(true);
      if (syncTimerRef.current) clearTimeout(syncTimerRef.current);
      syncTimerRef.current = setTimeout(() => {
        setShowSyncButton(false);
      }, 6000);
    }
  }, [syncedLyrics, showUnsyncedMode]);

  useEffect(() => {
    const handler = () => setShowSyncButton(false);
    window.addEventListener("lyrics-auto-scrolled", handler);
    return () => window.removeEventListener("lyrics-auto-scrolled", handler);
  }, []);

  useEffect(() => {
    setShowSyncButton(false);
  }, [currentSong?._id]);

  useEffect(() => {
    return () => {
      if (syncTimerRef.current) clearTimeout(syncTimerRef.current);
    };
  }, []);

  const handleClick = useCallback(() => {
    onTapLyricsArea?.();
  }, [onTapLyricsArea]);

  return (
    <div className={cn("relative flex-1 flex flex-col min-h-0 overflow-hidden", className)}>
      {/* Content — flex-1 + min-h-0 ensures proper height constraint for scrolling */}
      <div className="flex-1 min-h-0" onClick={variant === "mobile" ? handleClick : undefined}>
        <AnimatePresence mode="wait">
          {isLoading ? (
            <motion.div
              key="loading"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.2 }}
              className="h-full"
            >
              <LyricsLoadingSkeleton />
            </motion.div>
          ) : !hasLyrics ? (
            <motion.div
              key="no-lyrics"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.2 }}
              className="h-full"
            >
              <NoLyricsView variant={variant} />
            </motion.div>
          ) : showUnsyncedMode ? (
            <motion.div
              key="unsynced"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.2 }}
              className="h-full"
            >
              <UnsyncedLyricsView variant={variant} />
            </motion.div>
          ) : (
            <motion.div
              key="synced"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.2 }}
              className="h-full"
            >
              <LyricsView variant={variant} onUserScroll={handleUserScroll} />
            </motion.div>
          )}
        </AnimatePresence>
      </div>

      {/* Sync button */}
      <AnimatePresence>
        {showSyncButton && !showUnsyncedMode && (
          <motion.button
            initial={{ opacity: 0, y: 10, scale: 0.9 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 10, scale: 0.9 }}
            onClick={(e) => {
              e.stopPropagation();
              setShowSyncButton(false);
              window.dispatchEvent(new CustomEvent("lyrics-sync-to-current"));
            }}
            className={cn(
              "absolute left-1/2 -translate-x-1/2 z-20",
              "px-4 py-2 rounded-full bg-white/15 backdrop-blur-md",
              "border border-white/10 shadow-xl",
              "flex items-center gap-2 text-white/90",
              "transition-colors",
              variant === "mobile"
                ? "bottom-4 active:bg-white/25"
                : "bottom-6 hover:bg-white/25"
            )}
          >
            <LocateFixed className="w-4 h-4" />
            <span className="text-sm font-medium">Sync</span>
          </motion.button>
        )}
      </AnimatePresence>
    </div>
  );
};

export default LyricsContainer;