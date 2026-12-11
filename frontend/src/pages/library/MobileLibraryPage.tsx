// src/pages/library/MobileLibraryPage.tsx
import { ScrollArea } from "@/components/ui/scroll-area";
import { useMusicStore } from "@/stores/useMusicStore";
import { usePlaylistStore } from "@/stores/usePlaylistStore";
import { SignedIn, SignedOut, useUser } from "@clerk/clerk-react";
import { useEffect, useState, useRef, useMemo } from "react";
import { Link } from "react-router-dom";
import { Heart, ListMusic, Disc3, Library, Clock, Search, X, User as UserIcon, ListFilter } from "lucide-react";
import { SharpDownload } from "@/components/SharpIcons";
import Colors from "@/constants/Colors";
import { keys } from "idb-keyval";
import { cn } from "@/lib/utils";
import { CreatePlaylistDialog } from "@/components/CreatePlaylistDialog";
import { AnimatePresence, motion } from "framer-motion";
import { Song } from "@/types";
import Topbar from "@/components/Topbar";
import { MobileOverlaySpacer } from "@/components/MobileOverlaySpacer";
import MobileSubHeader from "@/components/MobileSubHeader";
import MobileLibraryPageSkeleton from "./components/MobileLibraryPageSkeleton";
import { useSavedItemsStore } from "@/stores/useSavedItemsStore";
import { useNavigate } from "react-router-dom";


type LibraryFilter = "all" | "playlists" | "albums" | "artists" | "downloads";
type SubFilter = "by-you" | "by-vibra" | null;
type SortBy = "recents" | "name" | "artist";

// Filter Chip Component
const FilterChip = ({
  label,
  isActive,
  onClick,
  count,
}: {
  label: string;
  isActive: boolean;
  onClick: () => void;
  count?: number;
}) => (
  <button
    onClick={onClick}
    className={cn(
      "px-4 py-2 text-sm font-medium rounded-full transition-colors whitespace-nowrap",
      "flex items-center gap-1.5",
      isActive
        ? "bg-white text-black"
        : "bg-zinc-800 text-zinc-300 active:bg-zinc-700"
    )}
  >
    {label}
    {count !== undefined && count > 0 && (
      <span
        className={cn(
          "text-xs px-1.5 py-0.5 rounded-full min-w-[20px] text-center",
          isActive ? "bg-black/10 text-black/70" : "bg-zinc-700 text-vibra-secondary"
        )}
      >
        {count}
      </span>
    )}
  </button>
);

// Mosaic Thumbnail Component
const MosaicThumbnail = ({
  previewImages,
  songs,
  imageUrl,
  name,
  type,
}: {
  previewImages?: string[];
  songs?: Song[];
  imageUrl?: string | null;
  name: string;
  type: "playlist" | "album";
}) => {
  const Icon = type === "playlist" ? ListMusic : Disc3;

  if (imageUrl) {
    return (
      <div className="size-12 rounded-md overflow-hidden bg-zinc-800">
        <img src={imageUrl} alt={name} loading="lazy" className="w-full h-full object-cover" />
      </div>
    );
  }

  const covers =
    previewImages?.length
      ? previewImages.slice(0, 4)
      : (songs || []).map((s) => s.imageUrl).filter(Boolean).slice(0, 4);

  if (covers.length === 0) {
    const gradientClass =
      type === "playlist"
        ? "from-primary/30 to-fuchsia-600/30"
        : "from-primary/30 to-primary/30";

    return (
      <div
        className={cn(
          "size-12 rounded-md flex items-center justify-center bg-gradient-to-br",
          gradientClass
        )}
      >
        <Icon className="size-6 text-primary/70" />
      </div>
    );
  }

  if (covers.length < 4) {
    return (
      <div className="size-12 rounded-md overflow-hidden bg-zinc-800">
        <img
          src={covers[0]}
          alt={name}
          loading="lazy"
          className="w-full h-full object-cover"
        />
      </div>
    );
  }

  return (
    <div className="size-12 rounded-md overflow-hidden bg-zinc-800">
      <div className="w-full h-full grid grid-cols-2 grid-rows-2 gap-0.5 bg-zinc-800">
        {covers.slice(0, 4).map((cover, i) => (
          <img key={i} src={cover} alt="" loading="lazy" className="w-full h-full object-cover" />
        ))}
      </div>
    </div>
  );
};

// Empty State Component
const EmptyState = ({
  icon: Icon,
  title,
  description,
  actionLabel,
  actionLink,
}: {
  icon: typeof ListMusic;
  title: string;
  description: string;
  actionLabel?: string;
  actionLink?: string;
}) => (
  <div className="flex flex-col items-center justify-center py-12 px-6 text-center">
    <div className="relative bg-zinc-800/50 rounded-full mb-1 p-4">
      <Icon className="size-7 text-vibra-secondary" />
    </div>
    <h3 className="text-lg font-medium mb-1 text-zinc-300">{title}</h3>
    <p className="text-xs text-vibra-muted leading-relaxed">{description}</p>
    {actionLabel && actionLink && (
      <Link
        to={actionLink}
        className="px-4 py-2 bg-white text-black text-sm font-medium rounded-full active:bg-zinc-200 transition-colors"
      >
        {actionLabel}
      </Link>
    )}
  </div>
);

const MobileLibraryPage = () => {
  const {
    albums,
    fetchAlbums,
    likedSongs,
    fetchLikedSongs,
    isLoading: isAlbumLoading,
  } = useMusicStore();
  const {
    playlists,
    fetchUserPlaylists,
    isLoading: isPlaylistLoading,
  } = usePlaylistStore();
  const { isSignedIn, isLoaded } = useUser();
  const [libraryFilter, setLibraryFilter] = useState<LibraryFilter>("all");
  const [subFilter, setSubFilter] = useState<SubFilter>(null);
  const [sortBy, setSortBy] = useState<SortBy>("recents");
  const [isSearchOpen, setIsSearchOpen] = useState(false);
  const [librarySearchQuery, setLibrarySearchQuery] = useState("");
  const [downloadedCount, setDownloadedCount] = useState(0);
  const { savedItems, fetchSavedItems } = useSavedItemsStore();
  const navigate = useNavigate();

  useEffect(() => {
    if (isLoaded && isSignedIn) {
      fetchUserPlaylists();
      fetchLikedSongs();
      fetchSavedItems(); // ADD THIS
    }
  }, [fetchUserPlaylists, fetchLikedSongs, isLoaded, isSignedIn, fetchSavedItems]);

  useEffect(() => {
    const checkDownloads = async () => {
      try {
        const allKeys = await keys();
        const songKeys = allKeys.filter((k) => typeof k === "string" && k.startsWith("song-"));
        setDownloadedCount(songKeys.length);
      } catch {
        setDownloadedCount(0);
      }
    };
    checkDownloads();
  }, []);

  // Split saved items by type
const savedAlbums = savedItems.filter((i) => i.type === "album");
const savedPlaylists = savedItems.filter((i) => i.type === "playlist");
const savedArtists = savedItems.filter((i) => (i.type as string) === "artist");

  const hasPlaylists = isSignedIn && (playlists.length > 0 || savedPlaylists.length > 0 || likedSongs.length > 0);
  const hasAlbums = isSignedIn && savedAlbums.length > 0;
  const hasArtists = isSignedIn && savedArtists.length > 0;
  const hasDownloads = downloadedCount > 0;

  const q = librarySearchQuery.trim().toLowerCase();
  const matchesQuery = (text?: string | null) => !q || (text || "").toLowerCase().includes(q);

  const sortByFn = <T extends { name?: string; title?: string; artist?: string }>(list: T[]) => {
    if (sortBy === "recents") return list;
    return [...list].sort((a, b) => {
      if (sortBy === "name") {
        return (a.title || a.name || "").localeCompare(b.title || b.name || "");
      }
      return (a.artist || "").localeCompare(b.artist || "");
    });
  };

  const filteredUserPlaylists = useMemo(
    () => sortByFn(subFilter === "by-vibra" ? [] : playlists.filter((p) => matchesQuery(p.name))),
    [playlists, subFilter, q, sortBy]
  );
  const filteredSavedPlaylists = useMemo(
    () => sortByFn(subFilter === "by-you" ? [] : savedPlaylists.filter((i) => matchesQuery(i.title))),
    [savedPlaylists, subFilter, q, sortBy]
  );
  const filteredSavedAlbums = useMemo(
    () => sortByFn(savedAlbums.filter((i) => matchesQuery(i.title) || matchesQuery(i.artist))),
    [savedAlbums, q, sortBy]
  );
  const filteredSavedArtists = useMemo(
    () => sortByFn(savedArtists.filter((i) => matchesQuery(i.title))),
    [savedArtists, q, sortBy]
  );

  // Track if we've done the initial load
  const hasInitiallyLoadedRef = useRef(false);
  const [showSkeleton, setShowSkeleton] = useState(
    !hasInitiallyLoadedRef.current
  );

  useEffect(() => {
    fetchAlbums();
  }, [fetchAlbums]);

  useEffect(() => {
    if (isLoaded && isSignedIn) {
      fetchUserPlaylists();
      fetchLikedSongs();
    }
  }, [fetchUserPlaylists, fetchLikedSongs, isLoaded, isSignedIn]);

  // Only show skeleton on first load, not on subsequent visits
  useEffect(() => {
    if (isLoaded && !isPlaylistLoading && !isAlbumLoading) {
      hasInitiallyLoadedRef.current = true;
      setShowSkeleton(false);
    }
  }, [isLoaded, isPlaylistLoading, isAlbumLoading]);

  const showPlaylistsSection =
    libraryFilter === "playlists" ||
    (libraryFilter === "all" && (playlists.length > 0 || isSignedIn));

  const showAlbumsSection =
    libraryFilter === "albums" || (libraryFilter === "all" && savedAlbums.length > 0);

  const showArtistsSection =
    libraryFilter === "artists" || (libraryFilter === "all" && savedArtists.length > 0);

  const showDownloadsSection =
    (libraryFilter === "downloads" || libraryFilter === "all") && hasDownloads && matchesQuery("Downloads");

  // Show skeleton only on first load when there's no cached data
  const shouldShowSkeleton =
    showSkeleton &&
    !hasInitiallyLoadedRef.current &&
    (!isLoaded || (isSignedIn && (isPlaylistLoading || isAlbumLoading))) &&
    albums.length === 0 &&
    playlists.length === 0;

  if (shouldShowSkeleton) {
    return <MobileLibraryPageSkeleton />;
  }

  return (
    <main className="h-full bg-gradient-to-b from-zinc-800 via-zinc-900 to-zinc-900 rounded-lg overflow-hidden">
      <Topbar />

      <ScrollArea className="h-[calc(100vh-50px)] lg:h-[calc(100vh-180px)]">
        {/* Library Header with Recent & Create Playlist Buttons */}
        <MobileSubHeader
          title="Your Library"
          className="ml-1"
          rightSlot={
            <SignedIn>
              <div className="flex items-center gap-2 pr-2">
                {/* Search Button */}
                <button
                  onClick={() => setIsSearchOpen((prev) => !prev)}
                  className={cn(
                    "flex items-center justify-center size-9 rounded-full",
                    "bg-zinc-800/80 active:bg-zinc-700 transition-colors"
                  )}
                  aria-label="Search library"
                >
                  <Search className="size-[18px] text-zinc-300" />
                </button>

                {/* Recent Button */}
                <Link
                  to="/library/recently-played"
                  className={cn(
                    "flex items-center justify-center size-9 rounded-full",
                    "bg-zinc-800/80 active:bg-zinc-700 transition-colors"
                  )}
                  aria-label="Recently played"
                >
                  <Clock className="size-[18px] text-zinc-300" />
                </Link>

                {/* Create Playlist Button */}
                <CreatePlaylistDialog />
              </div>
            </SignedIn>
          }
        />

        <div className="px-4 pb-4">
          {/* Filter Chips */}
          <div
            className="sticky top-11 z-10 backdrop-blur
                flex items-center gap-2 overflow-x-auto scrollbar-none
                -mx-4 px-4 py-2"
          >
            {libraryFilter !== "all" && (
              <button
                onClick={() => {
                  setLibraryFilter("all");
                  setSubFilter(null);
                }}
                aria-label="Clear filter"
                className="size-8 rounded-full bg-zinc-800 text-zinc-300 active:bg-zinc-700 flex items-center justify-center shrink-0 transition-colors"
              >
                <X className="size-4" />
              </button>
            )}

            {libraryFilter === "all" ? (
              <>
                {hasPlaylists && (
                  <FilterChip
                    label="Playlists"
                    isActive={false}
                    onClick={() => setLibraryFilter("playlists")}
                  />
                )}
                {hasAlbums && (
                  <FilterChip
                    label="Albums"
                    isActive={false}
                    onClick={() => setLibraryFilter("albums")}
                  />
                )}
                {hasArtists && (
                  <FilterChip
                    label="Artists"
                    isActive={false}
                    onClick={() => setLibraryFilter("artists")}
                  />
                )}
                {hasDownloads && (
                  <FilterChip
                    label="Downloads"
                    isActive={false}
                    onClick={() => setLibraryFilter("downloads")}
                  />
                )}
              </>
            ) : (
              <>
                <FilterChip
                  label={libraryFilter.charAt(0).toUpperCase() + libraryFilter.slice(1)}
                  isActive={true}
                  onClick={() => {
                    setLibraryFilter("all");
                    setSubFilter(null);
                  }}
                />
                {libraryFilter === "playlists" && (
                  <>
                    <FilterChip
                      label="By you"
                      isActive={subFilter === "by-you"}
                      onClick={() => setSubFilter(subFilter === "by-you" ? null : "by-you")}
                    />
                    <FilterChip
                      label="By Vibra"
                      isActive={subFilter === "by-vibra"}
                      onClick={() => setSubFilter(subFilter === "by-vibra" ? null : "by-vibra")}
                    />
                  </>
                )}
              </>
            )}
          </div>

          {/* Local Library Search Input */}
          {isSearchOpen && (
            <div className="mb-3 flex items-center gap-2 bg-zinc-800/80 rounded-lg px-3 py-2">
              <Search className="size-4 text-zinc-400 shrink-0" />
              <input
                type="text"
                value={librarySearchQuery}
                onChange={(e) => setLibrarySearchQuery(e.target.value)}
                placeholder={
                  libraryFilter === "all"
                    ? "Search in Your Library"
                    : `Search in ${libraryFilter.charAt(0).toUpperCase() + libraryFilter.slice(1)}`
                }
                autoFocus
                className="bg-transparent text-sm text-white placeholder:text-zinc-400 focus:outline-none w-full"
              />
              {librarySearchQuery && (
                <button
                  onClick={() => setLibrarySearchQuery("")}
                  aria-label="Clear search"
                  className="text-zinc-400 hover:text-white"
                >
                  <X className="size-4" />
                </button>
              )}
            </div>
          )}

          {/* Sort By Row */}
          <div className="flex items-center justify-between mb-2">
            <button
              onClick={() => {
                setSortBy((prev) =>
                  prev === "recents" ? "name" : prev === "name" ? "artist" : "recents"
                );
              }}
              className="flex items-center gap-1.5 text-xs font-medium text-zinc-300 active:text-white py-1"
            >
              <ListFilter className="size-3.5" />
              <span>{sortBy === "recents" ? "Recents" : sortBy === "name" ? "Name" : "Artist"}</span>
            </button>
          </div>

          {/* Downloads Section */}
          {showDownloadsSection && (
            <div className="space-y-0">
              <Link
                to="/downloads"
                className="flex items-center gap-3 p-2 -mx-2 rounded-xl active:bg-white/5 transition-colors"
              >
                <div className="size-12 rounded-md bg-gradient-to-br from-slate-800 to-slate-700 flex items-center justify-center shrink-0">
                  <SharpDownload size={24} className="text-white" />
                </div>
                <div className="flex-1 min-w-0">
                  <p className="font-medium text-sm text-white line-clamp-1">Downloads</p>
                  <p className="text-xs text-vibra-secondary line-clamp-1">
                    {downloadedCount} {downloadedCount === 1 ? "song" : "songs"} offline
                  </p>
                </div>
              </Link>
            </div>
          )}

          {/* Playlists Section (including Liked Songs) */}
          <SignedIn>
            <AnimatePresence>
              {showPlaylistsSection && (
                <motion.section
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  exit={{ opacity: 0 }}
                  className="space-y-0"
                >
                  {/* {(libraryFilter === "all" || libraryFilter === "playlists") && (
                    <SectionHeader title="Playlists" />
                  )} */}

                  {isPlaylistLoading && playlists.length === 0 ? (
                    <div className="space-y-2">
                      {[1, 2, 3].map((i) => (
                        <div
                          key={i}
                          className="flex items-center gap-3 p-2 animate-pulse"
                        >
                          <div className="size-12 bg-zinc-800 rounded-lg" />
                          <div className="flex-1 space-y-2">
                            <div className="h-4 bg-zinc-800 rounded w-3/4" />
                            <div className="h-3 bg-zinc-800 rounded w-1/2" />
                          </div>
                        </div>
                      ))}
                    </div>
                  ) : (
                    <div className="space-y-0">
                      {/* Liked Songs - Always first in playlists */}
                      <div>
                        <Link
                          to="/favorites"
                          className="flex items-center gap-3 p-2 -mx-2 rounded-xl active:bg-white/5 transition-colors"
                        >
                          <div
                            className="size-12 rounded-md flex items-center justify-center shrink-0"
                            style={{ background: `linear-gradient(135deg, ${Colors.primaryDark}, ${Colors.accent})` }}
                          >
                            <Heart className="size-6 text-white" fill="white" />
                          </div>
                          <div className="flex-1 min-w-0">
                            <p className="font-medium text-sm text-white line-clamp-1">
                              Liked Songs
                            </p>
                            <p className="text-xs text-vibra-secondary line-clamp-1">
                              {likedSongs?.length || 0} songs
                            </p>
                          </div>
                        </Link>
                      </div>

                      {/* User Playlists */}
                      {playlists.length === 0 && libraryFilter === "playlists" ? (
                        <div>
                          <EmptyState
                            icon={ListMusic}
                            title="No playlists yet"
                            description="Create your first playlist to organize your favorite songs"
                          />
                        </div>
                      ) : (
                        filteredUserPlaylists.map((playlist) => (
                          <div key={playlist._id}>
                            <Link
                              to={`/playlists/${playlist._id}`}
                              className="flex items-center gap-3 p-2 -mx-2 rounded-xl active:bg-white/5 transition-colors"
                            >
                              <MosaicThumbnail
                                songs={playlist.songs}
                                imageUrl={playlist.imageUrl}
                                name={playlist.name}
                                type="playlist"
                              />
                              <div className="flex-1 min-w-0">
                                <p className="font-medium text-sm text-white line-clamp-1">
                                  {playlist.name}
                                </p>
                                <p className="text-xs text-vibra-secondary line-clamp-1">
                                  Playlist • {playlist.songs?.length || 0} songs
                                </p>
                              </div>
                            </Link>
                          </div>
                        ))
                      )}
                    </div>
                  )}

                  {/* Saved External Playlists */}
                    {filteredSavedPlaylists.length > 0 && (
                      <>
                        {/* {playlists.length > 0 && (
                          <div className="h-px bg-zinc-800/50 mx-2 my-2" />
                        )} */}
                        {filteredSavedPlaylists.map((item) => (
                          <div key={item._id}>
                            <button
                              onClick={() => {
                                const cleanId = item.externalId.replace("jiosaavn_playlist_", "");
                                navigate(`/playlists/external/${item.source}/${cleanId}`);
                              }}
                              className="w-full flex items-center gap-3 p-2 -mx-2 rounded-xl active:bg-white/5 transition-colors text-left"
                            >
                              <div className="size-12 rounded-md overflow-hidden bg-zinc-800 shrink-0">
                                {item.imageUrl ? (
                                  <img src={item.imageUrl} alt={item.title} loading="lazy" className="w-full h-full object-cover" />
                                ) : (
                                  <div className="w-full h-full flex items-center justify-center bg-gradient-to-br from-primary/30 to-fuchsia-600/30">
                                    <ListMusic className="size-6 text-primary/70" />
                                  </div>
                                )}
                              </div>
                              <div className="flex-1 min-w-0">
                                <p className="font-medium text-sm text-white line-clamp-1">{item.title}</p>
                                <div className="flex items-center gap-1.5 text-xs text-vibra-secondary">
                                  <span className="line-clamp-1">
                                    Playlist{item.songCount ? ` • ${item.songCount} songs` : ""}
                                  </span>
                                </div>
                              </div>
                            </button>
                          </div>
                        ))}
                      </>
                    )}

                  {/* Playlist Section (Vibra admin uploads dont mind current name is album but is actually playlist) */}
                  {albums.map((album) => (
                      <div key={album._id}>
                        <Link
                          to={`/albums/${album._id}`}
                          className="flex items-center gap-3 p-2 -mx-2 rounded-xl active:bg-white/5 transition-colors"
                        >
                          <MosaicThumbnail
                            previewImages={album.previewImages}
                            imageUrl={album.imageUrl}
                            name={album.title}
                            type="playlist"
                          />
                          <div className="flex-1 min-w-0">
                            <p className="font-medium text-sm text-white line-clamp-1">
                              {album.title}
                            </p>
                            <p className="text-xs text-vibra-secondary line-clamp-1">
                              Playlist • Vibra
                            </p>
                          </div>
                        </Link>
                      </div>
                    ))}

                </motion.section>
              )}
            </AnimatePresence>
          </SignedIn>

          {/* Albums Section */}
          <AnimatePresence>
            {showAlbumsSection && (
              <motion.section
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                className="space-y-0"
              >
                {/* {(libraryFilter === "all" || libraryFilter === "albums") && (
                  <SectionHeader title="Albums" />
                )} */}

                {filteredSavedAlbums.length === 0 && libraryFilter === "albums" ? (
                  <EmptyState
                    icon={Disc3}
                    title="No albums yet"
                    description="Discover new music and albums will appear here"
                    actionLabel="Explore"
                    actionLink="/search"
                  />
                ) : (
                  <div className="space-y-0">
                    {filteredSavedAlbums.map((item) => (
                      <div key={item._id}>
                        <button
                          onClick={() => {
                            const cleanId = item.externalId.replace("jiosaavn_album_", "");
                            navigate(`/albums/external/${item.source}/${cleanId}`);
                          }}
                          className="w-full flex items-center gap-3 p-2 -mx-2 rounded-xl active:bg-white/5 transition-colors text-left"
                        >
                          <div className="size-12 rounded-md overflow-hidden bg-zinc-800 shrink-0">
                            {item.imageUrl ? (
                              <img src={item.imageUrl} alt={item.title} loading="lazy" className="w-full h-full object-cover" />
                            ) : (
                              <div className="w-full h-full flex items-center justify-center bg-gradient-to-br from-primary/30 to-primary/30">
                                <Disc3 className="size-6 text-primary/70" />
                              </div>
                            )}
                          </div>
                          <div className="flex-1 min-w-0">
                            <p className="font-medium text-sm text-white line-clamp-1">{item.title}</p>
                            <div className="flex items-center gap-1.5 text-xs text-vibra-secondary">
                              <span className="line-clamp-1">
                                Album{item.artist ? ` • ${item.artist}` : ""}
                              </span>
                            </div>
                          </div>
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </motion.section>
            )}
          </AnimatePresence>

          {/* Artists Section */}
          <AnimatePresence>
            {showArtistsSection && (
              <motion.section
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                className="space-y-0"
              >
                <SignedIn>
                  {filteredSavedArtists.map((item) => (
                    <div key={item._id}>
                      <button
                        onClick={() => {
                          const cleanId = item.externalId.replace("jiosaavn_artist_", "");
                          navigate(`/artists/external/${item.source}/${cleanId}`);
                        }}
                        className="w-full flex items-center gap-3 p-2 -mx-2 rounded-xl active:bg-white/5 transition-colors text-left"
                      >
                        <div className="size-12 rounded-full overflow-hidden bg-zinc-800 shrink-0">
                          {item.imageUrl ? (
                            <img src={item.imageUrl} alt={item.title} loading="lazy" className="w-full h-full object-cover" />
                          ) : (
                            <div className="w-full h-full flex items-center justify-center bg-zinc-800">
                              <UserIcon className="size-6 text-zinc-400" />
                            </div>
                          )}
                        </div>
                        <div className="flex-1 min-w-0">
                          <p className="font-medium text-sm text-white line-clamp-1">{item.title}</p>
                          <p className="text-xs text-vibra-secondary line-clamp-1">Artist</p>
                        </div>
                      </button>
                    </div>
                  ))}
                </SignedIn>
              </motion.section>
            )}
          </AnimatePresence>

          {/* Sign in prompt */}
          <SignedOut>
            <EmptyState
              icon={Library}
              title="Sign in to see your library"
              description="Create playlists, like songs, and access your listening history"
            />
          </SignedOut>

          <MobileOverlaySpacer />
        </div>
      </ScrollArea>
    </main>
  );
};

export default MobileLibraryPage;