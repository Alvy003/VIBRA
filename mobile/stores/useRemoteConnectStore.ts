import { create } from "zustand";
import { io, Socket } from "socket.io-client";
import { NativeEventEmitter, NativeModules, Platform } from "react-native";
import AsyncStorage from "@react-native-async-storage/async-storage";
import TrackPlayer from "react-native-track-player";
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
  selfDeviceId: string | null;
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
  selfDeviceId: null,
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
      if (!get().selectedDeviceId && usePlayerStore.getState().currentTrack) {
        registerMobileReceiver(socket);
      }
    });

    socket.on(
      "connect:command",
      async (
        payload: {
          commandId: string;
          targetDeviceId: string;
          action: RemoteAction;
          issuedAt?: number;
        },
        ack?: (res: any) => void
      ) => {
        const reply = typeof ack === "function" ? ack : () => {};
        const { commandId, targetDeviceId, action, issuedAt } = payload || {};
        const selfId = await getOrCreateMobileDeviceId();
        if (targetDeviceId !== selfId) {
          return reply({ ok: false, commandId, error: "WRONG_TARGET" });
        }
        if (get().selectedDeviceId) {
          return reply({ ok: false, commandId, error: "ROLE_CHANGED", message: "Phone is controlling another device" });
        }
        if (
          !commandId ||
          seenReceiverCommands.has(commandId) ||
          (issuedAt && Date.now() - issuedAt > 15000)
        ) {
          return reply({ ok: false, commandId, error: "STALE_OR_DUPLICATE" });
        }
        seenReceiverCommands.add(commandId);
        if (seenReceiverCommands.size > 100) {
          const first = seenReceiverCommands.values().next().value;
          if (first) seenReceiverCommands.delete(first);
        }

        const player = usePlayerStore.getState();
        if (action === "play") {
          if (player.isPlaying) {
            return reply({ ok: true, commandId, isPlaying: true });
          }
          try {
            await player.resumeTrack();
            return reply({ ok: true, commandId, isPlaying: usePlayerStore.getState().isPlaying });
          } catch {
            return reply({ ok: false, commandId, error: "PLAY_FAILED", message: "Failed to resume playback" });
          }
        }
        if (action === "pause") {
          if (!player.isPlaying) {
            return reply({ ok: true, commandId, isPlaying: false });
          }
          try {
            await player.pauseTrack();
            return reply({ ok: true, commandId, isPlaying: usePlayerStore.getState().isPlaying });
          } catch {
            return reply({ ok: false, commandId, error: "PAUSE_FAILED", message: "Failed to pause playback" });
          }
        }
        if (action === "next") {
          try {
            await player.playNext();
            return reply({ ok: true, commandId, isPlaying: usePlayerStore.getState().isPlaying });
          } catch {
            return reply({ ok: false, commandId, error: "SKIP_FAILED", message: "Failed to skip next" });
          }
        }
        if (action === "previous") {
          try {
            await player.playPrevious();
            return reply({ ok: true, commandId, isPlaying: usePlayerStore.getState().isPlaying });
          } catch {
            return reply({ ok: false, commandId, error: "SKIP_FAILED", message: "Failed to skip previous" });
          }
        }
        if (action === "seek") {
          const pos = (payload as any)?.position;
          if (typeof pos !== "number" || !Number.isFinite(pos)) {
            return reply({ ok: false, commandId, error: "SEEK_UNAVAILABLE" });
          }
          try {
            await TrackPlayer.seekTo(Math.max(0, pos));
            await emitMobileReceiverState(socket);
            return reply({ ok: true, commandId });
          } catch {
            return reply({ ok: false, commandId, error: "SEEK_FAILED" });
          }
        }
        return reply({ ok: false, commandId, error: "UNSUPPORTED_ACTION" });
      }
    );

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
      syncRemoteMediaSession(list, currentSelected);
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
        const next = get();
        syncRemoteMediaSession(next.devices, next.selectedDeviceId);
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
    stopRemoteMediaSession();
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
      if (socketInstance?.connected) {
        socketInstance.emit("connect:unregister");
      }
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
    syncRemoteMediaSession(get().devices, deviceId);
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
    stopRemoteMediaSession();
    if (socketInstance?.connected && usePlayerStore.getState().currentTrack) {
      registerMobileReceiver(socketInstance);
    }
    if (!get().isSheetOpen && !usePlayerStore.getState().currentTrack) {
      get().disconnect(true);
    }
  },

  runForegroundDiscovery: async (userId, getToken, isLocalPlaying) => {
    if (!userId) return;
    const selfId = await getOrCreateMobileDeviceId();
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
      if (!isSheetOpen && !usePlayerStore.getState().currentTrack) get().disconnect(true);
      return;
    }

    if (pref && pref !== selfId && devices.some((d) => d.deviceId === pref)) {
      const localPlayer = usePlayerStore.getState();
      if (localPlayer.isPlaying) {
        localPlayer.pauseTrack().catch(() => {});
      }
      set({ selectedDeviceId: pref });
      return;
    }

    // No explicit preference: auto-select only one unambiguous playing browser if phone is idle
    const playingBrowsers = devices.filter((d) => d.isPlaying && d.deviceId !== selfId);
    if (!isLocalPlaying && playingBrowsers.length === 1) {
      set({ selectedDeviceId: playingBrowsers[0].deviceId });
      return;
    }

    if (!isSheetOpen && !usePlayerStore.getState().currentTrack) {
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

function syncRemoteMediaSession(
  devices: RemotePlayerDevice[],
  selectedDeviceId: string | null
) {
  if (Platform.OS !== "android" || !NativeModules.RemoteConnectMedia) return;
  const device = selectedDeviceId
    ? devices.find((d) => d.deviceId === selectedDeviceId)
    : null;
  if (!device) {
    NativeModules.RemoteConnectMedia.stopSession();
    return;
  }
  const elapsed = device.isPlaying
    ? Math.max(0, (Date.now() - (device.updatedAt || Date.now())) / 1000)
    : 0;
  const position = Math.max(0, (device.position || 0) + elapsed);
  NativeModules.RemoteConnectMedia.startOrUpdateSession({
    title: device.track?.title || "Vibra Connect",
    artist: device.track?.artist || "Remote Playback",
    imageUrl: device.track?.imageUrl || null,
    deviceName: device.name || "Chrome",
    isPlaying: device.isPlaying,
    position,
    duration: device.duration || 0,
  });
}

function stopRemoteMediaSession() {
  if (Platform.OS !== "android" || !NativeModules.RemoteConnectMedia) return;
  NativeModules.RemoteConnectMedia.stopSession();
}

if (Platform.OS === "android" && NativeModules.RemoteConnectMedia) {
  const emitter = new NativeEventEmitter(NativeModules.RemoteConnectMedia);
  emitter.addListener(
    "VibraRemoteMediaCommand",
    (event: { action: RemoteAction; position?: number }) => {
      const state = useRemoteConnectStore.getState();
      if (!state.selectedDeviceId) return;
      if (event.action === "seek" && typeof event.position === "number") {
        const target = state.devices.find(
          (d) => d.deviceId === state.selectedDeviceId
        );
        state.sendCommand("seek", {
          position: event.position,
          expectedTrackId: target?.track?.id,
        });
      } else {
        state.sendCommand(event.action);
      }
    }
  );
}

const MOBILE_DEVICE_ID_KEY = "vibra_connect_mobile_device_id";
let cachedMobileDeviceId: string | null = null;
const seenReceiverCommands = new Set<string>();

async function getOrCreateMobileDeviceId(): Promise<string> {
  if (cachedMobileDeviceId) {
    if (useRemoteConnectStore.getState().selfDeviceId !== cachedMobileDeviceId) {
      useRemoteConnectStore.setState({ selfDeviceId: cachedMobileDeviceId });
    }
    return cachedMobileDeviceId;
  }
  try {
    const existing = await AsyncStorage.getItem(MOBILE_DEVICE_ID_KEY);
    if (existing) {
      cachedMobileDeviceId = existing;
      useRemoteConnectStore.setState({ selfDeviceId: existing });
      return existing;
    }
  } catch {}
  const generated = `mobile_${Date.now()}_${Math.random().toString(36).slice(2, 10)}`;
  cachedMobileDeviceId = generated;
  useRemoteConnectStore.setState({ selfDeviceId: generated });
  AsyncStorage.setItem(MOBILE_DEVICE_ID_KEY, generated).catch(() => {});
  return generated;
}

function serializeMobileTrack(track: any) {
  if (!track) return null;
  return {
    id: track.id || track._id || "",
    title: track.title || "Unknown Track",
    artist: track.artist || "Unknown Artist",
    imageUrl: track.artwork || track.imageUrl || null,
  };
}

async function registerMobileReceiver(socket: Socket) {
  const player = usePlayerStore.getState();
  if (!player.currentTrack || !socket.connected) return;
  const deviceId = await getOrCreateMobileDeviceId();
  let position = 0;
  let duration = player.currentTrack.duration || 0;
  try {
    const prog = await TrackPlayer.getProgress();
    if (Number.isFinite(prog.position)) position = prog.position;
    if (Number.isFinite(prog.duration) && prog.duration > 0) duration = prog.duration;
  } catch {}
  socket.emit("connect:register", {
    deviceId,
    name: "Android Phone",
    type: "mobile",
    isPlaying: player.isPlaying,
    track: serializeMobileTrack(player.currentTrack),
    position,
    duration,
  });
}

async function emitMobileReceiverState(socket: Socket) {
  const player = usePlayerStore.getState();
  if (!socket.connected) return;
  if (!player.currentTrack) {
    socket.emit("connect:unregister");
    return;
  }
  const deviceId = await getOrCreateMobileDeviceId();
  let position = 0;
  let duration = player.currentTrack.duration || 0;
  try {
    const prog = await TrackPlayer.getProgress();
    if (Number.isFinite(prog.position)) position = prog.position;
    if (Number.isFinite(prog.duration) && prog.duration > 0) duration = prog.duration;
  } catch {}
  socket.emit("connect:state", {
    deviceId,
    isPlaying: player.isPlaying,
    track: serializeMobileTrack(player.currentTrack),
    position,
    duration,
  });
}

let lastTrackId: string | null = usePlayerStore.getState().currentTrack?.id || null;
let lastIsPlaying: boolean = usePlayerStore.getState().isPlaying;

usePlayerStore.subscribe((state) => {
  const nextTrackId = state.currentTrack?.id || null;
  const nextIsPlaying = state.isPlaying;
  if (nextTrackId === lastTrackId && nextIsPlaying === lastIsPlaying) return;
  lastTrackId = nextTrackId;
  lastIsPlaying = nextIsPlaying;

  const remote = useRemoteConnectStore.getState();
  if (remote.selectedDeviceId || !socketInstance?.connected) return;
  if (!state.currentTrack) {
    socketInstance.emit("connect:unregister");
  } else {
    emitMobileReceiverState(socketInstance);
  }
});
