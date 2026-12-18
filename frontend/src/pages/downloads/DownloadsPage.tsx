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
} from "lucide-react";
import { SharpDownload } from "@/components/SharpIcons";
import { usePlayerStore } from "@/stores/usePlayerStore";
import { useMusicStore } from "@/stores/useMusicStore";
import { useAuth } from "@clerk/clerk-react";
import { CollectionPageShell, CollectionTrackList } from "@/components/CollectionPageShell";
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

  const { listDownloads, removeDownload } = useDownloads();
  const { initializeQueue, currentSong, isPlaying, togglePlay, isShuffle, toggleShuffle } = usePlayerStore();
  const { likedSongs, likeSong, unlikeSong } = useMusicStore();
  const { isSignedIn } = useAuth();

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
      toast.success("Removed from downloads");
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
      toast.success("Playing next");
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
      toast.success("Added to queue");
    }
  }, []);

  const toggleLike = async (song: any) => {
    if (!isSignedIn) {
      toast.error("Please sign in to Like Songs");
      return;
    }
    
    const liked = likedSongs.some((s: any) => s._id === song._id);
    try {
      if (liked) {
        await unlikeSong(song._id);
        toast.success("Removed from Liked Songs");
      } else {
        await likeSong(song._id, song);
        toast.success("Added to Liked Songs");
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

  // Sticky header scroll handling moved to CollectionPageShell

  return (
    <>
    <CollectionPageShell
      title="Downloads"
      typeLabel="Offline Library"
      colors={DOWNLOADS_COLORS}
      isPlaying={isPlayingDownloads}
      onPlayToggle={handlePlayAll}
      playDisabled={!hasDownloads}
      isShuffle={isShuffle}
      onShuffleToggle={toggleShuffle}
      cover={
        <div
          className="w-full h-full flex items-center justify-center"
          style={{ background: "linear-gradient(135deg, #475569, #1e293b)" }}
        >
          <SharpDownload size={76} className="text-white" />
        </div>
      }
      meta={
        <>
          <span className="font-semibold text-white/90">Available Offline</span>
          <span className="text-white/40">•</span>
          <span>{offlineSongs.length} {offlineSongs.length === 1 ? "song" : "songs"}</span>
        </>
      }
    >

      <CollectionTrackList
        songs={offlineSongs}
        currentSong={currentSong}
        isPlaying={isPlaying}
        onPlaySong={(song, idx) => handlePlayPause(song, idx)}
        formatTime={formatDuration}
        renderCoverBadge={() => (
          <div className="absolute -bottom-1 -right-1 w-4 h-4 bg-gradient-to-br from-slate-800 to-slate-700 rounded-full flex items-center justify-center border border-vibra-bg">
            <SharpDownload size={10} />
          </div>
        )}
        renderActions={(song) => (
          <div onClick={(e) => openOptionsMenu(song, e)}>
            <Button variant="ghost" size="icon" className="h-8 w-8 rounded-full hover:bg-white/10">
              {!isTouch ? (
                <MoreHorizontal className="h-4 w-4 text-vibra-secondary" />
              ) : (
                <MoreVertical className="h-4 w-4 text-vibra-secondary" />
              )}
            </Button>
          </div>
        )}
        emptyState={
          <div className="flex flex-col items-center justify-center py-20 text-zinc-500">
            <div className="w-20 h-20 rounded-xl bg-white/5 flex items-center justify-center mb-4">
              <Music className="w-10 h-10 text-zinc-500" />
            </div>
            <p className="font-medium text-lg text-zinc-300">No downloads yet</p>
            <p className="text-sm mt-2 text-zinc-500 text-center max-w-xs">
              Songs you download will be available offline here
            </p>
          </div>
        }
      />
        <MobileOverlaySpacer />
      </CollectionPageShell>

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
    </>
  );
};

export default DownloadsPage;