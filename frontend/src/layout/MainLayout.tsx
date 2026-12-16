// src/layout/MainLayout.tsx
import { Outlet } from "react-router-dom";
import LeftSidebar from "./components/LeftSidebar";
import AudioPlayer from "./components/AudioPlayer";
import { PlaybackControls } from "./components/PlaybackControls";
import { useEffect, useState } from "react";
import RightSidebar from "./components/RightSidebar";
import BottomNav from "./components/BottomNav";
import MiniPlayer from "./components/MiniPlayer";
import { useUIStore } from "@/stores/useUIStore";
import { cn } from "@/lib/utils";
import { AnimatePresence } from "framer-motion";
import { CallMiniBar } from "@/components/CallMiniBar";
import { CallScreen } from "@/components/CallScreen";
import FullscreenPlayer from "./components/FullscreenPlayer";
import DesktopTopbar from "./components/DesktopTopbar";

const LEFT_COLLAPSED_WIDTH = 72;  // 48px image + 24px padding
const LEFT_EXPANDED_WIDTH = 280;
const RIGHT_COLLAPSED_WIDTH = 40;  // Just arrow button
const RIGHT_EXPANDED_WIDTH = 280;

const MainLayout = () => {
  const [isMobile, setIsMobile] = useState(false);
  const {
    isLeftSidebarCollapsed,
    isRightSidebarCollapsed,
    sidePanelView,
    isFullscreen,
    isFullscreenControlsVisible,
  } = useUIStore();

  useEffect(() => {
    const checkMobile = () => setIsMobile(window.innerWidth < 768);
    checkMobile();
    window.addEventListener("resize", checkMobile);
    return () => window.removeEventListener("resize", checkMobile);
  }, []);

  // Mobile Layout
  if (isMobile) {
    return (
      <div className="h-[100dvh] bg-vibra-bg text-white flex flex-col overflow-hidden">
        <AudioPlayer />
        
        <main className="flex-1 overflow-hidden p-0">
          <Outlet />
        </main>

        <MiniPlayer />
        <BottomNav />

        <AnimatePresence>
          <CallMiniBar />
        </AnimatePresence>

        <CallScreen />
      </div>
    );
  }

  // Desktop Layout with fixed pixel widths
  return (
    <div className="h-screen bg-black text-white flex flex-col">
      <AudioPlayer />

      {/* Global Desktop Topbar (hidden in fullscreen) */}
      {!isFullscreen && <DesktopTopbar />}
      
      <div className={cn("flex-1 flex overflow-hidden p-2", isFullscreen ? "gap-0" : "gap-2 pt-0")}>
        {/* Left Sidebar */}
        <div 
          className={cn(
            "shrink-0 transition-[width,opacity] duration-300 ease-out overflow-hidden will-change-[width]",
            isFullscreen && "opacity-0 pointer-events-none"
          )}
          style={{ 
            width: isFullscreen
              ? 0
              : isLeftSidebarCollapsed
              ? LEFT_COLLAPSED_WIDTH
              : LEFT_EXPANDED_WIDTH 
          }}
        >
          <LeftSidebar />
        </div>

        {/* Main Content */}
        <main className="flex-1 min-w-0 overflow-hidden rounded-lg">
          {isFullscreen ? <FullscreenPlayer /> : <Outlet />}
        </main>

        {/* Right Sidebar */}
        <div 
          className={cn(
            "shrink-0 transition-[width,opacity] duration-300 ease-out overflow-hidden will-change-[width]",
            !isFullscreen && isRightSidebarCollapsed && "hover:!w-[55px]",
            isFullscreen && (isRightSidebarCollapsed || sidePanelView === "nowPlaying") && "opacity-0 pointer-events-none",
            isFullscreen && !isRightSidebarCollapsed && sidePanelView !== "nowPlaying" && "ml-2"
          )}
          style={{ 
            width: isFullscreen
              ? isRightSidebarCollapsed || sidePanelView === "nowPlaying"
                ? 0
                : RIGHT_EXPANDED_WIDTH
              : isRightSidebarCollapsed
              ? RIGHT_COLLAPSED_WIDTH
              : RIGHT_EXPANDED_WIDTH
          }}
        >
          <RightSidebar />
        </div>
      </div>

      {/* Desktop Playback Controls */}
      <div
        className={cn(
          "bg-black",
          isFullscreen
            ? cn(
                "fixed bottom-0 inset-x-0 z-30 transition-transform duration-300 ease-out will-change-transform",
                !isFullscreenControlsVisible && isRightSidebarCollapsed
                  ? "translate-y-full pointer-events-none"
                  : "translate-y-0"
              )
            : "h-20"
        )}
      >
        <PlaybackControls />
      </div>

      <AnimatePresence>
          <CallMiniBar />
      </AnimatePresence>

      <CallScreen />
      
    </div>
  );
};

export default MainLayout;