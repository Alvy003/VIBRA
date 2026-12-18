// src/pages/external/ExternalPlaylistPage.tsx
import { useEffect, useCallback, useMemo } from "react";
import { useParams, useNavigate } from "react-router-dom";
import { useStreamStore } from "@/stores/useStreamStore";
import { usePlayerStore } from "@/stores/usePlayerStore";
import { Music, Clock, ListMusic, Users } from "lucide-react";
import { Song, ExternalSong } from "@/types";
import { cn } from "@/lib/utils";
import { useImageColors } from "@/hooks/useImageColors";
import { MobileOverlaySpacer } from "@/components/MobileOverlaySpacer";
import SongOptions from "../album/components/SongOptions";
import toast from "react-hot-toast";
import { axiosInstance } from "@/lib/axios";
import SaveToLibraryButton from "@/components/SaveToLibraryButton";
import {
  CollectionPageShell,
  CollectionTrackList,
  useCollectionLayout,
} from "@/components/CollectionPageShell";

const formatDuration = (seconds: number) => {
  if (!seconds) return "—";
  const mins = Math.floor(seconds / 60);
  const secs = Math.floor(seconds % 60);
  return `${mins}:${secs.toString().padStart(2, "0")}`;
};

const ExternalPlaylistPage = () => {
  const { source, id } = useParams<{ source: string; id: string }>();
  const navigate = useNavigate();
  const {
    currentExternalPlaylist: playlist,
    isLoadingDetail,
    fetchExternalPlaylist,
    clearDetail,
  } = useStreamStore();
  const { currentSong, isPlaying, initializeQueue, togglePlay, isShuffle, toggleShuffle } = usePlayerStore();
  const { isCompact, showFullDetails } = useCollectionLayout();

  const colors = useImageColors(playlist?.imageUrl);

  useEffect(() => {
    if (source && id) fetchExternalPlaylist(source, id);
    return () => clearDetail();
  }, [source, id, fetchExternalPlaylist, clearDetail]);

  const allSongsAsSongType: Song[] = useMemo(() => {
    if (!playlist?.songs) return [];
    return playlist.songs.map((s: ExternalSong) => ({
      _id: s.externalId,
      title: s.title,
      artist: s.artist,
      duration: s.duration,
      imageUrl: s.imageUrl || playlist.imageUrl || "",
      audioUrl: s.streamUrl || "",
      albumId: null,
      source: (source || "jiosaavn") as Song["source"],
      externalId: s.externalId,
      streamUrl: s.streamUrl,
      album: "",
    }));
  }, [playlist, source]);

  const handlePlayAll = useCallback(
    async (startIndex = 0) => {
      if (!playlist?.songs?.length) return;

      const songs = [...allSongsAsSongType];
      const clicked = { ...songs[startIndex] };

      if (clicked.source === "jiosaavn" && !clicked.audioUrl && clicked.externalId) {
        toast.loading("Loading...", { id: "stream-loading" });
        try {
          const cleanId = clicked.externalId.replace("jiosaavn_", "");
          const res = await axiosInstance.get(`/stream/stream-url/jiosaavn/${cleanId}`);
          if (res.data?.url) {
            clicked.audioUrl = res.data.url;
            clicked.streamUrl = res.data.url;
          }
        } catch {
          toast.dismiss("stream-loading");
          toast.error("Failed to load");
          return;
        }
        toast.dismiss("stream-loading");
      }

      if (!clicked.audioUrl && clicked.streamUrl) clicked.audioUrl = clicked.streamUrl;
      songs[startIndex] = clicked;

      const queue = songs.map((s) => (s.streamUrl ? { ...s, audioUrl: s.streamUrl } : s));

      if (isShuffle) {
        const shuffled = [...queue];
        const clickedSong = shuffled.splice(startIndex, 1)[0];
        for (let i = shuffled.length - 1; i > 0; i--) {
          const j = Math.floor(Math.random() * (i + 1));
          [shuffled[i], shuffled[j]] = [shuffled[j], shuffled[i]];
        }
        shuffled.unshift(clickedSong);
        initializeQueue(shuffled, 0, true);
      } else {
        initializeQueue(queue, startIndex, true);
      }
    },
    [playlist, allSongsAsSongType, isShuffle, initializeQueue]
  );

  const handlePlayPause = useCallback(() => {
    if (!playlist?.songs) return;
    const isCurrentPlaylistPlaying = playlist.songs.some((s) => s.externalId === currentSong?._id);
    if (isCurrentPlaylistPlaying) togglePlay();
    else handlePlayAll(0);
  }, [playlist, currentSong, togglePlay, handlePlayAll]);

  const isPlaylistPlaying = Boolean(
    playlist?.songs?.some((s) => s.externalId === currentSong?._id) && isPlaying
  );

  const totalDuration =
    playlist?.songs?.reduce((acc: number, s: ExternalSong) => acc + (s.duration || 0), 0) || 0;

  if (isLoadingDetail) {
    return (
      <main className="h-full rounded-lg overflow-hidden bg-vibra-bg p-6">
        <div className={cn("flex flex-col items-center gap-4", showFullDetails && "md:flex-row md:items-end")}>
          <div className={cn("rounded-lg bg-white/[0.06] animate-shimmer", isCompact ? "w-[180px] h-[180px]" : "w-[200px] h-[200px]")} />
          <div className="flex flex-col items-center md:items-start gap-3">
            <div className="h-3 w-16 rounded bg-white/[0.06] animate-shimmer" />
            <div className="h-10 w-48 rounded bg-white/[0.06] animate-shimmer" />
            <div className="h-4 w-56 rounded bg-white/[0.06] animate-shimmer" />
          </div>
        </div>
      </main>
    );
  }

  if (!playlist) {
    return (
      <main className="h-full rounded-lg bg-gradient-to-b from-zinc-800 to-vibra-bg flex flex-col items-center justify-center gap-4">
        <ListMusic className="w-12 h-12 text-zinc-600" />
        <p className="text-zinc-400">Playlist not found</p>
        <button onClick={() => navigate(-1)} className="text-sm text-primary hover:text-primary">
          Go back
        </button>
      </main>
    );
  }

  return (
    <CollectionPageShell
      title={playlist.title}
      typeLabel="Playlist"
      colors={colors}
      isPlaying={isPlaylistPlaying}
      onPlayToggle={handlePlayPause}
      playDisabled={!playlist.songs?.length}
      isShuffle={isShuffle}
      onShuffleToggle={toggleShuffle}
      extraActions={
        <SaveToLibraryButton
          itemData={{
            type: "playlist",
            source: (source as "jiosaavn" | "youtube") || "jiosaavn",
            externalId: playlist.externalId || `jiosaavn_playlist_${id}`,
            title: playlist.title,
            artist: "",
            description: playlist.description || "",
            imageUrl: playlist.imageUrl || "",
            year: null,
            language: null,
            songCount: playlist.songCount || playlist.songs?.length || 0,
          }}
          variant="button"
          size={isCompact ? "md" : "lg"}
        />
      }
      cover={
        playlist.imageUrl ? (
          <img src={playlist.imageUrl} alt={playlist.title} className="w-full h-full object-cover" />
        ) : (
          <div className="w-full h-full bg-[#282828] flex items-center justify-center">
            <ListMusic className="w-16 h-16 text-[#7f7f7f]" />
          </div>
        )
      }
      subtitle={playlist.description || undefined}
      meta={
        <>
          <span>{playlist.songCount || playlist.songs?.length || 0} songs</span>
          {totalDuration > 0 && (
            <>
              <span className="text-white/40">•</span>
              <span className="flex items-center gap-1">
                <Clock className="w-3 h-3" />
                {Math.floor(totalDuration / 60)} min
              </span>
            </>
          )}
          {playlist.followerCount && playlist.followerCount > 0 && (
            <>
              <span className="text-white/40">•</span>
              <span className="flex items-center gap-1">
                <Users className="w-3 h-3" />
                {playlist.followerCount.toLocaleString()} followers
              </span>
            </>
          )}
        </>
      }
    >
      <CollectionTrackList
        songs={allSongsAsSongType}
        currentSong={currentSong}
        isPlaying={isPlaying}
        onPlaySong={(_song, idx) => handlePlayAll(idx)}
        formatTime={formatDuration}
        renderActions={(song) => <SongOptions song={song} />}
        emptyState={
          <div className="text-center py-16 text-zinc-500">
            <Music className="w-8 h-8 mx-auto mb-2 text-zinc-600" />
            <p className="text-sm">No songs available</p>
          </div>
        }
      />
      <MobileOverlaySpacer />
    </CollectionPageShell>
  );
};

export default ExternalPlaylistPage;
