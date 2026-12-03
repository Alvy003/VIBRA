import { create } from "zustand";
import { persist, createJSONStorage } from "zustand/middleware";
import { axiosInstance } from "@/lib/axios";
import { mmkvStorage } from "@/lib/mmkvStorage";
import { migrateStoreToMMKV } from "@/lib/mmkvMigration";
import { useToastStore } from "./useToastStore";
import * as Sentry from '@sentry/react-native';

import { useAuthBootstrapStore } from "./useAuthBootstrapStore";

const LIBRARY_CACHE_TTL_MS = 5 * 60 * 1000; // 5 minutes
let inFlightSavedItemsPromise: Promise<void> | null = null;
let inFlightSavedItemsSessionEpoch: number | null = null;
let inFlightSavedItemsVersion: number | null = null;
let savedItemsMutationVersion = 0;

export interface SavedItem {
    _id: string;
    userId: string;
    type: "album" | "playlist" | "artist";
    source: "jiosaavn" | "youtube";
    externalId: string;
    title: string;
    artist: string;
    description: string;
    imageUrl: string;
    songs: any[];
    songCount: number;
    createdAt?: string | number;
}

interface SavedItemsStore {
    savedItems: SavedItem[];
    savedItemsFetchedAt: number;
    savedItemsAccountId: string | null;
    isLoading: boolean;
    fetchSavedItems: (forceRefresh?: boolean) => Promise<void>;
    toggleSaveItem: (item: any) => Promise<boolean>;
    isItemSaved: (externalId: string) => boolean;
    reset: () => void;
}

export const useSavedItemsStore = create<SavedItemsStore>()(
    persist(
        (set, get) => ({
            savedItems: [],
            savedItemsFetchedAt: 0,
            savedItemsAccountId: null,
            isLoading: false,

            fetchSavedItems: async (forceRefresh = true) => {
                const { activeAccountId: accountId, sessionEpoch } = useAuthBootstrapStore.getState();
                const { savedItemsFetchedAt, savedItemsAccountId } = get();
                const now = Date.now();

                if (
                    !forceRefresh &&
                    savedItemsFetchedAt > 0 &&
                    savedItemsAccountId === accountId &&
                    now - savedItemsFetchedAt < LIBRARY_CACHE_TTL_MS
                ) {
                    return;
                }

                if (
                    inFlightSavedItemsPromise &&
                    inFlightSavedItemsSessionEpoch === sessionEpoch &&
                    (!forceRefresh || inFlightSavedItemsVersion === savedItemsMutationVersion)
                ) {
                    return inFlightSavedItemsPromise;
                }

                const startVersion = savedItemsMutationVersion;
                const startAccountId = accountId;
                const startSessionEpoch = sessionEpoch;

                set({ isLoading: true });

                let requestPromise: Promise<void> | null = null;
                requestPromise = (async () => {
                    try {
                        const { data } = await axiosInstance.get("/library/saved");
                        if (
                            useAuthBootstrapStore.getState().sessionEpoch === startSessionEpoch &&
                            startVersion === savedItemsMutationVersion
                        ) {
                            set({
                                savedItems: Array.isArray(data) ? data : [],
                                savedItemsFetchedAt: Date.now(),
                                savedItemsAccountId: startAccountId,
                            });
                        }
                    } catch (err) {
                        Sentry.captureException(err);
                    } finally {
                        if (useAuthBootstrapStore.getState().sessionEpoch === startSessionEpoch) {
                            set({ isLoading: false });
                        }
                        if (inFlightSavedItemsPromise === requestPromise) {
                            inFlightSavedItemsPromise = null;
                            inFlightSavedItemsSessionEpoch = null;
                            inFlightSavedItemsVersion = null;
                        }
                    }
                })();

                inFlightSavedItemsPromise = requestPromise;
                inFlightSavedItemsSessionEpoch = startSessionEpoch;
                inFlightSavedItemsVersion = startVersion;
                return requestPromise;
            },

            toggleSaveItem: async (item) => {
                savedItemsMutationVersion++;
                const startSessionEpoch = useAuthBootstrapStore.getState().sessionEpoch;
                const externalId = item.externalId || item.id;
                const isSaved = get().isItemSaved(externalId);

                try {
                    if (isSaved) {
                        await axiosInstance.delete(`/library/saved/${externalId}`);
                        if (useAuthBootstrapStore.getState().sessionEpoch === startSessionEpoch) {
                            set(state => ({
                                savedItems: state.savedItems.filter(i => i.externalId !== externalId)
                            }));
                        }
                        useToastStore.getState().showToast({
                            message: "Removed from Library",
                            duration: 2500
                        });
                        return false;
                    } else {
                        const { data } = await axiosInstance.post("/library/saved", {
                            ...item,
                            externalId,
                            type: item.type || (item.name && !item.title ? 'artist' : 'playlist'),
                            source: item.source || 'jiosaavn'
                        });
                        if (useAuthBootstrapStore.getState().sessionEpoch === startSessionEpoch) {
                            set(state => ({
                                savedItems: [data, ...state.savedItems]
                            }));
                        }
                        useToastStore.getState().showToast({
                            message: "Saved to Library",
                            duration: 2500
                        });
                        return true;
                    }
                } catch (err) {
                    Sentry.captureException(err);
                    return isSaved;
                }
            },

            isItemSaved: (externalId) => {
                return get().savedItems.some(i => i.externalId === externalId);
            },

            reset: () => {
                savedItemsMutationVersion++;
                inFlightSavedItemsPromise = null;
                inFlightSavedItemsSessionEpoch = null;
                inFlightSavedItemsVersion = null;
                set({
                    savedItems: [],
                    savedItemsFetchedAt: 0,
                    savedItemsAccountId: null,
                    isLoading: false,
                });
            },
        }),
        {
            name: 'vibra-saved-items-storage',
            storage: createJSONStorage(() => mmkvStorage),
            partialize: (state) => ({
                savedItems: state.savedItems,
                savedItemsFetchedAt: state.savedItemsFetchedAt,
                savedItemsAccountId: state.savedItemsAccountId,
            }),
        }
    )
);

// Trigger one-time async migration on first launch
migrateStoreToMMKV("vibra-saved-items-storage").then((migrated) => {
    if (migrated) {
        useSavedItemsStore.persist.rehydrate();
    }
});
