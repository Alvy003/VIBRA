import { Laptop, Smartphone } from "lucide-react";
import { useWebConnectStore } from "@/stores/useWebConnectStore";
import { useUIStore } from "@/stores/useUIStore";

export function WebConnectPicker() {
  const { devices, selfDeviceId, selectedDeviceId } = useWebConnectStore();
  const {
    sidePanelView,
    setSidePanelView,
    isRightSidebarCollapsed,
    setRightSidebarCollapsed,
  } = useUIStore();

  const otherDevices = devices.filter((d) => d.deviceId !== selfDeviceId);
  const activeDevice = selectedDeviceId
    ? otherDevices.find((d) => d.deviceId === selectedDeviceId)
    : null;
  const isPanelOpen = !isRightSidebarCollapsed && sidePanelView === "connect";

  const handleClick = () => {
    if (isPanelOpen) {
      setSidePanelView("friends");
    } else {
      if (isRightSidebarCollapsed) {
        setRightSidebarCollapsed(false);
      }
      setSidePanelView("connect");
    }
  };

  return (
    <button
      type="button"
      onClick={handleClick}
      title={activeDevice ? `Controlling ${activeDevice.name}` : "Connect to a device"}
      className={`p-2 transition-colors ${
        activeDevice || isPanelOpen
          ? "text-violet-400 hover:text-violet-300"
          : "text-zinc-400 hover:text-white"
      }`}
    >
      {activeDevice?.type === "mobile" ? (
        <Smartphone className="h-4 w-4" />
      ) : (
        <Laptop className="h-4 w-4" />
      )}
    </button>
  );
}
