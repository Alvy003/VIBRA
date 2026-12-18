// src/pages/external/ExternalArtistPage.tsx
import { useEffect, useState, useRef, useCallback, useMemo } from "react";
import { SharpPlay } from "@/components/SharpIcons";
import { useParams, useNavigate } from "react-router-dom";
import { useStreamStore } from "@/stores/useStreamStore";
import { usePlayerStore } from "@/stores/usePlayerStore";
import { ChevronLeft, ChevronRight, User, Disc3, Users } from "lucide-react";
import { Song, ExternalSong, ExternalAlbum } from "@/types";
import { cn } from "@/lib/utils";
import { useImageColors } from "@/hooks/useImageColors";
import { MobileOverlaySpacer } from "@/components/MobileOverlaySpacer";
import SongOptions from "../album/components/SongOptions";
import SaveToLibraryButton from "@/components/SaveToLibraryButton";
import { useIsTouchDevice } from "@/hooks/useIsTouchDevice";
import { AnimatePresence, motion } from "framer-motion";
import toast from "react-hot-toast";
import { axiosInstance } from "@/lib/axios";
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

const HorizontalRail = ({
  children,
  className,
  isTouchDevice,
}: {
  children: React.ReactNode;
  className?: string;
  isTouchDevice: boolean;
}) => {
  const scrollRef = useRef<HTMLDivElement>(null);
  const [canScrollLeft, setCanScrollLeft] = useState(false);
  const [canScrollRight, setCanScrollRight] = useState(false);
  const [isHovered, setIsHovered] = useState(false);

  const checkScrollability = useCallback(() => {
    const el = scrollRef.current;
    if (!el) return;
    setCanScrollLeft(el.scrollLeft > 0);
    setCanScrollRight(el.scrollLeft < el.scrollWidth - el.clientWidth - 1);
  }, []);

  useEffect(() => {
    const el = scrollRef.current;
    if (!el) return;
    checkScrollability();
    el.addEventListener("scroll", checkScrollability, { passive: true });
    const ro = new ResizeObserver(checkScrollability);
    ro.observe(el);
    return () => {
      el.removeEventListener("scroll", checkScrollability);
      ro.disconnect();
    };
  }, [checkScrollability]);

  const scroll = (direction: "left" | "right") => {
    const el = scrollRef.current;
    if (!el) return;
    el.scrollBy({
      left: direction === "left" ? -el.clientWidth * 0.8 : el.clientWidth * 0.8,
      behavior: "smooth",
    });
  };

  return (
    <div
      className={cn("relative", className)}
      onMouseEnter={() => setIsHovered(true)}
      onMouseLeave={() => setIsHovered(false)}
    >
      <AnimatePresence>
        {!isTouchDevice && isHovered && canScrollLeft && (
          <motion.button
            initial={{ opacity: 0, scale: 0.9 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0, scale: 0.9 }}
            onClick={() => scroll("left")}
            className="absolute left-0 top-1/3 -translate-y-1/2 z-10 w-10 h-10 rounded-full bg-vibra-bg/90 hover:bg-zinc-800 flex items-center justify-center shadow-lg"
          >
            <ChevronLeft className="w-5 h-5 text-white" />
          </motion.button>
        )}
      </AnimatePresence>
      <AnimatePresence>
        {!isTouchDevice && isHovered && canScrollRight && (
          <motion.button
            initial={{ opacity: 0, scale: 0.9 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0, scale: 0.9 }}
            onClick={() => scroll("right")}
            className="absolute right-0 top-1/3 -translate-y-1/2 z-10 w-10 h-10 rounded-full bg-vibra-bg/90 hover:bg-zinc-800 flex items-center justify-center shadow-lg"
          >
            <ChevronRight className="w-5 h-5 text-white" />
          </motion.button>
        )}
      </AnimatePresence>
      <div
        ref={scrollRef}
        className="overflow-x-auto scrollbar-none scroll-smooth"
        style={{ scrollbarWidth: "none", msOverflowStyle: "none" }}
      >
        <div className="flex gap-4 pb-2">{children}</div>
      </div>
    </div>
  );
};

const MobileHorizontalScroll = ({ children }: { children: React.ReactNode }) => (
  <div
    className="overflow-x-auto scrollbar-none -mx-4 px-4"
    style={{ scrollbarWidth: "none", msOverflowStyle: "none", WebkitOverflowScrolling: "touch" }}
  >
    <div className="flex gap-4 pb-2 w-max">{children}</div>
  </div>
);

const ResponsiveRail = ({
  children,
  isTouchDevice,
}: {
  children: React.ReactNode;
  isTouchDevice: boolean;
}) => (
  <>
    <div className="md:hidden">
      <MobileHorizontalScroll>{children}</MobileHorizontalScroll>
    </div>
    <div className="hidden md:block">
      <HorizontalRail isTouchDevice={isTouchDevice}>{children}</HorizontalRail>
    </div>
  </>
);

const ArtistAlbumCard = ({
  album,
  onClick,
  isTouchDevice,
}: {
  album: ExternalAlbum;
  onClick: () => void;
  isTouchDevice: boolean;
}) => (
  <motion.div
    whileTap={{ scale: 0.98 }}
    className="group cursor-pointer w-[140px] sm:w-[150px] flex-shrink-0"
    onClick={onClick}
  >
    <div className="relative aspect-square rounded-lg overflow-hidden shadow-lg shadow-black/40 group-hover:shadow-xl transition-shadow mb-2 bg-zinc-800">
      {album.imageUrl ? (
        <img
          src={album.imageUrl}
          alt={album.title}
          className="w-full h-full object-cover"
          loading="lazy"
        />
      ) : (
        <div className="w-full h-full flex items-center justify-center bg-[#282828]">
          <Disc3 className="w-10 h-10 text-[#7f7f7f]" />
        </div>
      )}
      <div className="absolute inset-0 bg-gradient-to-t from-black/60 via-transparent to-transparent opacity-0 group-hover:opacity-100 transition-opacity" />
      {!isTouchDevice && (
        <div className="absolute bottom-2 right-2 opacity-0 group-hover:opacity-100 translate-y-2 group-hover:translate-y-0 transition-all">
          <div className="w-10 h-10 rounded-full bg-primary flex items-center justify-center shadow-xl">
            <SharpPlay className="w-5 h-5 text-black ml-0.5" fill="black" />
          </div>
        </div>
      )}
    </div>
    <div className="px-0.5 space-y-0.5">
      <h3 className="font-semibold text-xs text-white line-clamp-1">{album.title}</h3>
      {album.year && <p className="text-[11px] text-zinc-500">{album.year}</p>}
    </div>
  </motion.div>
);

const ExternalArtistPage = () => {
  const { source, id } = useParams<{ source: string; id: string }>();
  const navigate = useNavigate();
  const {
    currentExternalArtist: artist,
    isLoadingDetail,
    fetchExternalArtist,
    clearDetail,
  } = useStreamStore();
  const { currentSong, isPlaying, initializeQueue, togglePlay, isShuffle, toggleShuffle } = usePlayerStore();
  const { isCompact, showFullDetails } = useCollectionLayout();
  const isTouchDevice = useIsTouchDevice();

  const colors = useImageColors(artist?.imageUrl);

  useEffect(() => {
    if (source && id) fetchExternalArtist(source, id);
    return () => clearDetail();
  }, [source, id, fetchExternalArtist, clearDetail]);

  const topSongsAsSongType: Song[] = useMemo(() => {
    if (!artist?.topSongs) return [];
    return artist.topSongs.slice(0, 20).map((s: ExternalSong) => ({
      _id: s.externalId,
      title: s.title,
      artist: s.artist,
      duration: s.duration,
      imageUrl: s.imageUrl || artist.imageUrl || "",
      audioUrl: s.streamUrl || "",
      albumId: null,
      source: (source || "jiosaavn") as Song["source"],
      externalId: s.externalId,
      streamUrl: s.streamUrl,
      album: s.album,
    }));
  }, [artist, source]);

  const handlePlayTopSongs = useCallback(
    async (startIndex = 0) => {
      if (!artist?.topSongs?.length) return;

      const songs = [...topSongsAsSongType];
      const clicked = { ...songs[startIndex] };

      if (!clicked.audioUrl && clicked.externalId) {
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
    [artist, topSongsAsSongType, isShuffle, initializeQueue]
  );

  const handlePlayPause = useCallback(() => {
    if (!artist?.topSongs) return;
    const isCurrentArtistPlaying = artist.topSongs.some((s) => s.externalId === currentSong?._id);
    if (isCurrentArtistPlaying) togglePlay();
    else handlePlayTopSongs(0);
  }, [artist, currentSong, togglePlay, handlePlayTopSongs]);

  const isArtistPlaying = Boolean(
    artist?.topSongs?.some((s) => s.externalId === currentSong?._id) && isPlaying
  );

  const formatFollowers = (count: number) => {
    if (count >= 1_000_000) return `${(count / 1_000_000).toFixed(1)}M`;
    if (count >= 1_000) return `${(count / 1_000).toFixed(1)}K`;
    return count.toLocaleString();
  };

  if (isLoadingDetail) {
    return (
      <main className="h-full rounded-lg overflow-hidden bg-vibra-bg p-6">
        <div className={cn("flex flex-col items-center gap-4", showFullDetails && "md:flex-row md:items-end")}>
          <div className={cn("rounded-full bg-white/[0.06] animate-shimmer", isCompact ? "w-[160px] h-[160px]" : "w-[200px] h-[200px]")} />
          <div className="flex flex-col items-center md:items-start gap-3">
            <div className="h-10 w-48 rounded bg-white/[0.06] animate-shimmer" />
            <div className="h-4 w-32 rounded bg-white/[0.06] animate-shimmer" />
          </div>
        </div>
      </main>
    );
  }

  if (!artist) {
    return (
      <main className="h-full rounded-lg bg-gradient-to-b from-zinc-800 to-vibra-bg flex flex-col items-center justify-center gap-4">
        <User className="w-12 h-12 text-zinc-600" />
        <p className="text-zinc-400">Artist not found</p>
        <button onClick={() => navigate(-1)} className="text-sm text-primary hover:text-primary">
          Go back
        </button>
      </main>
    );
  }

  const hasTopSongs = (artist.topSongs?.length ?? 0) > 0;
  const hasAlbums = (artist.topAlbums?.length ?? 0) > 0;

  return (
    <CollectionPageShell
      title={artist.name}
      typeLabel="Artist"
      colors={colors}
      isPlaying={isArtistPlaying}
      onPlayToggle={hasTopSongs ? handlePlayPause : undefined}
      playDisabled={!hasTopSongs}
      isShuffle={isShuffle}
      onShuffleToggle={hasTopSongs ? toggleShuffle : undefined}
      extraActions={
        <SaveToLibraryButton
          itemData={{
            type: "artist",
            source: (source as "jiosaavn" | "youtube") || "jiosaavn",
            externalId: artist.externalId || `jiosaavn_artist_${id}`,
            title: artist.name,
            artist: "",
            description: artist.bio || "",
            imageUrl: artist.imageUrl || "",
            year: null,
            language: null,
            songCount: artist.topSongs?.length || 0,
          }}
          variant="follow"
        />
      }
      coverShape="circle"
      cover={
        artist.imageUrl ? (
          <img src={artist.imageUrl} alt={artist.name} className="w-full h-full object-cover" />
        ) : (
          <div className="w-full h-full bg-[#282828] flex items-center justify-center">
            <User className="w-16 h-16 text-[#7f7f7f]" />
          </div>
        )
      }
      subtitle={artist.bio || undefined}
      meta={
        <>
          {(artist.followerCount ?? 0) > 0 && (
            <span className="flex items-center gap-1">
              <Users className="w-3.5 h-3.5" />
              {formatFollowers(artist.followerCount!)} followers
            </span>
          )}
          {hasTopSongs && (
            <>
              {(artist.followerCount ?? 0) > 0 && <span className="text-white/40">•</span>}
              <span>{artist.topSongs!.length} popular songs</span>
            </>
          )}
          {hasAlbums && (
            <>
              <span className="text-white/40">•</span>
              <span>{artist.topAlbums!.length} albums</span>
            </>
          )}
        </>
      }
    >
      <div className="relative bg-vibra-bg space-y-8 pb-4">
        {hasTopSongs && (
          <section>
            <div className="px-4 sm:px-6 mb-2 pt-2">
              <h2 className={cn("font-bold text-white", isCompact ? "text-base" : "text-lg")}>
                Popular
              </h2>
            </div>
            <CollectionTrackList
              songs={topSongsAsSongType}
              currentSong={currentSong}
              isPlaying={isPlaying}
              onPlaySong={(_song, idx) => handlePlayTopSongs(idx)}
              formatTime={formatDuration}
              renderActions={(song) => <SongOptions song={song} />}
            />
          </section>
        )}

        {hasAlbums && (
          <section className={cn("pb-4", isCompact ? "px-4" : "px-4 sm:px-6")}>
            <h2 className={cn("font-bold text-white mb-3", isCompact ? "text-base" : "text-lg")}>
              Albums
            </h2>
            <ResponsiveRail isTouchDevice={isTouchDevice}>
              {artist.topAlbums!.map((album: ExternalAlbum) => (
                <ArtistAlbumCard
                  key={album.externalId}
                  album={album}
                  onClick={() => {
                    const albumId =
                      album._id || album.externalId.replace("jiosaavn_album_", "");
                    navigate(`/albums/external/jiosaavn/${albumId}`);
                  }}
                  isTouchDevice={isTouchDevice}
                />
              ))}
            </ResponsiveRail>
          </section>
        )}
      </div>
      <MobileOverlaySpacer />
    </CollectionPageShell>
  );
};

export default ExternalArtistPage;
