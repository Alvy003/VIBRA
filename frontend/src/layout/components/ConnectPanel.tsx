import { Laptop, Smartphone } from "lucide-react";
import { useWebConnectStore } from "@/stores/useWebConnectStore";
import { ScrollArea } from "@/components/ui/scroll-area";

export default function ConnectPanel() {
  const {
    devices,
    selfDeviceId,
    selectedDeviceId,
    selectDevice,
    selectThisBrowser,
  } = useWebConnectStore();

  const otherDevices = devices.filter((d) => d.deviceId !== selfDeviceId);
  const activeRemote = selectedDeviceId
    ? otherDevices.find((d) => d.deviceId === selectedDeviceId) || null
    : null;
  const inactiveRemotes = otherDevices.filter((d) => d.deviceId !== selectedDeviceId);

  const renderThisBrowser = (isSelected: boolean) => (
    <button
      key="this-browser"
      type="button"
      onClick={selectThisBrowser}
      className={`flex w-full items-center gap-3 rounded-xl p-3 text-left transition-colors overflow-hidden ${
        isSelected ? "bg-zinc-800/70" : "hover:bg-zinc-800/40"
      }`}
    >
      <Laptop
        className={`size-5 shrink-0 ${
          isSelected ? "text-violet-400" : "text-zinc-400"
        }`}
      />
      <div className="min-w-0 flex-1">
        <div
          className={`text-sm font-medium truncate ${
            isSelected ? "text-violet-400" : "text-white"
          }`}
        >
          This Browser
        </div>
        <div className="text-xs text-zinc-400 truncate">
          {isSelected ? "Listening on this device" : "Switch to this device"}
        </div>
      </div>
    </button>
  );

  const renderRemoteDevice = (device: (typeof otherDevices)[number], isSelected: boolean) => {
    const Icon = device.type === "mobile" ? Smartphone : Laptop;
    return (
      <button
        key={device.deviceId}
        type="button"
        onClick={() => selectDevice(device.deviceId)}
        className={`flex w-full items-center gap-3 rounded-xl p-3 text-left transition-colors overflow-hidden ${
          isSelected ? "bg-zinc-800/70" : "hover:bg-zinc-800/40"
        }`}
      >
        <Icon
          className={`size-5 shrink-0 ${
            isSelected ? "text-violet-400" : "text-zinc-400"
          }`}
        />
        <div className="min-w-0 flex-1">
          <div
            className={`text-sm font-medium truncate ${
              isSelected ? "text-violet-400" : "text-white"
            }`}
          >
            {device.name}
          </div>
          <div className="text-xs text-zinc-400 truncate">
            {device.track
              ? `${device.track.title} • ${device.isPlaying ? "Playing" : "Paused"}`
              : device.isPlaying
              ? "Playing"
              : "Paused"}
          </div>
        </div>
      </button>
    );
  };

  return (
    <ScrollArea className="h-full w-full">
      <div className="w-full max-w-full space-y-1.5 px-3 py-3 overflow-hidden">
        {activeRemote ? (
          <>
            {renderRemoteDevice(activeRemote, true)}
            {renderThisBrowser(false)}
          </>
        ) : (
          renderThisBrowser(true)
        )}

        {inactiveRemotes.map((device) => renderRemoteDevice(device, false))}

        {otherDevices.length === 0 && (
          <div className="px-3 py-4 text-center text-xs text-zinc-500">
            No other active devices found
          </div>
        )}
      </div>
    </ScrollArea>
  );
}
