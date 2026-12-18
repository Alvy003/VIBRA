import { useEffect, useRef, useState } from "react";
import { useAuth } from "@clerk/clerk-react";
import { io, Socket } from "socket.io-client";
import { usePlayerStore } from "@/stores/usePlayerStore";
import { setWebConnectSocket, useWebConnectStore } from "@/stores/useWebConnectStore";

const CONNECT_BASE_URL =
  import.meta.env.VITE_CONNECT_URL ||
  (import.meta.env.MODE === "development" ? "http://localhost:5000" : "/");

const STALE_COMMAND_MS = 15000;
const CONFIRM_TIMEOUT_MS = 4000;

function getOrCreateTabDeviceId(): string {
  const key = "vibra_connect_tab_id";
  let id = sessionStorage.getItem(key);
  if (!id) {
    id =
      typeof crypto !== "undefined" && crypto.randomUUID
        ? `web_${crypto.randomUUID()}`
        : `web_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
    sessionStorage.setItem(key, id);
  }
  return id;
}

function getBrowserLabel(): string {
  const ua = navigator.userAgent || "";
  if (ua.includes("Edg/")) return "Edge Web Player";
  if (ua.includes("Chrome/")) return "Chrome Web Player";
  if (ua.includes("Firefox/")) return "Firefox Web Player";
  if (ua.includes("Safari/")) return "Safari Web Player";
  return "Web Player";
}

function serializeTrack(song: any) {
  if (!song) return null;
  return {
    id: song._id || song.id || "",
    title: song.title || "Unknown Track",
    artist: song.artist || "Unknown Artist",
    imageUrl: song.imageUrl || null,
  };
}

/**
 * Connects an active, signed-in web player tab to the `/connect` Socket.IO namespace
 * once the user has started local playback, and routes Play/Pause commands through
 * the existing audio element with real playback confirmation.
 */
export function useWebConnectBridge(
  audioRef: React.RefObject<HTMLAudioElement | null>
) {
  const { isSignedIn, isLoaded, getToken } = useAuth();
  const getTokenRef = useRef(getToken);
  getTokenRef.current = getToken;
  const currentSong = usePlayerStore((s) => s.currentSong);
  const isPlaying = usePlayerStore((s) => s.isPlaying);

  const socketRef = useRef<Socket | null>(null);
  const [hasStartedPlayback, setHasStartedPlayback] = useState(false);
  const seenCommandsRef = useRef<Set<string>>(new Set());
  const deviceIdRef = useRef<string>(getOrCreateTabDeviceId());

  // Mark tab as eligible once the user has started local playback
  useEffect(() => {
    if (isSignedIn && currentSong && isPlaying) {
      setHasStartedPlayback(true);
    }
  }, [isSignedIn, currentSong, isPlaying]);

  // Reset eligibility on sign-out
  useEffect(() => {
    if (isLoaded && !isSignedIn) {
      setHasStartedPlayback(false);
      if (socketRef.current) {
        socketRef.current.emit("connect:unregister");
        socketRef.current.disconnect();
        socketRef.current = null;
      }
      useWebConnectStore.getState().reset();
    }
  }, [isLoaded, isSignedIn]);

  // Manage /connect socket lifecycle when signed in
  useEffect(() => {
    if (!isLoaded || !isSignedIn) return;
    useWebConnectStore.getState().setSelfDeviceId(deviceIdRef.current);

    if (socketRef.current) return;

    const connectSocket = async () => {
      // console.log("[WebConnect] fetching token...");
      const token = await getTokenRef.current({ template: "api" }).catch(() => null);
      // console.log("[WebConnect] token result:", !!token);
      if (!token) {
        // console.warn("[WebConnect] No Clerk token available");
        return;
      }
      if (socketRef.current) {
        // console.log("[WebConnect] socketRef already exists");
        return;
      }

      const socket = io(`${CONNECT_BASE_URL.replace(/\/$/, "")}/connect`, {
        forceNew: true,
        auth: { token },
        transports: ["websocket", "polling"],
        reconnection: true,
        reconnectionAttempts: Infinity,
        reconnectionDelay: 1000,
        reconnectionDelayMax: 5000,
      });

      socketRef.current = socket;
      setWebConnectSocket(socket);

      const registerNow = () => {
        const state = usePlayerStore.getState();
        if (!state.currentSong || useWebConnectStore.getState().selectedDeviceId) return;
        const audio = audioRef.current;
        // console.log("[WebConnect] registering tab", deviceIdRef.current);
        socket.emit("connect:register", {
          deviceId: deviceIdRef.current,
          name: getBrowserLabel(),
          type: "web",
          isPlaying: audio ? !audio.paused : state.isPlaying,
          track: serializeTrack(state.currentSong),
          position: audio ? audio.currentTime || 0 : 0,
          duration: audio && Number.isFinite(audio.duration) ? audio.duration : 0,
        });
      };

      socket.on("connect", () => {
        // console.log("[WebConnect] connected", socket.id);
        useWebConnectStore.getState().setConnected(true);
        socket.emit("connect:get_devices");
        registerNow();
      });

      socket.on("disconnect", () => {
        useWebConnectStore.getState().setConnected(false);
      });

      socket.on("connect:devices", (devices) => {
        useWebConnectStore.getState().setDevices(devices);
      });

      socket.on("connect:state_update", (update) => {
        useWebConnectStore.getState().applyStateUpdate(update);
      });

      socket.on("connect_error", async (err) => {
        console.warn("[WebConnect] connect_error:", err?.message);
        const freshToken = await getTokenRef.current({ template: "api" }).catch(() => null);
        if (freshToken) {
          socket.auth = { token: freshToken };
        }
      });

      socket.on(
        "connect:command",
        async (
          payload: {
            commandId: string;
            targetDeviceId: string;
            action: "play" | "pause" | "next" | "previous" | "seek";
            issuedAt?: number;
            position?: number;
            expectedTrackId?: string;
          },
          ack?: (res: any) => void
        ) => {
          const reply = typeof ack === "function" ? ack : () => {};
          const { commandId, targetDeviceId, action, issuedAt } = payload || {};

          if (targetDeviceId !== deviceIdRef.current) {
            return reply({ ok: false, commandId, error: "WRONG_TARGET" });
          }

          // Reject stale or duplicate commands
          if (
            !commandId ||
            seenCommandsRef.current.has(commandId) ||
            (issuedAt && Date.now() - issuedAt > STALE_COMMAND_MS)
          ) {
            return reply({ ok: false, commandId, error: "STALE_OR_DUPLICATE" });
          }
          seenCommandsRef.current.add(commandId);
          if (seenCommandsRef.current.size > 100) {
            const first = seenCommandsRef.current.values().next().value;
            if (first) seenCommandsRef.current.delete(first);
          }

          const audio = audioRef.current;
          if (!audio) {
            return reply({ ok: false, commandId, error: "NO_AUDIO_ELEMENT" });
          }

          if (action === "play") {
            if (!audio.paused) {
              return reply({ ok: true, commandId, isPlaying: true });
            }
            usePlayerStore.getState().setIsPlaying(true);
            try {
              await Promise.race([
                audio.play(),
                new Promise((_, reject) =>
                  setTimeout(() => reject(new Error("TIMEOUT")), CONFIRM_TIMEOUT_MS)
                ),
              ]);
              return reply({ ok: true, commandId, isPlaying: !audio.paused });
            } catch (err: any) {
              usePlayerStore.getState().setIsPlaying(false);
              const blocked = err?.name === "NotAllowedError";
              return reply({
                ok: false,
                commandId,
                error: blocked ? "AUTOPLAY_BLOCKED" : "PLAY_FAILED",
                message: blocked
                  ? "Browser blocked playback (interaction required)"
                  : "Failed to start playback",
              });
            }
          }

          if (action === "pause") {
            if (audio.paused) {
              usePlayerStore.getState().setIsPlaying(false);
              return reply({ ok: true, commandId, isPlaying: false });
            }
            usePlayerStore.getState().setIsPlaying(false);
            audio.pause();
            return reply({ ok: true, commandId, isPlaying: false });
          }

          if (action === "next" || action === "previous") {
            try {
              const store = usePlayerStore.getState();
              if (action === "next") {
                await store.playNext();
              } else {
                store.playPrevious();
              }
              const updated = usePlayerStore.getState();
              return reply({
                ok: true,
                commandId,
                isPlaying: updated.isPlaying,
                track: serializeTrack(updated.currentSong),
              });
            } catch {
              return reply({
                ok: false,
                commandId,
                error: "SKIP_FAILED",
                message: `Failed to skip ${action}`,
              });
            }
          }

          if (action === "seek") {
            const currentId = usePlayerStore.getState().currentSong?._id;
            if (payload.expectedTrackId && currentId && payload.expectedTrackId !== currentId) {
              return reply({ ok: false, commandId, error: "TRACK_CHANGED", message: "Track changed before seek" });
            }
            const dur = Number.isFinite(audio.duration) ? audio.duration : 0;
            if (dur <= 0 || typeof payload.position !== "number" || !Number.isFinite(payload.position)) {
              return reply({ ok: false, commandId, error: "SEEK_UNAVAILABLE", message: "Cannot seek this track" });
            }
            const clamped = Math.max(0, Math.min(dur, payload.position));
            if (Math.abs(audio.currentTime - clamped) < 0.05 && !audio.seeking) {
              return reply({ ok: true, commandId });
            }
            const confirmed = await new Promise<boolean>((resolve) => {
              const finish = (ok: boolean) => {
                clearTimeout(timer);
                audio.removeEventListener("seeked", onSeeked);
                audio.removeEventListener("emptied", onEmptied);
                audio.removeEventListener("error", onEmptied);
                resolve(ok);
              };
              const onSeeked = () => {
                const track = serializeTrack(usePlayerStore.getState().currentSong);
                finish(track?.id === currentId && Math.abs(audio.currentTime - clamped) < 1);
              };
              const onEmptied = () => finish(false);
              const timer = setTimeout(onEmptied, CONFIRM_TIMEOUT_MS);
              audio.addEventListener("seeked", onSeeked);
              audio.addEventListener("emptied", onEmptied);
              audio.addEventListener("error", onEmptied);
              try {
                audio.currentTime = clamped;
              } catch {
                finish(false);
              }
            });
            return reply(confirmed
              ? { ok: true, commandId }
              : { ok: false, commandId, error: "SEEK_FAILED", message: "Browser could not seek to this position" });
          }

          return reply({ ok: false, commandId, error: "UNSUPPORTED_ACTION" });
        }
      );
    };

    connectSocket();
  }, [isLoaded, isSignedIn, currentSong, isPlaying, hasStartedPlayback, audioRef]);

  // Emit state updates on real <audio> play/pause events
  useEffect(() => {
    const audio = audioRef.current;
    if (!audio) return;

    const emitState = () => {
      if (!socketRef.current?.connected) return;
      const song = usePlayerStore.getState().currentSong;
      socketRef.current.emit("connect:state", {
        deviceId: deviceIdRef.current,
        isPlaying: !audio.paused && !audio.ended,
        track: serializeTrack(song),
        position: audio.currentTime || 0,
        duration: Number.isFinite(audio.duration) ? audio.duration : 0,
      });
    };

    audio.addEventListener("playing", emitState);
    audio.addEventListener("ended", emitState);
    audio.addEventListener("pause", emitState);
    audio.addEventListener("seeked", emitState);
    audio.addEventListener("loadedmetadata", emitState);
    return () => {
      audio.removeEventListener("playing", emitState);
      audio.removeEventListener("ended", emitState);
      audio.removeEventListener("pause", emitState);
      audio.removeEventListener("seeked", emitState);
      audio.removeEventListener("loadedmetadata", emitState);
    };
  }, [audioRef, currentSong, hasStartedPlayback]);

  // Cleanup on unmount
  useEffect(() => {
    return () => {
      if (socketRef.current) {
        socketRef.current.emit("connect:unregister");
        socketRef.current.disconnect();
        socketRef.current = null;
      }
    };
  }, []);
}
