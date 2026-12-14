// src/layout/components/RightSidebar.tsx
import { useUIStore } from "@/stores/useUIStore";
import FriendsActivity from "../components/FriendsActivity" 
import { AnimatePresence, motion } from "framer-motion";
import { PanelRightClose, Users, ChevronLeft, Music2, Maximize2, Minimize2 } from "lucide-react";
import { QueueIcon, SharpDevice } from "@/components/SharpIcons";
import ConnectPanel from "./ConnectPanel";
import NowPlayingPanel from "./NowPlayingPanel";
import { cn } from "@/lib/utils";
import { useState } from "react"; //useMemo
import { useIsTouchDevice } from "@/hooks/useIsTouchDevice";
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import { lazy, Suspense } from "react";
const Queue = lazy(() => import("@/pages/home/components/Queue"));

const RightSidebar = () => {
  const { 
    sidePanelView, 
    isRightSidebarCollapsed, 
    toggleRightSidebar,
    setSidePanelView,
    setIsFullscreen,
    setIsFullscreenLyrics,
    setIsFullscreenControlsVisible,
  } = useUIStore();
  
  const [isHovered, setIsHovered] = useState(false);
  const [isBrowserFullscreen, setIsBrowserFullscreen] = useState(!!document.fullscreenElement);
  const isTouch = useIsTouchDevice();

  const toggleBrowserFullscreen = () => {
    setIsFullscreen(true);
    setIsFullscreenLyrics(false);
    setIsFullscreenControlsVisible(true);
    if (!document.fullscreenElement) {
      document.documentElement.requestFullscreen().catch(() => {});
      setIsBrowserFullscreen(true);
    } else {
      document.exitFullscreen().catch(() => {});
      setIsBrowserFullscreen(false);
    }
  };

  // Calculate online count here
  // const onlineCount = useMemo(
  //   () => users.filter((u) => onlineUsers.has(u.clerkId)).length,
  //   [users, onlineUsers]
  // );

  // COLLAPSED STATE
  if (isRightSidebarCollapsed) {
    return (
      <TooltipProvider>
        <div 
          className="h-full rounded-lg bg-zinc-900 flex items-center justify-center"
          onMouseEnter={() => !isTouch && setIsHovered(true)}
          onMouseLeave={() => !isTouch && setIsHovered(false)}
        >
          <Tooltip delayDuration={0}>
            <TooltipTrigger asChild>
              <button
                onClick={() => {
                  setSidePanelView("nowPlaying");
                  toggleRightSidebar();
                }}
                className="size-10 rounded-lg transition-colors flex items-center justify-center"
              >
                <ChevronLeft className={cn(
                  "size-7 transition-colors",
                  isTouch || isHovered ? "text-white" : "text-vibra-muted"
                )} />
              </button>
            </TooltipTrigger>
            <TooltipContent side="left" sideOffset={12} className="bg-zinc-900 text-white border-zinc-800">
              Expand sidebar
            </TooltipContent>
          </Tooltip>
        </div>
      </TooltipProvider>
    );
  }

  // EXPANDED STATE
  return (
    <TooltipProvider>
      <div 
        className="h-full rounded-lg bg-zinc-900 flex flex-col overflow-hidden group/right"
        onMouseEnter={() => !isTouch && setIsHovered(true)}
        onMouseLeave={() => !isTouch && setIsHovered(false)}
      >
        {/* Header with collapse button */}
        <div className="flex items-center justify-between px-4 py-3">
          <div className="flex items-center gap-1.5">
            <Tooltip delayDuration={0}>
              <TooltipTrigger asChild>
                <button
                  onClick={toggleRightSidebar}
                  className="size-8 rounded-lg hover:bg-zinc-800/60 transition-colors flex items-center justify-center"
                >
                  {isTouch || isHovered ? (
                    <PanelRightClose className="size-5 text-vibra-secondary hover:text-white transition-colors" />
                  ) : (
                    sidePanelView === "queue" ? (
                      <QueueIcon size={16} className="text-vibra-secondary" />
                    ) : sidePanelView === "connect" ? (
                      <SharpDevice size={18} className="text-vibra-secondary" />
                    ) : sidePanelView === "friends" ? (
                      <Users className="size-5 text-vibra-secondary" />
                    ) : (
                      <Music2 className="size-5 text-vibra-secondary" />
                    )
                  )}
                </button>
              </TooltipTrigger>
              <TooltipContent side="left" className="bg-zinc-900 text-white border-zinc-800">
                Collapse sidebar
              </TooltipContent>
            </Tooltip>
            <h2 className="font-bold text-sm text-zinc-300">
              {sidePanelView === "queue"
                ? "Queue"
                : sidePanelView === "connect"
                ? "Connect"
                : sidePanelView === "friends"
                ? "Friend Activity"
                : "Now Playing"}
            </h2>
          </div>
          {sidePanelView === "nowPlaying" && (
            <button
              onClick={toggleBrowserFullscreen}
              className="size-8 rounded-lg hover:bg-zinc-800/60 transition-all flex items-center justify-center text-vibra-secondary hover:text-white opacity-0 group-hover/right:opacity-100"
              title={isBrowserFullscreen ? "Exit browser fullscreen" : "Enter browser fullscreen"}
              aria-label={isBrowserFullscreen ? "Exit browser fullscreen" : "Enter browser fullscreen"}
            >
              {isBrowserFullscreen ? (
                <Minimize2 className="size-4" />
              ) : (
                <Maximize2 className="size-4" />
              )}
            </button>
          )}
        </div>

        {/* Content */}
        <div className="flex-1 min-h-0 relative">
          <AnimatePresence mode="wait">
            {sidePanelView === "queue" ? (
              <motion.div
                key="queue"
                initial={{ opacity: 0, x: 20 }}
                animate={{ opacity: 1, x: 0 }}
                exit={{ opacity: 0, x: -20 }}
                transition={{ duration: 0.15 }}
                className="absolute inset-0"
              >
                <Suspense fallback={null}>
                  <Queue />
                </Suspense>
              </motion.div>
            ) : sidePanelView === "connect" ? (
              <motion.div
                key="connect"
                initial={{ opacity: 0, x: 20 }}
                animate={{ opacity: 1, x: 0 }}
                exit={{ opacity: 0, x: -20 }}
                transition={{ duration: 0.15 }}
                className="absolute inset-0"
              >
                <ConnectPanel />
              </motion.div>
            ) : sidePanelView === "friends" ? (
              <motion.div
                key="friends"
                initial={{ opacity: 0, x: -20 }}
                animate={{ opacity: 1, x: 0 }}
                exit={{ opacity: 0, x: 20 }}
                transition={{ duration: 0.15 }}
                className="absolute inset-0"
              >
                <FriendsActivity />
              </motion.div>
            ) : (
              <motion.div
                key="nowPlaying"
                initial={{ opacity: 0, x: 20 }}
                animate={{ opacity: 1, x: 0 }}
                exit={{ opacity: 0, x: -20 }}
                transition={{ duration: 0.15 }}
                className="absolute inset-0"
              >
                <NowPlayingPanel />
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      </div>
    </TooltipProvider>
  );
};

export default RightSidebar;