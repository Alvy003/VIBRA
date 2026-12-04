import { useEffect, useState } from "react";
import type { LyricLine } from "@/lib/lyrics";
import { useRemoteConnectStore, type RemotePlayerDevice } from "@/stores/useRemoteConnectStore";

/**
 * Locally interpolates the selected remote browser's playback position
 * between event-driven state snapshots without polling the server.
 */
export function useRemoteProgress() {
  const selectedDeviceId = useRemoteConnectStore((s) => s.selectedDeviceId);
  const remoteDevice = useRemoteConnectStore((s) =>
    s.devices.find((d) => d.deviceId === s.selectedDeviceId)
  );
  const isRemote = Boolean(selectedDeviceId && remoteDevice);

  const computePos = () => getRemotePosition(remoteDevice);

  const [position, setPosition] = useState<number>(computePos);

  useEffect(() => {
    setPosition(computePos());
    if (!isRemote || !remoteDevice?.isPlaying) return;

    const id = setInterval(() => {
      setPosition(computePos());
    }, 500);
    return () => clearInterval(id);
  }, [
    isRemote,
    remoteDevice?.track?.id,
    remoteDevice?.position,
    remoteDevice?.duration,
    remoteDevice?.isPlaying,
    remoteDevice?.updatedAt,
  ]);

  return {
    isRemote,
    position,
    duration: remoteDevice?.duration || 0,
    canSeek: isRemote && (remoteDevice?.duration || 0) > 0,
  };
}

export function getRemoteLyricIndex(lines: LyricLine[], position: number): number {
  for (let index = lines.length - 1; index >= 0; index--) {
    if (position >= lines[index].time) return index;
  }
  return -1;
}

export function getRemotePosition(remoteDevice: RemotePlayerDevice | undefined): number {
  if (!remoteDevice) return 0;
  const base = remoteDevice.position || 0;
  const dur = remoteDevice.duration || 0;
  if (!remoteDevice.isPlaying) return dur > 0 ? Math.min(dur, base) : base;
  const elapsed = Math.max(0, (Date.now() - (remoteDevice.updatedAt || Date.now())) / 1000);
  const next = base + elapsed;
  return dur > 0 ? Math.min(dur, next) : next;
}

