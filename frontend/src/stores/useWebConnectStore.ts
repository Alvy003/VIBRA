import { create } from "zustand";
import type { Socket } from "socket.io-client";
import { usePlayerStore } from "@/stores/usePlayerStore";

export interface WebConnectTrack {
  id: string;
  title: string;
  artist: string;
  imageUrl: string | null;
}

export interface WebConnectDevice {
  deviceId: string;
  name: string;
  type: "web" | "mobile";
  isPlaying: boolean;
  track: WebConnectTrack | null;
  position: number;
  duration: number;
  updatedAt: number;
}

interface WebConnectState {
  selfDeviceId: string | null;
  isConnected: boolean;
  devices: WebConnectDevice[];
  selectedDeviceId: string | null;
  isSendingCommand: boolean;
  lastError: string | null;

  setSelfDeviceId: (id: string) => void;
  setConnected: (connected: boolean) => void;
  setDevices: (devices: WebConnectDevice[]) => void;
  applyStateUpdate: (update: {
    deviceId: string;
    isPlaying: boolean;
    track: WebConnectTrack | null;
    position?: number;
    duration?: number;
    updatedAt: number;
  }) => void;
  selectDevice: (deviceId: string) => void;
  selectThisBrowser: () => void;
  sendCommand: (
    action: "play" | "pause" | "next" | "previous" | "seek",
    extra?: { position?: number; expectedTrackId?: string }
  ) => Promise<boolean>;
  reset: () => void;
}

let activeSocket: Socket | null = null;

export function setWebConnectSocket(socket: Socket | null) {
  activeSocket = socket;
}

export const useWebConnectStore = create<WebConnectState>((set, get) => ({
  selfDeviceId: null,
  isConnected: false,
  devices: [],
  selectedDeviceId: null,
  isSendingCommand: false,
  lastError: null,

  setSelfDeviceId: (id) => set({ selfDeviceId: id }),
  setConnected: (connected) => set({ isConnected: connected }),

  setDevices: (devices) => {
    const list = Array.isArray(devices) ? devices : [];
    const currentSelected = get().selectedDeviceId;
    if (currentSelected && !list.some((d) => d.deviceId === currentSelected)) {
      set({
        devices: list,
        selectedDeviceId: null,
        lastError: "Remote device disconnected. Switched back to This Browser.",
      });
      return;
    }
    set({ devices: list });
  },

  applyStateUpdate: (update) => {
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
  },

  selectDevice: (deviceId) => {
    const localPlayer = usePlayerStore.getState();
    if (localPlayer.isPlaying) {
      localPlayer.setIsPlaying(false);
    }
    set({ selectedDeviceId: deviceId, lastError: null });
  },

  selectThisBrowser: () => {
    set({ selectedDeviceId: null, lastError: null });
  },

  sendCommand: async (action, extra) => {
    const { selectedDeviceId, isSendingCommand } = get();
    if (!selectedDeviceId || !activeSocket?.connected || isSendingCommand) {
      return false;
    }
    const commandId = `webcmd_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
    set({ isSendingCommand: true, lastError: null });

    return new Promise<boolean>((resolve) => {
      activeSocket!.emit(
        "connect:command",
        {
          commandId,
          targetDeviceId: selectedDeviceId,
          action,
          issuedAt: Date.now(),
          ...(typeof extra?.position === "number" ? { position: extra.position } : {}),
          ...(extra?.expectedTrackId ? { expectedTrackId: extra.expectedTrackId } : {}),
        },
        (res: any) => {
          if (res?.ok) {
            set((state) => ({
              isSendingCommand: false,
              devices: state.devices.map((d) =>
                d.deviceId === selectedDeviceId
                  ? {
                      ...d,
                      isPlaying:
                        typeof res.isPlaying === "boolean" ? res.isPlaying : d.isPlaying,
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

  reset: () => {
    activeSocket = null;
    set({
      isConnected: false,
      devices: [],
      selectedDeviceId: null,
      isSendingCommand: false,
      lastError: null,
    });
  },
}));
