// src/layout/components/LeftSidebar.tsx
import PlaylistSkeleton from "@/components/skeletons/PlaylistSkeleton";
import { ScrollArea } from "@/components/ui/scroll-area";
import { cn } from "@/lib/utils";
import { useMusicStore } from "@/stores/useMusicStore";
import { usePlaylistStore } from "@/stores/usePlaylistStore";
import { useUIStore } from "@/stores/useUIStore";
import { SignedIn, useUser } from "@clerk/clerk-react";
import { 
  HomeIcon, Library, MessageCircle, Search, Heart, 
  ListMusic, Disc3, PanelLeftClose, PanelLeftOpen, X, User as UserIcon,
  ChevronLeft, ChevronRight, ListFilter
} from "lucide-react";
import { SharpDownload } from "@/components/SharpIcons";
import Colors from "@/constants/Colors";
import { keys } from "idb-keyval";
import { useEffect, useMemo, useRef, useState } from "react";
import { Link, NavLink, useLocation } from "react-router-dom";
import { useChatStore } from "@/stores/useChatStore";
import { CreatePlaylistDialog } from "../../components/CreatePlaylistDialog";
import { Song } from "@/types";
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import { useIsTouchDevice } from "@/hooks/useIsTouchDevice";
import { useSavedItemsStore } from "@/stores/useSavedItemsStore";
import { useNavigate } from "react-router-dom";

const LibraryEmptyState = ({
  icon: Icon,
  title,
  description,
}: {
  icon: React.ElementType;
  title: string;
  description: string;
}) => (
  <div className="flex flex-col items-center justify-center text-vibra-secondary py-10 px-4 text-center">
    <div className="relative bg-zinc-800/50 rounded-full mb-2 p-4">
      <Icon className="size-6 text-vibra-secondary" />
    </div>

    <h3 className="text-sm font-medium mb-1 text-zinc-300">
      {title}
    </h3>

    <p className="text-xs text-vibra-muted leading-relaxed max-w-[240px]">
      {description}
    </p>
  </div>
);

type LibraryFilter = "all" | "playlists" | "albums" | "artists" | "downloads";
type SubFilter = "by-you" | "by-vibra" | null;
type SortBy = "recents" | "name" | "artist";

// Mosaic Thumbnail
const MosaicThumbnail = ({ 
  previewImages,
  songs,
  imageUrl,
  name,
  type
}: { 
  previewImages?: string[];
  songs?: Song[];
  imageUrl?: string | null;
  name: string;
  type: 'playlist' | 'album';
}) => {

  const Icon = type === 'playlist' ? ListMusic : Disc3;
  
  if (imageUrl) {
    return (
      <div className="size-10 rounded-sm overflow-hidden flex-shrink-0">
        <img src={imageUrl} alt={name} className="w-full h-full object-cover" />
      </div>
    );
  }

  const covers =
  previewImages?.length
    ? previewImages.slice(0, 4)
    : (songs || []).map(s => s.imageUrl).filter(Boolean).slice(0, 4);


  if (covers.length === 0) {
    const gradientClass = type === 'playlist' 
      ? 'from-primary/30 to-fuchsia-600/30' 
      : 'from-primary/30 to-primary/30';
    
    return (
      <div className={cn("size-10 rounded-sm flex-shrink-0 bg-gradient-to-br flex items-center justify-center", gradientClass)}>
        <Icon className="size-5 text-primary/70" />
      </div>
    );
  }

  if (covers.length < 4) {
    return (
      <div className="size-10 rounded-sm overflow-hidden flex-shrink-0">
        <img src={covers[0]} alt={name} className="w-full h-full object-cover" />
      </div>
    );
  }

  return (
    <div className="size-10 rounded-sm overflow-hidden flex-shrink-0">
      <div className="w-full h-full grid grid-cols-2 grid-rows-2 gap-px bg-zinc-800">
        {covers.slice(0, 4).map((cover, i) => (
          <img key={i} src={cover} alt="" className="w-full h-full object-cover" />
        ))}
      </div>
    </div>
  );
};

// Filter Chip
const FilterChip = ({ 
  label, 
  isActive, 
  onClick,
  count
}: { 
  label: string; 
  isActive: boolean; 
  onClick: () => void;
  count?: number;
}) => (
  <button
    onClick={onClick}
    className={cn(
      "px-3 py-1.5 text-xs font-medium rounded-full transition-all duration-200 whitespace-nowrap",
      "flex items-center gap-1.5",
      isActive
        ? "bg-white text-black shadow-sm"
        : "bg-zinc-800/80 text-zinc-300 hover:bg-zinc-700/80 hover:text-white"
    )}
  >
    {label}
    {count !== undefined && count > 0 && (
      <span className={cn(
        "text-[10px] px-1.5 py-0.5 rounded-full min-w-[18px] text-center",
        isActive ? "bg-black/10 text-black/70" : "bg-zinc-700 text-vibra-secondary"
      )}>
        {count}
      </span>
    )}
  </button>
);

const LeftSidebar = () => {
  const { fetchAlbums, likedSongs, fetchLikedSongs, isLoading: isAlbumLoading } = useMusicStore();
  const { playlists, fetchUserPlaylists, isLoading: isPlaylistLoading } = usePlaylistStore();
  const { unreadMessagesByUser } = useChatStore();
  const { isSignedIn, isLoaded } = useUser();
  const location = useLocation();
  
  const { isLeftSidebarCollapsed, toggleLeftSidebar } = useUIStore();
  const [libraryFilter, setLibraryFilter] = useState<LibraryFilter>("all");
  const [subFilter, setSubFilter] = useState<SubFilter>(null);
  const [sortBy, setSortBy] = useState<SortBy>("recents");
  const [isSearchOpen, setIsSearchOpen] = useState(false);
  const [librarySearchQuery, setLibrarySearchQuery] = useState("");
  const [downloadedCount, setDownloadedCount] = useState(0);
  const pillsScrollRef = useRef<HTMLDivElement>(null);
  const [canScrollLeft, setCanScrollLeft] = useState(false);
  const [canScrollRight, setCanScrollRight] = useState(false);
  const [isHovered, setIsHovered] = useState(false);
  const isTouch = useIsTouchDevice();

  const { savedItems, fetchSavedItems } = useSavedItemsStore();
  const navigate = useNavigate();

  const savedAlbums = savedItems.filter((i) => i.type === "album");
  const savedPlaylists = savedItems.filter((i) => i.type === "playlist");
  const savedArtists = savedItems.filter((i) => (i.type as string) === "artist");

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
  }, [location.pathname]);

// Add to the useEffect that fetches user data:
useEffect(() => {
  if (isLoaded && isSignedIn) {
    fetchUserPlaylists();
    fetchLikedSongs();
    fetchSavedItems(); // ADD THIS
  }
}, [fetchUserPlaylists, fetchLikedSongs, fetchSavedItems, isLoaded, isSignedIn]);

  useEffect(() => {
    fetchAlbums();
  }, [fetchAlbums]);

  useEffect(() => {
    if (isLoaded && isSignedIn) {
      fetchUserPlaylists();
      fetchLikedSongs();
    }
  }, [fetchUserPlaylists, fetchLikedSongs, isLoaded, isSignedIn]);

  const totalUnread = useMemo(
    () => Object.values(unreadMessagesByUser || {}).reduce((a, b) => a + b, 0),
    [unreadMessagesByUser]
  );

  const showPlaylists = libraryFilter === "all" || libraryFilter === "playlists";
  const showAlbums = libraryFilter === "all" || libraryFilter === "albums";
  const showArtists = libraryFilter === "all" || libraryFilter === "artists";
  const showDownloads = libraryFilter === "all" || libraryFilter === "downloads";
  const isLoading = isAlbumLoading || isPlaylistLoading;

  const hasPlaylists = isSignedIn && (playlists.length > 0 || savedPlaylists.length > 0 || likedSongs.length > 0);
  const hasAlbums = isSignedIn && savedAlbums.length > 0;
  const hasArtists = isSignedIn && savedArtists.length > 0;
  const hasDownloads = downloadedCount > 0;

  const q = librarySearchQuery.trim().toLowerCase();
  const matchesQuery = (text?: string | null) => !q || (text || "").toLowerCase().includes(q);

  const updatePillsScroll = () => {
    const el = pillsScrollRef.current;
    if (!el) return;
    setCanScrollLeft(el.scrollLeft > 4);
    setCanScrollRight(el.scrollLeft + el.clientWidth < el.scrollWidth - 4);
  };

  useEffect(() => {
    updatePillsScroll();
    const el = pillsScrollRef.current;
    if (!el) return;
    const ro = new ResizeObserver(updatePillsScroll);
    ro.observe(el);
    return () => ro.disconnect();
  }, [libraryFilter, subFilter, playlists.length, savedItems.length, downloadedCount, isLeftSidebarCollapsed]);

  const sortByFn = <T extends { name?: string; title?: string; artist?: string; createdAt?: string | number }>(list: T[]) => {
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

  // Collapsed Nav Item
  const CollapsedNavItem = ({ to, icon: Icon, label, badge, end }: { 
    to: string; 
    icon: typeof HomeIcon; 
    label: string; 
    badge?: boolean;
    end?: boolean;
  }) => (
    <Tooltip delayDuration={0}>
      <TooltipTrigger asChild>
        <div>
          <NavLink
            to={to}
            end={end}
            className={({ isActive }) =>
              cn(
                "flex items-center justify-center size-10 rounded-lg transition-colors",
                "text-vibra-secondary hover:text-white hover:bg-zinc-800/60",
                isActive && "bg-zinc-800/60 text-white"
              )
            }
          >
            {({ isActive }) => (
              <Icon 
                className={cn(
                  "size-4 flex-shrink-0",
                  isActive && "text-white",
                  badge && !isActive && "text-primary",
                  !isActive && !badge && "text-vibra-secondary hover:text-white/95"
                )} 
              />
            )}
          </NavLink>
        </div>
      </TooltipTrigger>
      <TooltipContent side="right" sideOffset={12} className="bg-zinc-900 text-white border-zinc-800">
        {label}
      </TooltipContent>
    </Tooltip>
  );

  // Collapsed Library Item
  const CollapsedLibraryItem = ({ to, imageComponent, title, subtitle, isActive }: {
    to: string;
    imageComponent: React.ReactNode;
    title: string;
    subtitle: string;
    isActive: boolean;
  }) => (
    <Tooltip delayDuration={0}>
      <TooltipTrigger asChild>
        <Link to={to} className="block">
          <div className={cn(
            "flex items-center justify-center p-1 rounded-lg transition-colors",
            "hover:bg-zinc-800/70",
            isActive && "bg-zinc-800/50"
          )}>
            {imageComponent}
          </div>
        </Link>
      </TooltipTrigger>
      <TooltipContent side="right" sideOffset={12} className="bg-zinc-900 text-white border-zinc-800">
        <p className="font-medium">{title}</p>
        <p className="text-xs text-vibra-secondary">{subtitle}</p>
      </TooltipContent>
    </Tooltip>
  );

  // COLLAPSED SIDEBAR
  if (isLeftSidebarCollapsed) {
    return (
      <TooltipProvider>
        <div 
          className="h-full flex flex-col gap-2"
          onMouseEnter={() => !isTouch && setIsHovered(true)}
          onMouseLeave={() => !isTouch && setIsHovered(false)}
        >
          {/* Navigation */}
          <div className="rounded-lg bg-zinc-900 p-0 py-3 flex flex-col items-center">
            <CollapsedNavItem to="/" icon={HomeIcon} label="Home" end />
            <SignedIn>
              <CollapsedNavItem to="/chat" icon={MessageCircle} label="Messages" badge={totalUnread > 0} />
            </SignedIn>
            <CollapsedNavItem to="/search" icon={Search} label="Search" />
          </div>

          {/* Library */}
          <div className="flex-1 min-h-0 rounded-lg bg-zinc-900 p-3 flex flex-col">
            {/* Library Header with Toggle */}
            <Tooltip delayDuration={0}>
              <TooltipTrigger asChild>
                <button
                  onClick={toggleLeftSidebar}
                  className="flex items-center justify-center size-10 pl-2 rounded-lg hover:bg-zinc-800/60 transition-colors mb-2"
                >
                  {isTouch || isHovered ? (
                    <PanelLeftOpen className="size-5 text-vibra-secondary hover:text-white transition-colors" />
                  ) : (
                    <Library className="size-5 text-vibra-secondary" />
                  )}
                </button>
              </TooltipTrigger>
              <TooltipContent side="right" sideOffset={12} className="bg-zinc-900 text-white border-zinc-800">
                Expand sidebar
              </TooltipContent>
            </Tooltip>

            {/* Create Playlist */}
            <SignedIn>
              <Tooltip delayDuration={0}>
                <TooltipTrigger asChild>
                  <div className="flex items-center justify-center mb-2">
                    <div className="size-10 rounded-sm bg-zinc-800/80 hover:bg-zinc-800/60 transition-colors flex items-center justify-center">
                      <CreatePlaylistDialog />
                    </div>
                  </div>
                </TooltipTrigger>
                <TooltipContent side="right" sideOffset={12} className="bg-zinc-900 text-white border-zinc-800">
                  Create playlist
                </TooltipContent>
              </Tooltip>
            </SignedIn>

            {/* Library Items */}
            <ScrollArea className="flex-1" type="hover">
              <div className="space-y-1 flex flex-col items-center">
                {/* Downloads - Collapsed */}
                {hasDownloads && (
                  <CollapsedLibraryItem
                    to="/downloads"
                    imageComponent={
                      <div className="size-10 rounded-sm bg-gradient-to-br from-slate-800 to-slate-700 flex items-center justify-center">
                        <SharpDownload size={20} className="text-white" />
                      </div>
                    }
                    title="Downloads"
                    subtitle={`${downloadedCount} ${downloadedCount === 1 ? "song" : "songs"} offline`}
                    isActive={location.pathname === "/downloads"}
                  />
                )}

                {/* Liked Songs - Collapsed */}
                <SignedIn>
                  <CollapsedLibraryItem
                    to="/favorites"
                    imageComponent={
                      <div
                        className="size-10 rounded-sm flex items-center justify-center"
                        style={{ background: `linear-gradient(135deg, ${Colors.primaryDark}, ${Colors.accent})` }}
                      >
                        <Heart className="size-5 text-white" fill="white" />
                      </div>
                    }
                    title="Liked Songs"
                    subtitle={`Playlist • ${likedSongs?.length || 0} songs`}
                    isActive={location.pathname === "/favorites"}
                  />
                </SignedIn>

                <SignedIn>
                  {playlists.map((playlist) => (
                    <CollapsedLibraryItem
                      key={playlist._id}
                      to={`/playlists/${playlist._id}`}
                      imageComponent={
                        <MosaicThumbnail 
                          songs={playlist.songs} 
                          imageUrl={playlist.imageUrl}
                          name={playlist.name}
                          type="playlist"
                        />
                      }
                      title={playlist.name}
                      subtitle={`Playlist • ${playlist.songs?.length || 0} songs`}
                      isActive={location.pathname === `/playlists/${playlist._id}`}
                    />
                  ))}
                </SignedIn>

                {/* Collapsed: Saved Playlists */}
                {savedPlaylists.map((item) => (
                  <CollapsedLibraryItem
                    key={item._id}
                    to={`/playlists/external/${item.source}/${item.externalId.replace("jiosaavn_playlist_", "")}`}
                    imageComponent={
                      item.imageUrl ? (
                        <div className="size-10 rounded-sm overflow-hidden">
                          <img src={item.imageUrl} alt={item.title} className="w-full h-full object-cover" />
                        </div>
                      ) : (
                        <div className="size-10 rounded-sm bg-gradient-to-br from-primary/30 to-fuchsia-600/30 flex items-center justify-center">
                          <ListMusic className="size-5 text-primary/70" />
                        </div>
                      )
                    }
                    title={item.title}
                    subtitle={`Saved • Playlist`}
                    isActive={false}
                  />
                ))}

                {/* Collapsed: Saved Albums */}
                {savedAlbums.map((item) => (
                  <CollapsedLibraryItem
                    key={item._id}
                    to={`/albums/external/${item.source}/${item.externalId.replace("jiosaavn_album_", "")}`}
                    imageComponent={
                      item.imageUrl ? (
                        <div className="size-10 rounded-sm overflow-hidden">
                          <img src={item.imageUrl} alt={item.title} className="w-full h-full object-cover" />
                        </div>
                      ) : (
                        <div className="size-10 rounded-sm bg-gradient-to-br from-primary/30 to-primary/30 flex items-center justify-center">
                          <Disc3 className="size-5 text-primary/70" />
                        </div>
                      )
                    }
                    title={item.title}
                    subtitle={`Saved • Album`}
                    isActive={false}
                  />
                ))}
              </div>
            </ScrollArea>
          </div>
        </div>
      </TooltipProvider>
    );
  }

  // EXPANDED SIDEBAR
  return (
    <TooltipProvider>
      <div 
        className="h-full min-h-0 flex flex-col gap-2"
        onMouseEnter={() => !isTouch && setIsHovered(true)}
        onMouseLeave={() => !isTouch && setIsHovered(false)}
      >
        {/* Navigation menu */}
        <div className="rounded-lg bg-zinc-900 p-3">
          <div className="space-y-0.5">
            <NavLink
              to="/"
              end
              className={({ isActive }) =>
                cn(
                  "flex items-center gap-4 px-3 py-2.5 rounded-lg transition-colors",
                  "text-vibra-secondary hover:text-white/90 hover:bg-zinc-800/60",
                  isActive && "bg-zinc-800/60 text-white"
                )
              }
            >
              {({ isActive }) => (
                <>
                  <HomeIcon className={cn("size-4", isActive && "text-white")} />
                  <span className="font-medium text-sm">Home</span>
                </>
              )}
            </NavLink>

            <SignedIn>
              <NavLink
                to="/chat"
                className={({ isActive }) =>
                  cn(
                    "flex items-center gap-4 px-3 py-2.5 rounded-lg transition-colors",
                    "text-vibra-secondary hover:text-white/90 hover:bg-zinc-800/60",
                    isActive && "bg-zinc-800/60 text-white"
                  )
                }
              >
                {({ isActive }) => (
                  <>
                    <MessageCircle className={cn(
                      "size-4",
                      isActive ? "text-white" : totalUnread > 0 ? "text-primary" : ""
                    )} />
                    <span className="font-medium text-sm">Messages</span>
                  </>
                )}
              </NavLink>
            </SignedIn>

            <NavLink
              to="/search"
              className={({ isActive }) =>
                cn(
                  "flex items-center gap-4 px-3 py-2.5 rounded-lg transition-colors",
                  "text-vibra-secondary hover:text-white/90 hover:bg-zinc-800/60",
                  isActive && "bg-zinc-800/60 text-white"
                )
              }
            >
              {({ isActive }) => (
                <>
                  <Search className={cn("size-4", isActive && "text-white")} />
                  <span className="font-medium text-sm">Search</span>
                </>
              )}
            </NavLink>
          </div>
        </div>

        {/* Library section */}
        <div className="flex-1 min-h-0 rounded-lg bg-zinc-900 py-3 flex flex-col">
          {/* Header */}
          <div className="flex items-center justify-between px-4 mb-3">
            <button
              onClick={toggleLeftSidebar}
              className="flex items-center gap-3 group"
            >
              {isTouch || isHovered ? (
                <PanelLeftClose className="size-5 text-vibra-secondary group-hover:text-white transition-colors" />
              ) : (
                <Library className="size-5 text-vibra-secondary" />
              )}
              <span className="font-semibold text-sm text-zinc-200">Your Library</span>
            </button>
            <SignedIn>
              <Tooltip delayDuration={300}>
                <TooltipTrigger asChild>
                  <div className="rounded-full bg-zinc-800/60 hover:bg-zinc-800/60 transition-colors p-0.5">
                    <CreatePlaylistDialog />
                  </div>
                </TooltipTrigger>
                <TooltipContent side="top" className="bg-zinc-900 text-white border-zinc-800">
                  Create playlist
                </TooltipContent>
              </Tooltip>
            </SignedIn>
          </div>

          {/* Filter chips with overflow arrows */}
          <div className="relative mb-2">
            {canScrollLeft && (
              <div className="absolute left-0 top-0 bottom-0 z-10 flex items-center pl-1 pr-3 bg-gradient-to-r from-zinc-900 via-zinc-900/95 to-transparent">
                <button
                  onClick={() => pillsScrollRef.current?.scrollBy({ left: -120, behavior: "smooth" })}
                  aria-label="Scroll filters left"
                  className="size-7 rounded-full bg-zinc-800/95 border border-zinc-700/70 text-zinc-200 hover:text-white flex items-center justify-center shadow-md"
                >
                  <ChevronLeft className="size-4" />
                </button>
              </div>
            )}
            <div
              ref={pillsScrollRef}
              onScroll={updatePillsScroll}
              className="flex items-center gap-2 px-3 overflow-x-auto scrollbar-none"
            >
            {libraryFilter !== "all" && (
              <button
                onClick={() => {
                  setLibraryFilter("all");
                  setSubFilter(null);
                }}
                aria-label="Clear filter"
                className="size-7 rounded-full bg-zinc-800/80 text-zinc-300 hover:bg-zinc-700/80 hover:text-white flex items-center justify-center flex-shrink-0 transition-colors"
              >
                <X className="size-3.5" />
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
            {canScrollRight && (
              <div className="absolute right-0 top-0 bottom-0 z-10 flex items-center pr-1 pl-3 bg-gradient-to-l from-zinc-900 via-zinc-900/95 to-transparent">
                <button
                  onClick={() => pillsScrollRef.current?.scrollBy({ left: 120, behavior: "smooth" })}
                  aria-label="Scroll filters right"
                  className="size-7 rounded-full bg-zinc-800/95 border border-zinc-700/70 text-zinc-200 hover:text-white flex items-center justify-center shadow-md"
                >
                  <ChevronRight className="size-4" />
                </button>
              </div>
            )}
          </div>

          {/* Local Library Search & Sort */}
          <div className="px-3 mb-2 flex items-center justify-between gap-2">
            {isSearchOpen ? (
              <div className="flex-1 flex items-center gap-2 bg-zinc-800/80 rounded-md px-2.5 py-1.5 min-w-0">
                <Search className="size-3.5 text-zinc-400 flex-shrink-0" />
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
                  className="bg-transparent text-xs text-white placeholder:text-zinc-400 focus:outline-none w-full"
                />
                <button
                  onClick={() => {
                    setLibrarySearchQuery("");
                    setIsSearchOpen(false);
                  }}
                  aria-label="Close search"
                  className="text-zinc-400 hover:text-white transition-colors"
                >
                  <X className="size-3.5" />
                </button>
              </div>
            ) : (
              <button
                onClick={() => setIsSearchOpen(true)}
                className="flex items-center gap-2 text-zinc-400 hover:text-white p-1.5 rounded-full hover:bg-zinc-800/60 transition-colors"
                aria-label="Search in Your Library"
              >
                <Search className="size-4" />
              </button>
            )}

            <button
              onClick={() => {
                setSortBy((prev) =>
                  prev === "recents" ? "name" : prev === "name" ? "artist" : "recents"
                );
              }}
              className="flex items-center gap-1.5 text-xs text-zinc-400 hover:text-white py-1 px-1.5 rounded transition-colors flex-shrink-0"
              title="Change sort order"
            >
              <span>{sortBy === "recents" ? "Recents" : sortBy === "name" ? "Name" : "Artist"}</span>
              <ListFilter className="size-3.5" />
            </button>
          </div>

          {/* Library Items */}
          <ScrollArea className="flex-1 px-2" type="hover">
  <div className="space-y-0.5">
    
    {/* ========== DOWNLOADS SECTION ========== */}
    {showDownloads && hasDownloads && matchesQuery("Downloads") && (
      <Link to="/downloads" className="block">
        <div className={cn(
          "flex items-center gap-3 px-2 py-1.5 rounded-lg transition-colors",
          "hover:bg-zinc-800/70",
          location.pathname === "/downloads" && "bg-zinc-800/60"
        )}>
          <div className="size-10 rounded-sm bg-gradient-to-br from-slate-800 to-slate-700 flex items-center justify-center flex-shrink-0">
            <SharpDownload size={20} className="text-white" />
          </div>
          <div className="flex-1 min-w-0">
            <p className="font-normal truncate text-sm text-white">Downloads</p>
            <p className="text-xs text-vibra-secondary truncate">
              {downloadedCount} {downloadedCount === 1 ? "song" : "songs"} offline
            </p>
          </div>
        </div>
      </Link>
    )}

    {/* ========== PLAYLISTS SECTION ========== */}
    {showPlaylists && (
      <>
        <SignedIn>
          {/* Liked Songs Card */}
          {subFilter !== "by-vibra" && matchesQuery("Liked Songs") && (
            <Link to="/favorites" className="block">
              <div className={cn(
                "flex items-center gap-3 px-2 py-1.5 rounded-lg transition-colors",
                "hover:bg-zinc-800/70",
                location.pathname === "/favorites" && "bg-zinc-800/60"
              )}>
                <div
                  className="size-10 rounded-sm flex items-center justify-center flex-shrink-0"
                  style={{ background: `linear-gradient(135deg, ${Colors.primaryDark}, ${Colors.accent})` }}
                >
                  <Heart className="size-5 text-white" fill="white" />
                </div>
                <div className="flex-1 min-w-0">
                  <p className="font-normal truncate text-sm text-white">Liked Songs</p>
                  <p className="text-xs text-vibra-secondary truncate">
                    Playlist • {likedSongs?.length || 0} songs
                  </p>
                </div>
              </div>
            </Link>
          )}

          {/* User Playlists */}
          {filteredUserPlaylists.map((playlist) => (
            <Link key={playlist._id} to={`/playlists/${playlist._id}`} className="block">
              <div className={cn(
                "flex items-center gap-3 px-2 py-1.5 rounded-lg transition-colors",
                "hover:bg-zinc-800/70",
                location.pathname === `/playlists/${playlist._id}` && "bg-zinc-800/60"
              )}>
                <MosaicThumbnail 
                  songs={playlist.songs} 
                  imageUrl={playlist.imageUrl}
                  name={playlist.name}
                  type="playlist"
                />
                <div className="flex-1 min-w-0">
                  <p className="font-normal truncate text-sm text-white">{playlist.name}</p>
                  <p className="text-xs text-vibra-secondary truncate">
                    Playlist • {playlist.songs?.length || 0} songs
                  </p>
                </div>
              </div>
            </Link>
          ))}

          {/* Saved External Playlists */}
          {filteredSavedPlaylists.map((item) => (
            <button
              key={item._id}
              onClick={() => {
                const cleanId = item.externalId.replace("jiosaavn_playlist_", "");
                navigate(`/playlists/external/${item.source}/${cleanId}`);
              }}
              className="block w-full text-left"
            >
              <div className={cn(
                "flex items-center gap-3 px-2 py-1.5 rounded-lg transition-colors",
                "hover:bg-zinc-800/70"
              )}>
                <div className="size-10 rounded-sm overflow-hidden flex-shrink-0 bg-zinc-800">
                  {item.imageUrl ? (
                    <img src={item.imageUrl} alt={item.title} className="w-full h-full object-cover" />
                  ) : (
                    <div className="w-full h-full flex items-center justify-center bg-gradient-to-br from-primary/30 to-fuchsia-600/30">
                      <ListMusic className="size-5 text-primary/70" />
                    </div>
                  )}
                </div>
                <div className="flex-1 min-w-0">
                  <p className="font-normal truncate text-sm text-white">{item.title}</p>
                  <div className="flex items-center gap-1 text-xs text-vibra-secondary">
                    <span className="truncate">
                      Playlist{item.songCount ? ` • ${item.songCount} songs` : ""}
                    </span>
                  </div>
                </div>
              </div>
            </button>
          ))}
        </SignedIn>

        {isLoading && <PlaylistSkeleton />}
      </>
    )}

    {/* ========== SEPARATOR ========== */}
    {/* {libraryFilter === "all" && (playlists.length > 0 || isSignedIn) && savedAlbums.length > 0 && (
      <div className="h-px bg-zinc-800/50 mx-2 my-2" />
    )} */}

    {/* ========== ALBUMS SECTION ========== */}
    {showAlbums && (
      <>
        {/* {libraryFilter === "all" && savedAlbums.length > 0 && (
          <div className="px-2 pt-1 pb-2">
            <p className="text-[11px] font-semibold text-vibra-muted uppercase tracking-wider">
              Albums
            </p>
          </div>
        )} */}

        {/* Saved External Albums */}
        <SignedIn>
          {filteredSavedAlbums.map((item) => (
            <button
              key={item._id}
              onClick={() => {
                const cleanId = item.externalId.replace("jiosaavn_album_", "");
                navigate(`/albums/external/${item.source}/${cleanId}`);
              }}
              className="block w-full text-left"
            >
              <div className={cn(
                "flex items-center gap-3 px-2 py-1.5 rounded-lg transition-colors",
                "hover:bg-zinc-800/70"
              )}>
                <div className="size-10 rounded-sm overflow-hidden flex-shrink-0 bg-zinc-800">
                  {item.imageUrl ? (
                    <img src={item.imageUrl} alt={item.title} className="w-full h-full object-cover" />
                  ) : (
                    <div className="w-full h-full flex items-center justify-center bg-gradient-to-br from-primary/30 to-primary/30">
                      <Disc3 className="size-5 text-primary/70" />
                    </div>
                  )}
                </div>
                <div className="flex-1 min-w-0">
                  <p className="font-normal truncate text-sm text-white">{item.title}</p>
                  <div className="flex items-center gap-1 text-xs text-vibra-secondary">
                    <span className="truncate">
                      Album{item.artist ? ` • ${item.artist}` : ""}
                    </span>
                  </div>
                </div>
              </div>
            </button>
          ))}
        </SignedIn>
      </>
    )}

    {/* ========== ARTISTS SECTION ========== */}
    {showArtists && (
      <SignedIn>
        {filteredSavedArtists.map((item) => (
          <button
            key={item._id}
            onClick={() => {
              const cleanId = item.externalId.replace("jiosaavn_artist_", "");
              navigate(`/artists/external/${item.source}/${cleanId}`);
            }}
            className="block w-full text-left"
          >
            <div className={cn(
              "flex items-center gap-3 px-2 py-1.5 rounded-lg transition-colors",
              "hover:bg-zinc-800/70"
            )}>
              <div className="size-10 rounded-full overflow-hidden flex-shrink-0 bg-zinc-800">
                {item.imageUrl ? (
                  <img src={item.imageUrl} alt={item.title} className="w-full h-full object-cover" />
                ) : (
                  <div className="w-full h-full flex items-center justify-center bg-zinc-800">
                    <UserIcon className="size-5 text-zinc-400" />
                  </div>
                )}
              </div>
              <div className="flex-1 min-w-0">
                <p className="font-normal truncate text-sm text-white">{item.title}</p>
                <p className="text-xs text-vibra-secondary truncate">Artist</p>
              </div>
            </div>
          </button>
        ))}
      </SignedIn>
    )}

    {/* ========== EMPTY STATES ========== */}
    {libraryFilter === "playlists" && playlists.length === 0 && !isLoading && (
      <LibraryEmptyState
        icon={ListMusic}
        title="No playlists yet"
        description="Create your first playlist"
      />
    )}

    {libraryFilter === "all" && !isLoading && (!isSignedIn || (playlists.length === 0 && savedPlaylists.length === 0 && savedAlbums.length === 0 && likedSongs.length === 0)) && (
      <LibraryEmptyState
        icon={Library}
        title={isSignedIn ? "Your library is empty" : "Sign in to view your library"}
        description={isSignedIn ? "Save playlists and albums to see them here" : "Your saved playlists, albums, and liked songs will appear here"}
      />
    )}

    {libraryFilter === "playlists" && !isLoading && playlists.length === 0 && savedPlaylists.length === 0 && likedSongs.length === 0 && (
      <LibraryEmptyState
        icon={ListMusic}
        title="No playlists yet"
        description="Create or save a playlist to see it here"
      />
    )}

    {libraryFilter === "albums" && (!isSignedIn || (savedAlbums.length === 0 && !isLoading)) && (
      <LibraryEmptyState
        icon={Disc3}
        title={isSignedIn ? "No albums available" : "Sign in to view albums"}
        description={isSignedIn ? "Albums will appear here" : "Your saved albums will appear here"}
      />
    )}

  </div>
</ScrollArea>
        </div>
      </div>
    </TooltipProvider>
  );
};

export default LeftSidebar;