// src/pages/playlist/PlaylistPage.tsx
import { Button } from "@/components/ui/button";
import { CollectionPageShell, CollectionTrackList } from "@/components/CollectionPageShell";
import { usePlaylistStore } from "@/stores/usePlaylistStore";
import { usePlayerStore } from "@/stores/usePlayerStore";
import { Pencil, ListMusic, Loader } from "lucide-react";
import { useEffect, useState, useMemo, useCallback } from "react";
import { useParams, useNavigate } from "react-router-dom";
import { formatDuration } from "@/pages/album/AlbumPage";
import { useUser } from "@clerk/clerk-react";
import SongOptions from "@/pages/album/components/SongOptions";
import { Song } from "@/types";
import EditPlaylistDialog from "@/components/EditPlaylistDialog";
import { MobileOverlaySpacer } from "@/components/MobileOverlaySpacer";
import { useImageColors } from "@/hooks/useImageColors";
import { cn } from "@/lib/utils";

const PlaylistCover = ({ songs, imageUrl, className }: { songs: Song[]; imageUrl?: string; className?: string }) => {
  if (imageUrl) {
    return <img src={imageUrl} loading="lazy" alt="Playlist" className={cn("w-full h-full object-cover rounded-lg", className)} />;
  }

  const covers = songs.slice(0, 4).map((s) => s.imageUrl);

  if (covers.length === 0) {
    return (
      <div className={cn("w-full h-full bg-[#282828] flex items-center justify-center rounded-lg", className)}>
        <ListMusic className="w-16 h-16 text-[#7f7f7f]" />
      </div>
    );
  }

  if (covers.length < 4) {
    return <img src={covers[0]} loading="lazy" alt="Playlist" className={cn("w-full h-full object-cover rounded-lg", className)} />;
  }

  return (
    <div className={cn("w-full h-full grid grid-cols-2 grid-rows-2 gap-0.5 rounded-lg overflow-hidden", className)}>
      {covers.map((cover, i) => (
        <img key={i} src={cover} loading="lazy" alt="" className="w-full h-full object-cover" />
      ))}
    </div>
  );
};

const PlaylistPage = () => {
  const { id } = useParams();
  const navigate = useNavigate();
  const { user } = useUser();
  const [editDialogOpen, setEditDialogOpen] = useState(false);

  const { fetchPlaylistById, currentPlaylist, isLoading } = usePlaylistStore();
  const { currentSong, isPlaying, playAlbum, togglePlay, isShuffle, toggleShuffle } = usePlayerStore();

  const colorSourceImage = useMemo(() => {
    if (currentPlaylist?.imageUrl) return currentPlaylist.imageUrl;
    if (currentPlaylist?.songs?.[0]?.imageUrl) return currentPlaylist.songs[0].imageUrl;
    return undefined;
  }, [currentPlaylist]);

  const colors = useImageColors(colorSourceImage);

  useEffect(() => {
    if (id) fetchPlaylistById(id);
  }, [fetchPlaylistById, id]);

  const handleShuffleToggle = useCallback(() => {
    toggleShuffle();
  }, [toggleShuffle]);

  const handlePlayPlaylist = useCallback(() => {
    if (!currentPlaylist || currentPlaylist.songs.length === 0) return;
    const isCurrentPlaylistPlaying = currentPlaylist.songs.some((song) => song._id === currentSong?._id);
    if (isCurrentPlaylistPlaying) togglePlay();
    else if (isShuffle) {
      const shuffledSongs = [...currentPlaylist.songs];
      for (let i = shuffledSongs.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [shuffledSongs[i], shuffledSongs[j]] = [shuffledSongs[j], shuffledSongs[i]];
      }
      playAlbum(shuffledSongs, 0);
    } else {
      playAlbum(currentPlaylist.songs, 0);
    }
  }, [currentPlaylist, currentSong, togglePlay, isShuffle, playAlbum]);

  const handlePlaySong = useCallback((index: number) => {
    if (!currentPlaylist) return;
    playAlbum(currentPlaylist.songs, index);
  }, [currentPlaylist, playAlbum]);

  if (isLoading) {
    return (
      <div className="flex items-center justify-center h-full text-primary bg-vibra-bg">
        <Loader className="w-5 h-5 animate-spin" />
      </div>
    );
  }

  if (!currentPlaylist) {
    return (
      <div className="flex items-center justify-center h-full text-zinc-500">
        Playlist not found
      </div>
    );
  }

  const isOwner = user?.id === currentPlaylist.userId;
  const isPlaylistPlaying = currentPlaylist.songs.some((song) => song._id === currentSong?._id) && isPlaying;

  const playlistColors =
    !currentPlaylist?.imageUrl && (!currentPlaylist?.songs || currentPlaylist.songs.length === 0)
      ? { primary: "#525252", secondary: "#2a2a2a" }
      : colors;

  return (
    <CollectionPageShell
      title={currentPlaylist.name}
      typeLabel="Playlist"
      colors={playlistColors}
      isPlaying={isPlaylistPlaying}
      onPlayToggle={handlePlayPlaylist}
      playDisabled={currentPlaylist.songs.length === 0}
      isShuffle={isShuffle}
      onShuffleToggle={handleShuffleToggle}
      extraActions={
        isOwner ? (
          <Button
            variant="ghost"
            size="icon"
            onClick={() => setEditDialogOpen(true)}
            className="rounded-full text-vibra-secondary hover:text-white hover:bg-transparent hover:scale-105 active:scale-95 transition-all duration-300 w-10 h-10"
          >
            <Pencil className="transition-colors h-5 w-5" />
          </Button>
        ) : undefined
      }
      cover={
        <PlaylistCover songs={currentPlaylist.songs} imageUrl={currentPlaylist.imageUrl} />
      }
      subtitle={currentPlaylist.description || undefined}
      meta={
        <>
          <span className="font-semibold text-white/90">{isOwner ? "You" : "User"}</span>
          <span className="text-white/40">•</span>
          <span>{currentPlaylist.songs.length} songs</span>
        </>
      }
    >
      <CollectionTrackList
        songs={currentPlaylist.songs}
        currentSong={currentSong}
        isPlaying={isPlaying}
        onPlaySong={(_song, index) => handlePlaySong(index)}
        formatTime={formatDuration}
        renderActions={(song) => <SongOptions song={song} />}
        emptyState={
          <div className="text-center text-zinc-500 py-16">
            <ListMusic className="w-16 h-16 mx-auto mb-4 opacity-40" />
            <p className="text-lg font-medium">This playlist is empty</p>
            <p className="text-sm mt-2 text-zinc-600">Add songs using the menu on any song</p>
          </div>
        }
      />
      <MobileOverlaySpacer />

      {currentPlaylist && (
        <EditPlaylistDialog
          isOpen={editDialogOpen}
          onClose={() => setEditDialogOpen(false)}
          playlist={currentPlaylist}
          onDelete={() => navigate("/")}
        />
      )}
    </CollectionPageShell>
  );
};

export default PlaylistPage;
