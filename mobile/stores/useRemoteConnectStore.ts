import { create } from "zustand";
import { io, Socket } from "socket.io-client";
import { usePlayerStore } from "@/stores/usePlayerStore";

export interface RemoteTrack {
  id: string;
  title: string;
  artist: string;
  imageUrl: string | null;
}

export interface RemotePlayerDevice {
  deviceId: string;
  name: string;
  type: "web";
  isPlaying: boolean;
  track: RemoteTrack | null;
  position: number;
  duration: number;
  updatedAt: number;
}

export type RemoteAction = "play" | "pause" | "next" | "previous" | "seek";

interface RemoteConnectState {
  isConnected: boolean;
  isConnecting: boolean;
  isSheetOpen: boolean;
  currentUserId: string | null;
  devices: RemotePlayerDevice[];
  selectedDeviceId: string | null;
  preferenceByUser: Record<string, "this_phone" | string>;
  isSendingCommand: boolean;
  lastError: string | null;
  unavailableMessage: string | null;

  setSheetOpen: (open: boolean) => void;
  connect: (getToken: () => Promise<string | null>, userId?: string | null) => Promise<void>;
  disconnect: (preservePreference?: boolean) => void;
  selectDevice: (deviceId: string | null, userId?: string | null) => void;
  selectThisPhone: (userId?: string | null) => void;
  runForegroundDiscovery: (
    userId: string,
    getToken: () => Promise<string | null>,
    isLocalPlaying: boolean
  ) => Promise<void>;
  sendCommand: (action: RemoteAction, extra?: { position?: number; expectedTrackId?: string }) => Promise<boolean>;
  clearError: () => void;
  clearUnavailableMessage: () => void;
}

const DEFAULT_CONNECT_URL = "https://vibra-969f.onrender.com";

export const getEffectiveConnectUrl = (): string => {
  const raw =
    process.env.EXPO_PUBLIC_CONNECT_URL ||
    process.env.EXPO_PUBLIC_API_URL ||
    DEFAULT_CONNECT_URL;
  return raw.replace(/\/$/, "");
};

let socketInstance: Socket | null = null;

export const useRemoteConnectStore = create<RemoteConnectState>((set, get) => ({
  isConnected: false,
  isConnecting: false,
  isSheetOpen: false,
  currentUserId: null,
  devices: [],
  selectedDeviceId: null,
  preferenceByUser: {},
  isSendingCommand: false,
  lastError: null,
  unavailableMessage: null,

  setSheetOpen: (open) => set({ isSheetOpen: open }),

  connect: async (getToken, userId = null) => {
    if (userId) set({ currentUserId: userId });
    if (socketInstance?.connected || get().isConnecting) return;
    set({ isConnecting: true, lastError: null });

    const token = await getToken().catch(() => null);
    if (!token) {
      set({ isConnecting: false, lastError: "Sign in required for Vibra Connect" });
      return;
    }

    const baseUrl = getEffectiveConnectUrl();
    const socket = io(`${baseUrl}/connect`, {
      auth: { token },
      transports: ["websocket", "polling"],
      reconnection: true,
      reconnectionAttempts: 5,
      reconnectionDelay: 1000,
      timeout: 8000,
    });

    socketInstance = socket;

    socket.on("connect", () => {
      set({ isConnected: true, isConnecting: false, lastError: null });
      socket.emit("connect:get_devices");
    });

    socket.on("disconnect", () => {
      set({ isConnected: false, isConnecting: false });
    });

    socket.on("connect_error", async (err: any) => {
      const freshToken = await getToken().catch(() => null);
      if (freshToken && socketInstance) {
        socketInstance.auth = { token: freshToken };
      }
      set({
        isConnected: false,
        isConnecting: false,
        lastError: err?.message || "Unable to reach Vibra Connect",
      });
    });

    socket.on("connect:devices", (devices: RemotePlayerDevice[]) => {
      const list = Array.isArray(devices) ? devices : [];
      const currentSelected = get().selectedDeviceId;
      const stillExists = currentSelected && list.some((d) => d.deviceId === currentSelected);

      if (currentSelected && !stillExists) {
        set({
          devices: list,
          selectedDeviceId: null,
          unavailableMessage: "Remote player disconnected. Switched back to This Phone.",
        });
        if (!get().isSheetOpen) {
          get().disconnect(true);
        }
        return;
      }

      set({ devices: list });
    });

    socket.on(
      "connect:state_update",
      (update: {
        deviceId: string;
        isPlaying: boolean;
        track: RemoteTrack | null;
        position?: number;
        duration?: number;
        updatedAt: number;
      }) => {
        set((state) => ({
          devices: state.devices.map((d) =>
            d.deviceId === update.deviceId
              ? {
                  ...d,
                  isPlaying: update.isPlaying,
                  track: update.track,
                  position: typeof update.position === "number" ? update.position : d.position,
                  duration: typeof update.duration === "number" ? update.duration : d.duration,
                  updatedAt: update.updatedAt,
                }
              : d
          ),
        }));
      }
    );
  },

  disconnect: (preservePreference = false) => {
    const state = get();
    if (
      !socketInstance &&
      !state.isConnected &&
      !state.isConnecting &&
      state.devices.length === 0 &&
      !state.selectedDeviceId &&
      !state.isSendingCommand &&
      !state.lastError
    ) {
      return;
    }
    if (socketInstance) {
      socketInstance.removeAllListeners();
      socketInstance.disconnect();
      socketInstance = null;
    }
    set({
      isConnected: false,
      isConnecting: false,
      devices: [],
      selectedDeviceId: null,
      isSendingCommand: false,
      lastError: null,
      ...(preservePreference ? {} : { currentUserId: null }),
    });
  },

  selectDevice: (deviceId, userId) => {
    const uid = userId || get().currentUserId;
    if (deviceId) {
      const localPlayer = usePlayerStore.getState();
      if (localPlayer.isPlaying) {
        localPlayer.pauseTrack().catch(() => {});
      }
    }
    set((state) => ({
      selectedDeviceId: deviceId,
      lastError: null,
      unavailableMessage: null,
      preferenceByUser:
        uid && deviceId
          ? { ...state.preferenceByUser, [uid]: deviceId }
          : state.preferenceByUser,
    }));
  },

  selectThisPhone: (userId) => {
    const uid = userId || get().currentUserId;
    set((state) => ({
      selectedDeviceId: null,
      lastError: null,
      unavailableMessage: null,
      preferenceByUser: uid
        ? { ...state.preferenceByUser, [uid]: "this_phone" }
        : state.preferenceByUser,
    }));
    if (!get().isSheetOpen) {
      get().disconnect(true);
    }
  },

  runForegroundDiscovery: async (userId, getToken, isLocalPlaying) => {
    if (!userId) return;
    await get().connect(getToken, userId);

    // Wait briefly for initial connect:devices
    await new Promise<void>((resolve) => {
      const start = Date.now();
      const check = () => {
        if (get().isConnected || Date.now() - start > 3000) {
          setTimeout(resolve, 250);
          return;
        }
        setTimeout(check, 100);
      };
      check();
    });

    const { devices, preferenceByUser, isSheetOpen } = get();
    const pref = preferenceByUser[userId];

    if (pref === "this_phone") {
      set({ selectedDeviceId: null });
      if (!isSheetOpen) get().disconnect(true);
      return;
    }

    if (pref && devices.some((d) => d.deviceId === pref)) {
      const localPlayer = usePlayerStore.getState();
      if (localPlayer.isPlaying) {
        localPlayer.pauseTrack().catch(() => {});
      }
      set({ selectedDeviceId: pref });
      return;
    }

    // No explicit preference: auto-select only one unambiguous playing browser if phone is idle
    const playingBrowsers = devices.filter((d) => d.isPlaying);
    if (!isLocalPlaying && playingBrowsers.length === 1) {
      set({ selectedDeviceId: playingBrowsers[0].deviceId });
      return;
    }

    if (!isSheetOpen) {
      get().disconnect(true);
    }
  },

  sendCommand: async (action, extra) => {
    const { selectedDeviceId, currentUserId } = get();
    const commandSocket = socketInstance;
    if (!commandSocket?.connected || !selectedDeviceId) {
      set({ lastError: "No remote player connected" });
      return false;
    }

    const commandId = `cmd_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
    set({ isSendingCommand: true, lastError: null });

    return new Promise<boolean>((resolve) => {
      let settled = false;
      const timer = setTimeout(() => {
        if (settled) return;
        settled = true;
        set({
          isSendingCommand: false,
          lastError: "Browser did not respond in time",
        });
        resolve(false);
      }, 5500);

      commandSocket.emit(
        "connect:command",
        {
          commandId,
          targetDeviceId: selectedDeviceId,
          action,
          issuedAt: Date.now(),
          ...(extra?.position !== undefined ? { position: extra.position } : {}),
          ...(extra?.expectedTrackId ? { expectedTrackId: extra.expectedTrackId } : {}),
        },
        (
          res:
            | {
                ok?: boolean;
                message?: string;
                isPlaying?: boolean;
                track?: RemoteTrack | null;
                position?: number;
                duration?: number;
              }
            | undefined
        ) => {
          if (settled) return;
          settled = true;
          clearTimeout(timer);
          if (socketInstance !== commandSocket || get().currentUserId !== currentUserId ||
              get().selectedDeviceId !== selectedDeviceId) {
            resolve(false);
            return;
          }

          if (res?.ok && action === "seek") {
            // The browser publishes the confirmed seek position as a state event.
            set({ isSendingCommand: false });
            resolve(true);
          } else if (res?.ok) {
            set((state) => ({
              isSendingCommand: false,
              devices: state.devices.map((d) =>
                d.deviceId === selectedDeviceId
                  ? {
                      ...d,
                      isPlaying:
                        typeof res.isPlaying === "boolean" ? res.isPlaying : d.isPlaying,
                      track: res.track !== undefined ? res.track : d.track,
                      position: typeof res.position === "number" ? res.position : d.position,
                      duration: typeof res.duration === "number" ? res.duration : d.duration,
                      updatedAt: Date.now(),
                    }
                  : d
              ),
            }));
            resolve(true);
          } else {
            set({
              isSendingCommand: false,
              lastError: res?.message || "Playback command failed",
            });
            resolve(false);
          }
        }
      );
    });
  },

  clearError: () => set({ lastError: null }),
  clearUnavailableMessage: () => set({ unavailableMessage: null }),
}));
