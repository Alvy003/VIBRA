// src/pages/favorites/FavoritesPage.tsx
import { useUser } from "@clerk/clerk-react";
import { Heart } from "lucide-react";
import Colors from "@/constants/Colors";
import { useEffect, useCallback, useMemo } from "react";
import { CollectionPageShell, CollectionTrackList } from "@/components/CollectionPageShell";
import { MobileOverlaySpacer } from "@/components/MobileOverlaySpacer";
import SongOptions from "@/pages/album/components/SongOptions";
import { useMusicStore } from "@/stores/useMusicStore";
import { usePlayerStore } from "@/stores/usePlayerStore";
import { formatDuration } from "@/pages/album/AlbumPage";
import { axiosInstance } from "@/lib/axios";

const FAVORITES_COLORS = {
  primary: "#6335d4",
  secondary: "#2c165c",
};

const FavoritesPage = () => {
  const { isSignedIn, isLoaded, user } = useUser();
  const { likedSongs: rawLikedSongs, fetchLikedSongs } = useMusicStore();
  const likedSongs = useMemo(
    () => rawLikedSongs.filter((s: any) => s.externalId?.startsWith("jiosaavn_")),
    [rawLikedSongs]
  );
  const { currentSong, isPlaying, playAlbum, togglePlay, isShuffle, toggleShuffle } = usePlayerStore();

  useEffect(() => {
    if (isLoaded && isSignedIn) {
      fetchLikedSongs();
    }
  }, [isLoaded, isSignedIn, fetchLikedSongs]);

  const handleShuffleToggle = useCallback(() => {
    toggleShuffle();
  }, [toggleShuffle]);

  const hasFavourites = likedSongs && likedSongs.length > 0;
  const isPlayingFavorites = likedSongs?.some((song) => {
    const id = song._id || (song as any).externalId;
    const currentId = currentSong?._id || (currentSong as any)?.externalId;
    return id === currentId && isPlaying;
  });

  const handlePlayAll = useCallback(() => {
    if (!hasFavourites) return;
    const isCurrentlyPlayingFavorites = likedSongs.some((song) => {
      const id = song._id || (song as any).externalId;
      const currentId = currentSong?._id || (currentSong as any)?.externalId;
      return id === currentId;
    });

    if (isCurrentlyPlayingFavorites) {
      togglePlay();
    } else if (isShuffle) {
      const shuffledSongs = [...likedSongs];
      for (let i = shuffledSongs.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [shuffledSongs[i], shuffledSongs[j]] = [shuffledSongs[j], shuffledSongs[i]];
      }
      playAlbum(shuffledSongs, 0);
    } else {
      playAlbum(likedSongs, 0);
    }
  }, [hasFavourites, likedSongs, currentSong, togglePlay, isShuffle, playAlbum]);

  const handlePlaySong = async (_song: any, index: number) => {
    const song = likedSongs[index];
    if (!song) return;

    const songId = song._id || (song as any).externalId;
    const currentId = currentSong?._id || (currentSong as any)?.externalId;

    if (currentId === songId) {
      togglePlay();
    } else {
      if ((song as any).source === "youtube" || song.externalId?.startsWith("yt_")) {
        const videoId = song.externalId?.replace("yt_", "") || song._id;
        try {
          const { data } = await axiosInstance.get(`/youtube/stream/${videoId}`);
          if (data?.streamUrl) {
            const updatedSongs = likedSongs.map((s, idx) =>
              idx === index ? { ...s, audioUrl: data.streamUrl } : s
            );
            playAlbum(updatedSongs, index);
            return;
          }
        } catch (err) {
          console.error("Failed to fetch YouTube stream:", err);
        }
      }
      playAlbum(likedSongs, index);
    }
  };

  return (
    <CollectionPageShell
      title="Liked Songs"
      typeLabel="Playlist"
      colors={FAVORITES_COLORS}
      isPlaying={isPlayingFavorites}
      onPlayToggle={handlePlayAll}
      playDisabled={!hasFavourites}
      isShuffle={isShuffle}
      onShuffleToggle={handleShuffleToggle}
      cover={
        <div
          className="w-full h-full flex items-center justify-center"
          style={{ background: `linear-gradient(135deg, ${Colors.primaryDark}, ${Colors.accent})` }}
        >
          <Heart className="w-20 h-20 text-white" fill="white" />
        </div>
      }
      meta={
        <>
          <span className="font-semibold text-white/90">{user?.fullName || "You"}</span>
          <span className="text-white/40">•</span>
          <span>{likedSongs?.length || 0} songs</span>
        </>
      }
    >
      <CollectionTrackList
        songs={likedSongs}
        currentSong={currentSong}
        isPlaying={isPlaying}
        onPlaySong={handlePlaySong}
        formatTime={formatDuration}
        renderActions={(song) => <SongOptions song={song} />}
        emptyState={
          <div className="flex flex-col items-center justify-center py-20 text-zinc-500">
            <div className="w-20 h-20 rounded-xl bg-gradient-to-br from-primary/20 to-primary/20 flex items-center justify-center mb-4">
              <Heart className="w-10 h-10 text-primary/50" />
            </div>
            <p className="font-medium text-lg text-zinc-300">Songs you like will appear here</p>
            <p className="text-sm mt-2 text-zinc-500">Save songs by tapping the heart icon</p>
          </div>
        }
      />
      <MobileOverlaySpacer />
    </CollectionPageShell>
  );
};

export default FavoritesPage;
