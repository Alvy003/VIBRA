import React, { useMemo } from "react";
import { useNavigate } from "react-router-dom";
import { Search, X, Play, Clock, Loader2 } from "lucide-react";
import {
  useSearchStore,
  AutocompleteSuggestion,
  RecentSearchItem,
} from "@/stores/useSearchStore";
import { usePlayerStore } from "@/stores/usePlayerStore";
import { Song } from "@/types";
import { cn } from "@/lib/utils";
import SmartImage from "@/components/ui/SmartImage";

export type UnifiedSuggestionItem =
  | { kind: "text"; text: string }
  | { kind: "media"; item: AutocompleteSuggestion };

const filterSuggestions = (items: AutocompleteSuggestion[]): AutocompleteSuggestion[] => {
  const seenKeys = new Set<string>();
  const filtered: AutocompleteSuggestion[] = [];

  for (const item of items) {
    const title = (item.title || "").trim();
    if (!title) continue;

    const duplicateKey = `${item.type}-${title.toLowerCase()}`;
    if (seenKeys.has(duplicateKey) || seenKeys.has(item.id)) {
      continue;
    }

    seenKeys.add(duplicateKey);
    seenKeys.add(item.id);
    filtered.push(item);
  }

  return filtered;
};

const scoreSuggestion = (item: AutocompleteSuggestion, query: string): number => {
  const titleLower = (item.title || "").trim().toLowerCase();
  const queryLower = query.toLowerCase().trim();
  let score = 0;

  if (titleLower === queryLower) {
    score += 3000;
    if (item.type === "artist") score += 1000;
  } else if (titleLower.startsWith(queryLower)) {
    score += 1500;
    if (item.type === "artist") score += 500;
  } else if (titleLower.includes(queryLower)) {
    score += 500;
  }

  const isPlaceholderImg =
    !item.imageUrl ||
    item.imageUrl.includes("artist-default") ||
    item.imageUrl.includes("album-default") ||
    item.imageUrl.includes("playlist-default");
  if (!isPlaceholderImg) score += 200;

  if (item.type === "song") score += 100;
  else if (item.type === "artist") score += 80;
  else if (item.type === "album") score += 60;
  else if (item.type === "playlist") score += 40;

  return score;
};

const generateTextSuggestions = (
  sortedMediaItems: AutocompleteSuggestion[],
  query: string
): string[] => {
  const q = query.toLowerCase().trim();
  if (!q) return [];

  const resultSet = new Set<string>();
  resultSet.add(q);

  const topArtist = sortedMediaItems.find((item) => item.type === "artist");
  if (topArtist && topArtist.title.trim().length <= 22) {
    const artistName = topArtist.title.trim();
    const addIfMatches = (text: string) => {
      if (!text.toLowerCase().includes(q)) return;
      const cleaned = text
        .toLowerCase()
        .replace(/\(.*\)|\[.*\]|-.*|·.*/g, "")
        .replace(/\s+/g, " ")
        .trim();
      if (cleaned) resultSet.add(cleaned);
    };
    addIfMatches(artistName);
    addIfMatches(`${artistName} hits`);
    addIfMatches(`${artistName} songs`);
  }

  return Array.from(resultSet).slice(0, 3);
};

interface TopbarSearchDropdownProps {
  onClose: () => void;
  onSubmitQuery: (q: string) => void;
  activeIndex: number;
  onItemsChange?: (items: UnifiedSuggestionItem[]) => void;
}

export const TopbarSearchDropdown: React.FC<TopbarSearchDropdownProps> = ({
  onClose,
  onSubmitQuery,
  activeIndex,
  onItemsChange,
}) => {
  const navigate = useNavigate();
  const {
    query,
    suggestions,
    isSuggesting,
    recentSearches,
    addRecentSearch,
    removeRecentSearch,
    clearAllRecentSearches,
  } = useSearchStore();
  const { initializeQueue } = usePlayerStore();

  const unifiedItems = useMemo<UnifiedSuggestionItem[]>(() => {
    if (query.trim().length < 2 || !suggestions) {
      return [];
    }
    const filtered = filterSuggestions(suggestions);
    const sorted = [...filtered].sort(
      (a, b) => scoreSuggestion(b, query) - scoreSuggestion(a, query)
    );
    const textSuggestions = generateTextSuggestions(sorted, query);
    const mediaItems = sorted.slice(0, 6);

    const items: UnifiedSuggestionItem[] = [
      ...textSuggestions.map((text) => ({ kind: "text" as const, text })),
      ...mediaItems.map((item) => ({ kind: "media" as const, item })),
    ];
    return items;
  }, [query, suggestions]);

  React.useEffect(() => {
    onItemsChange?.(unifiedItems);
  }, [unifiedItems, onItemsChange]);

  const playExternalSong = (item: {
    id: string;
    title: string;
    artist: string;
    imageUrl: string;
  }) => {
    const cleanId = item.id.replace(/^jiosaavn_/, "");
    const songObj: Song = {
      _id: cleanId.startsWith("jiosaavn_") ? cleanId : `jiosaavn_${cleanId}`,
      title: item.title,
      artist: item.artist || "Unknown Artist",
      albumId: null,
      imageUrl: item.imageUrl || "/vibra-white.png",
      audioUrl: "",
      duration: 0,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
      source: "jiosaavn",
      externalId: cleanId,
    } as Song;

    initializeQueue([songObj], 0);
  };

  const handleSelectMedia = (item: AutocompleteSuggestion) => {
    const prefixMap = {
      song: "jiosaavn_",
      artist: "jiosaavn_artist_",
      album: "jiosaavn_album_",
      playlist: "jiosaavn_playlist_",
    };
    const prefix = prefixMap[item.type];
    const recentId = String(item.id).startsWith(prefix)
      ? item.id
      : `${prefix}${item.id}`;

    addRecentSearch({
      id: recentId,
      title: item.title,
      artist: item.artist || "",
      imageUrl: item.imageUrl || "",
      type: item.type,
      timestamp: Date.now(),
    });

    if (item.type === "song") {
      playExternalSong(item);
      onClose();
    } else if (item.type === "artist") {
      const cleanId = item.id.replace(/^jiosaavn_artist_/, "");
      navigate(`/artists/external/jiosaavn/${cleanId}`);
      onClose();
    } else if (item.type === "album") {
      const cleanId = item.id.replace(/^jiosaavn_album_/, "");
      navigate(`/albums/external/jiosaavn/${cleanId}`);
      onClose();
    } else if (item.type === "playlist") {
      const cleanId = item.id.replace(/^jiosaavn_playlist_/, "");
      navigate(`/playlists/external/jiosaavn/${cleanId}`);
      onClose();
    }
  };

  const handleSelectRecent = (item: RecentSearchItem) => {
    if (item.type === "song") {
      playExternalSong(item);
      onClose();
    } else if (item.type === "artist") {
      const cleanId = item.id.replace(/^jiosaavn_artist_/, "");
      navigate(`/artists/external/jiosaavn/${cleanId}`);
      onClose();
    } else if (item.type === "album") {
      const cleanId = item.id.replace(/^jiosaavn_album_/, "");
      navigate(`/albums/external/jiosaavn/${cleanId}`);
      onClose();
    } else if (item.type === "playlist") {
      const cleanId = item.id.replace(/^jiosaavn_playlist_/, "");
      navigate(`/playlists/external/jiosaavn/${cleanId}`);
      onClose();
    }
  };

  const isTyping = query.trim().length >= 2;

  if (!isTyping && recentSearches.length === 0) {
    return null;
  }

  return (
    <div
      className="absolute left-0 right-0 top-12 z-50 rounded-xl bg-zinc-800 shadow-2xl overflow-hidden"
      onMouseDown={(e) => e.preventDefault()}
    >
      {!isTyping ? (
        <div className="p-3 max-h-[420px] overflow-y-auto scrollbar-none">
          <div className="flex items-center justify-between px-2 pb-2">
            <span className="text-sm font-semibold text-white">
              Recent searches
            </span>
            {recentSearches.length > 0 && (
              <button
                type="button"
                onClick={clearAllRecentSearches}
                className="text-xs text-zinc-400 hover:text-white transition-colors"
              >
                Clear all
              </button>
            )}
          </div>

          {recentSearches.length === 0 ? (
            <div className="py-8 text-center text-sm text-zinc-400 flex flex-col items-center gap-2">
              <Clock className="size-6 text-zinc-500" />
              <span>No recent searches yet</span>
            </div>
          ) : (
            <div className="space-y-0.5">
              {recentSearches.map((item) => (
                <div
                  key={item.id}
                  onClick={() => handleSelectRecent(item)}
                  className="group flex items-center gap-3 px-2 py-2 rounded-lg hover:bg-white/10 cursor-pointer transition-colors"
                >
                  <div
                    className={cn(
                      "relative size-10 shrink-0 overflow-hidden bg-zinc-700",
                      item.type === "artist" ? "rounded-full" : "rounded-md"
                    )}
                  >
                    <SmartImage
                      src={item.imageUrl || "/vibra-white.png"}
                      fallback="/vibra-white.png"
                      alt={item.title}
                      className="size-10 object-cover"
                    />
                    {item.type === "song" && (
                      <div className="absolute inset-0 bg-black/50 opacity-0 group-hover:opacity-100 flex items-center justify-center transition-opacity">
                        <Play className="size-4 text-white fill-white" />
                      </div>
                    )}
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-medium text-white truncate">
                      {item.title}
                    </p>
                    <p className="text-xs text-zinc-400 truncate capitalize">
                      {item.type}
                      {item.artist ? ` • ${item.artist}` : ""}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      removeRecentSearch(item.id);
                    }}
                    className="p-1.5 text-zinc-400 hover:text-white opacity-0 group-hover:opacity-100 transition-opacity"
                    aria-label="Remove recent search"
                  >
                    <X className="size-4" />
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>
      ) : (
        <div className="max-h-[460px] flex flex-col">
          <div className="px-3 py-2 border-b border-white/5 flex items-center justify-between text-[11px] text-zinc-400">
            <div className="flex items-center gap-2">
              <span className="px-1.5 py-0.5 rounded bg-zinc-800 text-zinc-300 font-mono">
                ↑ ↓
              </span>
              <span>Navigate</span>
            </div>
            <div className="flex items-center gap-2">
              <span className="px-1.5 py-0.5 rounded bg-zinc-800 text-zinc-300 font-mono">
                Enter
              </span>
              <span>Search</span>
            </div>
          </div>

          <div className="p-2 overflow-y-auto scrollbar-none space-y-0.5">
            {isSuggesting && unifiedItems.length === 0 ? (
              <div className="py-8 flex items-center justify-center text-zinc-400 gap-2 text-sm">
                <Loader2 className="size-4 animate-spin" />
                <span>Searching...</span>
              </div>
            ) : unifiedItems.length === 0 ? (
              <div
                onClick={() => onSubmitQuery(query)}
                className="flex items-center gap-3 px-3 py-2.5 rounded-lg hover:bg-white/10 cursor-pointer transition-colors"
              >
                <Search className="size-4 text-zinc-400 shrink-0" />
                <span className="text-sm text-white">
                  Search for "<span className="font-semibold">{query}</span>"
                </span>
              </div>
            ) : (
              unifiedItems.map((entry, idx) => {
                const isActive = idx === activeIndex;
                if (entry.kind === "text") {
                  return (
                    <div
                      key={`text-${entry.text}`}
                      onClick={() => onSubmitQuery(entry.text)}
                      className={cn(
                        "flex items-center gap-3 px-3 py-2.5 rounded-lg cursor-pointer transition-colors",
                        isActive ? "bg-white/15" : "hover:bg-white/10"
                      )}
                    >
                      <Search className="size-4 text-zinc-400 shrink-0" />
                      <span className="text-sm text-white truncate">
                        {entry.text}
                      </span>
                    </div>
                  );
                }

                const item = entry.item;
                return (
                  <div
                    key={`media-${item.type}-${item.id}`}
                    onClick={() => handleSelectMedia(item)}
                    className={cn(
                      "group flex items-center gap-3 px-3 py-2 rounded-lg cursor-pointer transition-colors",
                      isActive ? "bg-white/15" : "hover:bg-white/10"
                    )}
                  >
                    <div
                      className={cn(
                        "relative size-10 shrink-0 overflow-hidden bg-zinc-700",
                        item.type === "artist" ? "rounded-full" : "rounded-md"
                      )}
                    >
                      <SmartImage
                        src={item.imageUrl || "/vibra-white.png"}
                        fallback="/vibra-white.png"
                        alt={item.title}
                        className="size-10 object-cover"
                      />
                      {item.type === "song" && (
                        <div className="absolute inset-0 bg-black/50 opacity-0 group-hover:opacity-100 flex items-center justify-center transition-opacity">
                          <Play className="size-4 text-white fill-white" />
                        </div>
                      )}
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className="text-sm font-medium text-white truncate">
                        {item.title}
                      </p>
                      <p className="text-xs text-zinc-400 truncate capitalize">
                        {item.type}
                        {item.artist ? ` • ${item.artist}` : ""}
                      </p>
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </div>
      )}
    </div>
  );
};
