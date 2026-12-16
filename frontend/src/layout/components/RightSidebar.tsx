// src/layout/components/RightSidebar.tsx
import { useUIStore } from "@/stores/useUIStore";
import FriendsActivity from "../components/FriendsActivity" 
import { AnimatePresence, motion } from "framer-motion";
import { PanelRightClose, ChevronLeft, Maximize2, Minimize2 } from "lucide-react";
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
          onClick={() => {
            setSidePanelView("nowPlaying");
            toggleRightSidebar();
          }}
          className="relative h-full rounded-lg bg-vibra-bg flex items-center justify-center overflow-hidden group/collapsed cursor-pointer"
          onMouseEnter={() => !isTouch && setIsHovered(true)}
          onMouseLeave={() => !isTouch && setIsHovered(false)}
          role="button"
          tabIndex={0}
          aria-label="Expand sidebar"
        >
          {/* Low-opacity Now Playing peek on hover */}
          <div className="absolute inset-0 w-[300px] opacity-0 group-hover/collapsed:opacity-20 transition-opacity duration-300 pointer-events-none select-none overflow-hidden pt-2">
            <NowPlayingPanel />
          </div>

          <Tooltip delayDuration={0}>
            <TooltipTrigger asChild>
              <button
                onClick={() => {
                  setSidePanelView("nowPlaying");
                  toggleRightSidebar();
                }}
                className="relative z-10 size-10 rounded-lg transition-colors flex items-center justify-center"
              >
                <ChevronLeft className={cn(
                  "size-7 transition-colors",
                  isTouch || isHovered ? "text-white" : "text-vibra-muted"
                )} />
              </button>
            </TooltipTrigger>
            <TooltipContent side="top" sideOffset={5} align="end">
              Expand Now Playing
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
        className="h-full rounded-lg bg-vibra-bg flex flex-col overflow-hidden group/right"
        onMouseEnter={() => !isTouch && setIsHovered(true)}
        onMouseLeave={() => !isTouch && setIsHovered(false)}
      >
        {/* Header with collapse button */}
        <div className="flex items-center justify-between px-4 py-3">
          <div className="flex items-center">
            <Tooltip delayDuration={0}>
              <TooltipTrigger asChild>
                <button
                  onClick={toggleRightSidebar}
                  className={cn(
                    "inline-flex items-center overflow-hidden transition-all duration-200 ease-out group",
                    isTouch || isHovered
                      ? "w-5 mr-2.5 opacity-100 translate-x-0"
                      : "w-0 mr-0 opacity-0 -translate-x-2"
                  )}
                >
                  <PanelRightClose className="size-5 shrink-0 text-vibra-secondary group-hover:text-white transition-colors" />
                </button>
              </TooltipTrigger>
              <TooltipContent side="top" sideOffset={10}>
                Collapse sidebar
              </TooltipContent>
            </Tooltip>
            <h2 className="font-bold text-base text-white">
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
            <Tooltip delayDuration={0}>
              <TooltipTrigger asChild>
                <button
                  onClick={toggleBrowserFullscreen}
                  className="size-8 rounded-lg hover:bg-zinc-800/60 transition-all flex items-center justify-center text-vibra-secondary hover:text-white opacity-0 group-hover/right:opacity-100"
                  aria-label={isBrowserFullscreen ? "Exit browser fullscreen" : "Enter browser fullscreen"}
                >
                  {isBrowserFullscreen ? (
                    <Minimize2 className="size-4" />
                  ) : (
                    <Maximize2 className="size-4" />
                  )}
                </button>
              </TooltipTrigger>
              <TooltipContent side="top" sideOffset={10} align="end">
                {isBrowserFullscreen ? "Exit browser fullscreen" : "Enter browser fullscreen"}
              </TooltipContent>
            </Tooltip>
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