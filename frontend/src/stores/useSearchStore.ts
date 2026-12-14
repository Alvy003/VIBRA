import { create } from "zustand";
import { persist } from "zustand/middleware";
import { axiosInstance } from "@/lib/axios";
import { ExternalSong, ExternalAlbum, ExternalPlaylist, ExternalArtist } from "@/types";

export interface SearchAllResults {
  songs: ExternalSong[];
  albums: ExternalAlbum[];
  artists: ExternalArtist[];
  playlists: ExternalPlaylist[];
}

export interface RecentSearchItem {
  id: string;
  title: string;
  artist: string;
  imageUrl: string;
  type: "song" | "artist" | "album" | "playlist";
  timestamp: number;
}

export interface AutocompleteSuggestion {
  type: "song" | "artist" | "album" | "playlist";
  title: string;
  artist: string;
  imageUrl: string;
  id: string;
}

interface SearchStore {
  query: string;
  suggestions: AutocompleteSuggestion[] | null;
  results: SearchAllResults | null;
  isSearching: boolean;
  isSuggesting: boolean;
  recentSearches: RecentSearchItem[];
  searchError: string | null;

  setQuery: (q: string) => void;
  fetchSuggestions: (q: string) => Promise<void>;
  fetchResults: (q: string) => Promise<void>;
  clearSearch: () => void;
  addRecentSearch: (item: RecentSearchItem) => void;
  removeRecentSearch: (id: string) => void;
  clearAllRecentSearches: () => void;
}

let suggestionAbortController: AbortController | null = null;
let resultAbortController: AbortController | null = null;

export const useSearchStore = create<SearchStore>()(
  persist(
    (set, get) => ({
      query: "",
      suggestions: null,
      results: null,
      isSearching: false,
      isSuggesting: false,
      recentSearches: [],
      searchError: null,

      setQuery: (q) => {
        const prevQuery = get().query;
        if (q !== prevQuery) {
          set({ query: q });
        }
      },

      fetchSuggestions: async (q) => {
        if (!q.trim()) {
          set({ suggestions: null, isSuggesting: false });
          return;
        }

        suggestionAbortController?.abort();
        suggestionAbortController = new AbortController();

        set({ isSuggesting: true, searchError: null });
        try {
          const res = await axiosInstance.get("/stream/autocomplete", {
            params: { q },
            signal: suggestionAbortController.signal,
          });

          if (get().query.trim() !== "") {
            set({ suggestions: res.data.suggestions || [] });
          }
        } catch (e: any) {
          if (e.name === "CanceledError" || e.code === "ERR_CANCELED") return;
          console.error("Failed to fetch suggestions:", e);
        } finally {
          if (get().query.trim() !== "") {
            set({ isSuggesting: false });
          }
        }
      },

      fetchResults: async (q) => {
        if (!q.trim()) return;

        resultAbortController?.abort();
        resultAbortController = new AbortController();

        set({ isSearching: true, searchError: null });
        try {
          const res = await axiosInstance.get("/stream/search/all", {
            params: { q, limit: 20 },
            signal: resultAbortController.signal,
          });
          set({ results: res.data });
        } catch (e: any) {
          if (e.name === "CanceledError" || e.code === "ERR_CANCELED") return;
          console.error("Failed to fetch search results:", e);
          set({ searchError: "Failed to load search results" });
        } finally {
          set({ isSearching: false });
        }
      },

      clearSearch: () => {
        suggestionAbortController?.abort();
        resultAbortController?.abort();
        set({
          query: "",
          suggestions: null,
          results: null,
          isSearching: false,
          isSuggesting: false,
          searchError: null,
        });
      },

      addRecentSearch: (item) => {
        set((state) => {
          const filtered = state.recentSearches.filter((r) => r.id !== item.id);
          return {
            recentSearches: [item, ...filtered].slice(0, 15),
          };
        });
      },

      removeRecentSearch: (id) => {
        set((state) => ({
          recentSearches: state.recentSearches.filter((r) => r.id !== id),
        }));
      },

      clearAllRecentSearches: () => {
        set({ recentSearches: [] });
      },
    }),
    {
      name: "vibra-search-storage",
      partialize: (state) => ({
        recentSearches: state.recentSearches,
      }),
    }
  )
);
