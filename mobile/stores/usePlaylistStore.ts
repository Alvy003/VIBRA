import { create } from "zustand";
import { persist, createJSONStorage } from "zustand/middleware";
import { axiosInstance } from "@/lib/axios";
import { mmkvStorage } from "@/lib/mmkvStorage";
import { migrateStoreToMMKV } from "@/lib/mmkvMigration";
import { useToastStore } from './useToastStore';
import * as Sentry from '@sentry/react-native';

import { useAuthBootstrapStore } from "./useAuthBootstrapStore";

const LIBRARY_CACHE_TTL_MS = 5 * 60 * 1000; // 5 minutes
let inFlightPlaylistsPromise: Promise<void> | null = null;
let inFlightPlaylistsSessionEpoch: number | null = null;
let inFlightPlaylistsVersion: number | null = null;
let playlistsMutationVersion = 0;

interface Playlist {
    _id: string;
    userId?: string;
    name: string;
    description?: string;
    imageUrl?: string;
    songs: any[];
    createdAt?: string | number;
}

interface PlaylistStore {
    playlists: Playlist[];
    playlistsFetchedAt: number;
    playlistsAccountId: string | null;
    isLoading: boolean;
    error: string | null;

    fetchUserPlaylists: (forceRefresh?: boolean) => Promise<void>;
    fetchPlaylistById: (id: string) => Promise<void>;
    addTrackToPlaylist: (playlistId: string, track: any) => Promise<void>;
    removeTrackFromPlaylist: (playlistId: string, songId: string) => Promise<void>;
    createPlaylist: (name: string, description?: string) => Promise<any>;
    updatePlaylist: (id: string, name: string, description?: string) => Promise<void>;
    deletePlaylist: (id: string) => Promise<void>;
    reset: () => void;
}

export const usePlaylistStore = create<PlaylistStore>()(
    persist(
        (set, get) => ({
            playlists: [],
            playlistsFetchedAt: 0,
            playlistsAccountId: null,
            isLoading: false,
            error: null,

            fetchUserPlaylists: async (forceRefresh = true) => {
                const { activeAccountId: accountId, sessionEpoch } = useAuthBootstrapStore.getState();
                const { playlistsFetchedAt, playlistsAccountId } = get();
                const now = Date.now();

                if (
                    !forceRefresh &&
                    playlistsFetchedAt > 0 &&
                    playlistsAccountId === accountId &&
                    now - playlistsFetchedAt < LIBRARY_CACHE_TTL_MS
                ) {
                    return;
                }

                if (
                    inFlightPlaylistsPromise &&
                    inFlightPlaylistsSessionEpoch === sessionEpoch &&
                    (!forceRefresh || inFlightPlaylistsVersion === playlistsMutationVersion)
                ) {
                    return inFlightPlaylistsPromise;
                }

                const startVersion = playlistsMutationVersion;
                const startAccountId = accountId;
                const startSessionEpoch = sessionEpoch;

                set({ isLoading: true, error: null });

                let requestPromise: Promise<void> | null = null;
                requestPromise = (async () => {
                    try {
                        const response = await axiosInstance.get("/playlists/my-playlists");
                        if (useAuthBootstrapStore.getState().sessionEpoch === startSessionEpoch) {
                            if (startVersion === playlistsMutationVersion) {
                                set({
                                    playlists: Array.isArray(response.data) ? response.data : [],
                                    playlistsFetchedAt: Date.now(),
                                    playlistsAccountId: startAccountId,
                                    isLoading: false,
                                });
                            } else {
                                set({ isLoading: false });
                            }
                        }
                    } catch (error: any) {
                        if (useAuthBootstrapStore.getState().sessionEpoch === startSessionEpoch) {
                            set({ isLoading: false, error: error.response?.data?.message || "Error fetching playlists" });
                        }
                    } finally {
                        if (inFlightPlaylistsPromise === requestPromise) {
                            inFlightPlaylistsPromise = null;
                            inFlightPlaylistsSessionEpoch = null;
                            inFlightPlaylistsVersion = null;
                        }
                    }
                })();

                inFlightPlaylistsPromise = requestPromise;
                inFlightPlaylistsSessionEpoch = startSessionEpoch;
                inFlightPlaylistsVersion = startVersion;
                return requestPromise;
            },

            fetchPlaylistById: async (id) => {
                set({ isLoading: true, error: null });
                try {
                    const response = await axiosInstance.get(`/playlists/${id}`);
                    const updatedPlaylist = response.data;

                    const currentPlaylists = get().playlists;
                    const index = currentPlaylists.findIndex(p => p._id === id);

                    if (index !== -1) {
                        const newPlaylists = [...currentPlaylists];
                        newPlaylists[index] = updatedPlaylist;
                        set({ playlists: newPlaylists, isLoading: false });
                    } else {
                        set({ playlists: [...currentPlaylists, updatedPlaylist], isLoading: false });
                    }
                } catch (error: any) {
                    set({ isLoading: false, error: error.response?.data?.message || "Error fetching playlist" });
                }
            },

            addTrackToPlaylist: async (playlistId: string, track: any) => {
                const isExternal = track.source === 'jiosaavn' || track.source === 'youtube' ||
                    (track.externalId && !/^[0-9a-fA-F]{24}$/.test(String(track.externalId)));
                const songId = isExternal
                    ? (track.externalId || track.id)
                    : (track._id || track.id || track.externalId);

                // Optimistic update
                set(state => ({
                    playlists: state.playlists.map(p => {
                        if (p._id === playlistId) {
                            if (!p.songs.some(s => s._id === songId || s.id === songId || s.externalId === songId)) {
                                return { ...p, songs: [...p.songs, track] };
                            }
                        }
                        return p;
                    })
                }));

                try {
                    const songData = {
                        title: track.title,
                        artist: track.artist,
                        imageUrl: track.artwork || track.imageUrl,
                        audioUrl: track.url || track.audioUrl || track.streamUrl || "",
                        streamUrl: track.streamUrl || track.url || track.audioUrl || "",
                        duration: track.duration,
                        source: track.source || 'jiosaavn',
                        externalId: songId
                    };

                    const response = await axiosInstance.patch(`/playlists/${playlistId}/songs`, {
                        op: "add",
                        songId: songId,
                        songData
                    });

                    // Update with actual server data (has _id etc)
                    set(state => ({
                        playlists: state.playlists.map(p => p._id === playlistId ? response.data : p)
                    }));

                    const playlist = get().playlists.find(p => p._id === playlistId);
                    const playlistName = playlist ? playlist.name : "Playlist";
                    useToastStore.getState().showToast({
                        message: `Added to ${playlistName}`,
                        duration: 2500
                    });
                } catch (error: any) {
                    Sentry.captureException(error);
                    // Revert on error
                    get().fetchPlaylistById(playlistId);
                    throw error;
                }
            },

            removeTrackFromPlaylist: async (playlistId: string, songId: string) => {
                // Optimistic update
                set(state => ({
                    playlists: state.playlists.map(p => {
                        if (p._id === playlistId) {
                            return { ...p, songs: p.songs.filter(s => s._id !== songId && s.id !== songId && s.externalId !== songId) };
                        }
                        return p;
                    })
                }));

                try {
                    const response = await axiosInstance.patch(`/playlists/${playlistId}/songs`, {
                        op: "remove",
                        songId
                    });
                    set((state) => ({
                        playlists: state.playlists.map(p => p._id === playlistId ? response.data : p)
                    }));

                    const playlist = get().playlists.find(p => p._id === playlistId);
                    const playlistName = playlist ? playlist.name : "Playlist";
                    useToastStore.getState().showToast({
                        message: `Removed from ${playlistName}`,
                        duration: 2500
                    });
                } catch (error: any) {
                    Sentry.captureException(error);
                    // Revert
                    get().fetchPlaylistById(playlistId);
                }
            },

            createPlaylist: async (name: string, description: string = "") => {
                playlistsMutationVersion++;
                const startSessionEpoch = useAuthBootstrapStore.getState().sessionEpoch;
                try {
                    const response = await axiosInstance.post("/playlists", {
                        name,
                        description
                    });
                    const newPlaylist = response.data;
                    if (useAuthBootstrapStore.getState().sessionEpoch === startSessionEpoch) {
                        playlistsMutationVersion++;
                        set(state => ({ playlists: [newPlaylist, ...state.playlists] }));
                    }
                    return newPlaylist;
                } catch (error: any) {
                    Sentry.captureException(error);
                    throw error;
                }
            },

            updatePlaylist: async (id, name, description) => {
                playlistsMutationVersion++;
                const startSessionEpoch = useAuthBootstrapStore.getState().sessionEpoch;
                try {
                    const response = await axiosInstance.put(`/playlists/${id}`, {
                        name,
                        description
                    });
                    const updatedPlaylist = response.data;
                    if (useAuthBootstrapStore.getState().sessionEpoch === startSessionEpoch) {
                        playlistsMutationVersion++;
                        set(state => ({
                            playlists: state.playlists.map(p => p._id === id ? updatedPlaylist : p)
                        }));
                    }
                } catch (error: any) {
                    Sentry.captureException(error);
                    throw error;
                }
            },

            deletePlaylist: async (id: string) => {
                playlistsMutationVersion++;
                const startSessionEpoch = useAuthBootstrapStore.getState().sessionEpoch;
                try {
                    await axiosInstance.delete(`/playlists/${id}`);
                    if (useAuthBootstrapStore.getState().sessionEpoch === startSessionEpoch) {
                        playlistsMutationVersion++;
                        set(state => ({
                            playlists: state.playlists.filter(p => p._id !== id)
                        }));
                    }
                } catch (error: any) {
                    Sentry.captureException(error);
                    throw error;
                }
            },

            reset: () => {
                playlistsMutationVersion++;
                inFlightPlaylistsPromise = null;
                inFlightPlaylistsSessionEpoch = null;
                inFlightPlaylistsVersion = null;
                set({
                    playlists: [],
                    playlistsFetchedAt: 0,
                    playlistsAccountId: null,
                    isLoading: false,
                    error: null,
                });
            },
        }),
        {
            name: 'vibra-playlist-storage',
            storage: createJSONStorage(() => mmkvStorage),
            partialize: (state) => ({
                playlists: state.playlists,
                playlistsFetchedAt: state.playlistsFetchedAt,
                playlistsAccountId: state.playlistsAccountId,
            }),
        }
    )
);

// Trigger one-time async migration on first launch
migrateStoreToMMKV("vibra-playlist-storage").then((migrated) => {
    if (migrated) {
        usePlaylistStore.persist.rehydrate();
    }
});
