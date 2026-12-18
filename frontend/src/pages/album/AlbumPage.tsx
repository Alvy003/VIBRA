// src/pages/album/AlbumPage.tsx
import { Button } from "@/components/ui/button";
import {
  CollectionPageShell,
  CollectionTrackList,
  useCollectionLayout,
} from "@/components/CollectionPageShell";
import { useMusicStore } from "@/stores/useMusicStore";
import { usePlayerStore } from "@/stores/usePlayerStore";
import { Disc3, Pencil } from "lucide-react";
import { useEffect, useState, useMemo, useCallback } from "react";
import { useParams } from "react-router-dom";
import { MobileOverlaySpacer } from "@/components/MobileOverlaySpacer";
import { useImageColors } from "@/hooks/useImageColors";
import { cn } from "@/lib/utils";
import { useAuthStore } from "@/stores/useAuthStore";
import EditAlbumDialog from "@/components/EditAlbumDialog";
import { AlbumCover } from "./components/AlbumCover";
import { SongSkeletonRow } from "./components/SongSkeletonRow";
import SongOptions from "./components/SongOptions";

export const formatDuration = (seconds: number) => {
  const minutes = Math.floor(seconds / 60);
  const remainingSeconds = seconds % 60;
  return `${minutes}:${remainingSeconds.toString().padStart(2, "0")}`;
};

const AlbumPage = () => {
  const { albumId } = useParams();
  const { fetchAlbumById, currentAlbum, isLoading } = useMusicStore();
  const { currentSong, isPlaying, playAlbum, togglePlay, isShuffle, toggleShuffle } = usePlayerStore();
  const { isCompact, isMedium } = useCollectionLayout();
  const { isAdmin } = useAuthStore();
  const [editDialogOpen, setEditDialogOpen] = useState(false);

  const colorSourceImage = useMemo(() => {
    if (currentAlbum?.songs?.[0]?.imageUrl) {
      return currentAlbum.songs[0].imageUrl;
    }
    return currentAlbum?.imageUrl;
  }, [currentAlbum]);

  const colors = useImageColors(colorSourceImage);

  useEffect(() => {
    if (albumId) fetchAlbumById(albumId);
  }, [fetchAlbumById, albumId]);

  const handleShuffleToggle = useCallback(() => {
    toggleShuffle();
  }, [toggleShuffle]);

  const handlePlayAlbum = useCallback(() => {
    if (!currentAlbum) return;
    const isCurrentAlbumPlaying = currentAlbum.songs.some(
      (song) => song._id === currentSong?._id
    );
    if (isCurrentAlbumPlaying) {
      togglePlay();
    } else if (isShuffle) {
      const shuffledSongs = [...currentAlbum.songs];
      for (let i = shuffledSongs.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [shuffledSongs[i], shuffledSongs[j]] = [shuffledSongs[j], shuffledSongs[i]];
      }
      playAlbum(shuffledSongs, 0);
    } else {
      playAlbum(currentAlbum.songs, 0);
    }
  }, [currentAlbum, currentSong, isShuffle, playAlbum, togglePlay]);

  const handlePlaySong = useCallback((index: number) => {
    if (!currentAlbum) return;
    playAlbum(currentAlbum.songs, index);
  }, [currentAlbum, playAlbum]);

  const variant = isCompact ? "compact" : isMedium ? "medium" : "full";

  if (isLoading) {
    return (
      <main className="h-full rounded-lg overflow-hidden bg-vibra-bg">
        <div className="p-6 flex flex-col items-center gap-4 md:flex-row md:items-end">
          <div className={cn("rounded-lg bg-white/[0.06] animate-shimmer", isCompact ? "w-[180px] h-[180px]" : "w-[200px] h-[200px]")} />
          <div className="flex flex-col items-center md:items-start gap-3">
            <div className="h-3 w-16 rounded bg-white/[0.06] animate-shimmer" />
            <div className="h-10 w-48 rounded bg-white/[0.06] animate-shimmer" />
            <div className="h-4 w-32 rounded bg-white/[0.06] animate-shimmer" />
          </div>
        </div>
        <div className="px-6 pb-4 flex items-center gap-3 justify-center md:justify-start">
          <div className="w-12 h-12 rounded-full bg-white/[0.06] animate-shimmer" />
          <div className="w-14 h-14 rounded-full bg-white/[0.06] animate-shimmer" />
        </div>
        <div className="px-4">
          {Array.from({ length: 10 }).map((_, i) => (
            <SongSkeletonRow key={i} variant={variant} />
          ))}
        </div>
      </main>
    );
  }

  if (!currentAlbum) {
    return (
      <main className="h-full rounded-lg bg-gradient-to-b from-zinc-800 to-vibra-bg flex flex-col items-center justify-center gap-4">
        <Disc3 className="w-12 h-12 text-zinc-600" />
        <p className="text-zinc-400">Album not found</p>
      </main>
    );
  }

  const isAlbumPlaying = currentAlbum.songs.some((song) => song._id === currentSong?._id) && isPlaying;

  return (
    <CollectionPageShell
      title={currentAlbum.title}
      typeLabel="Album"
      colors={colors}
      isPlaying={isAlbumPlaying}
      onPlayToggle={handlePlayAlbum}
      playDisabled={currentAlbum.songs.length === 0}
      isShuffle={isShuffle}
      onShuffleToggle={handleShuffleToggle}
      extraActions={
        isAdmin ? (
          <Button
            variant="ghost"
            size="icon"
            onClick={() => setEditDialogOpen(true)}
            className="rounded-full transition-all duration-300 ease-out text-vibra-secondary hover:text-white hover:scale-105 active:scale-95 hover:bg-transparent w-10 h-10"
          >
            <Pencil className="transition-colors h-5 w-5" />
          </Button>
        ) : undefined
      }
      cover={<AlbumCover songs={currentAlbum.songs} imageUrl={currentAlbum.imageUrl} />}
      meta={
        <>
          <span className="font-semibold text-white/90">{currentAlbum.artist}</span>
          <span className="text-white/40">•</span>
          <span>{currentAlbum.releaseYear}</span>
          <span className="text-white/40">•</span>
          <span>{currentAlbum.songs.length} songs</span>
          <span className="text-white/40">•</span>
          <span>By Vibra</span>
        </>
      }
    >
      <CollectionTrackList
        songs={currentAlbum.songs}
        currentSong={currentSong}
        isPlaying={isPlaying}
        onPlaySong={(_song, idx) => handlePlaySong(idx)}
        formatTime={formatDuration}
        renderActions={(song) => <SongOptions song={song} />}
      />
      <MobileOverlaySpacer />

      {isAdmin && (
        <EditAlbumDialog
          isOpen={editDialogOpen}
          onClose={() => setEditDialogOpen(false)}
          album={currentAlbum}
        />
      )}
    </CollectionPageShell>
  );
};

export default AlbumPage;
