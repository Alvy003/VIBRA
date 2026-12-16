import { useState, useEffect, useRef, useCallback } from "react";
import { NavLink, useNavigate, useLocation } from "react-router-dom";
import { HomeIcon, Search, MessageCircle, User as UserIcon, X, Users, LayoutGrid } from "lucide-react";
import { SignedIn, SignedOut, SignInButton, useUser } from "@clerk/clerk-react";
import { useChatStore } from "@/stores/useChatStore";
import { useUIStore } from "@/stores/useUIStore";
import { useAuthStore } from "@/stores/useAuthStore";
import { useSearchStore } from "@/stores/useSearchStore";
import { useDebounce } from "@/hooks/useDebounce";
import { TopbarSearchDropdown, UnifiedSuggestionItem } from "./TopbarSearchDropdown";
import { cn } from "@/lib/utils";
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip";

const DesktopTopbar = () => {
  const navigate = useNavigate();
  const location = useLocation();
  const { user } = useUser();
  const { unreadMessagesByUser } = useChatStore();
  const totalUnread = Object.values(unreadMessagesByUser || {}).reduce((a, b) => a + b, 0);
  const { isAdmin } = useAuthStore();
  const {
    sidePanelView,
    isRightSidebarCollapsed,
    setRightSidebarCollapsed,
    setSidePanelView,
  } = useUIStore();

  const isFriendsOpen = !isRightSidebarCollapsed && sidePanelView === "friends";

  const toggleFriendsSidebar = () => {
    if (isRightSidebarCollapsed || sidePanelView !== "friends") {
      setRightSidebarCollapsed(false);
      setSidePanelView("friends");
    } else {
      setRightSidebarCollapsed(true);
    }
  };

  const {
    query: searchQuery,
    setQuery: setSearchQuery,
    fetchSuggestions,
    fetchResults,
    clearSearch,
  } = useSearchStore();
  const [isDropdownOpen, setIsDropdownOpen] = useState(false);
  const [activeIndex, setActiveIndex] = useState(-1);
  const [dropdownItems, setDropdownItems] = useState<UnifiedSuggestionItem[]>([]);
  const searchContainerRef = useRef<HTMLDivElement>(null);
  const searchInputRef = useRef<HTMLInputElement>(null);
  const debouncedQuery = useDebounce(searchQuery, 200);

  const prevPathRef = useRef(location.pathname);

  useEffect(() => {
    const prevPath = prevPathRef.current;
    prevPathRef.current = location.pathname;

    if (location.pathname === "/search") {
      const params = new URLSearchParams(location.search);
      const q = params.get("q") || "";
      if (q && q !== useSearchStore.getState().query) {
        setSearchQuery(q);
      }
    } else if (prevPath === "/search") {
      clearSearch();
    }
  }, [location.pathname, location.search, setSearchQuery, clearSearch]);

  useEffect(() => {
    if (isDropdownOpen && debouncedQuery.trim().length >= 2) {
      fetchSuggestions(debouncedQuery);
    }
  }, [debouncedQuery, isDropdownOpen, fetchSuggestions]);

  useEffect(() => {
    setActiveIndex(-1);
  }, [searchQuery]);

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (
        searchContainerRef.current &&
        !searchContainerRef.current.contains(e.target as Node)
      ) {
        setIsDropdownOpen(false);
      }
    };
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  const submitSearch = useCallback(
    (q: string) => {
      const trimmed = q.trim();
      if (!trimmed) return;
      setSearchQuery(trimmed);
      setIsDropdownOpen(false);
      searchInputRef.current?.blur();
      fetchResults(trimmed);
      navigate(`/search?q=${encodeURIComponent(trimmed)}`);
    },
    [setSearchQuery, fetchResults, navigate]
  );

  const handleSearchChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    setSearchQuery(e.target.value);
    if (!isDropdownOpen) setIsDropdownOpen(true);
  };

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (activeIndex >= 0 && dropdownItems[activeIndex]) {
      const selected = dropdownItems[activeIndex];
      if (selected.kind === "text") {
        submitSearch(selected.text);
        return;
      }
      if (selected.kind === "media") {
        submitSearch(selected.item.title);
        return;
      }
    }
    submitSearch(searchQuery);
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === "Escape") {
      setIsDropdownOpen(false);
      searchInputRef.current?.blur();
      return;
    }
    if (!isDropdownOpen || dropdownItems.length === 0) return;

    if (e.key === "ArrowDown") {
      e.preventDefault();
      setActiveIndex((prev) => (prev + 1) % dropdownItems.length);
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      setActiveIndex((prev) =>
        prev <= 0 ? dropdownItems.length - 1 : prev - 1
      );
    }
  };

  return (
    <TooltipProvider delayDuration={200}>
    <header className="h-14 bg-black px-4 flex items-center justify-between gap-4 shrink-0 select-none">
      {/* Left: Brand Logo */}
      <div className="flex items-center gap-2 min-w-[140px]">
        <NavLink to="/" className="flex items-center group" title="Vibra">
          <img
            src="/vibra-white.png"
            alt="Vibra"
            className="size-10 object-contain group-hover:scale-105 transition-transform"
          />
        </NavLink>
      </div>

      {/* Center: Home + Global Search */}
      <div className="flex items-center gap-2 flex-1 max-w-xl justify-center">
        <Tooltip>
          <TooltipTrigger asChild>
            <span className="inline-flex">
              <NavLink
                to="/"
                end
                className={({ isActive }) =>
                  cn(
                    "size-10 rounded-full flex items-center justify-center transition-colors shrink-0 focus:outline-none",
                    isActive
                      ? "bg-zinc-800 text-white"
                      : "bg-vibra-bg text-vibra-secondary hover:text-white hover:bg-zinc-800"
                  )
                }
                aria-label="Home"
              >
                <HomeIcon className="size-5" />
              </NavLink>
            </span>
          </TooltipTrigger>
          <TooltipContent>Home</TooltipContent>
        </Tooltip>

        <div ref={searchContainerRef} className="relative flex-1 max-w-md">
          <form onSubmit={handleSearchSubmit} className="relative w-full">
            <input
              ref={searchInputRef}
              type="text"
              spellCheck={false}
              value={searchQuery}
              onChange={handleSearchChange}
              onFocus={() => setIsDropdownOpen(true)}
              onKeyDown={handleKeyDown}
              placeholder="What do you want to play?"
              className="peer w-full h-10 pl-10 pr-9 rounded-full bg-vibra-bg hover:bg-zinc-800/90 focus:bg-zinc-800 text-sm text-white placeholder:text-vibra-secondary border-2 border-transparent focus:border-white outline-none transition-colors"
            />
            <Search className="size-4 text-vibra-secondary peer-focus:text-white transition-colors absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            {searchQuery && (
              <button
                type="button"
                onClick={() => {
                  clearSearch();
                  setIsDropdownOpen(true);
                  searchInputRef.current?.focus();
                }}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-vibra-secondary hover:text-white"
                aria-label="Clear search"
              >
                <X className="size-4" />
              </button>
            )}
          </form>

          {isDropdownOpen && (
            <TopbarSearchDropdown
              onClose={() => setIsDropdownOpen(false)}
              onSubmitQuery={submitSearch}
              activeIndex={activeIndex}
              onItemsChange={setDropdownItems}
            />
          )}
        </div>
      </div>

      {/* Right: Admin, Friends Activity, Messages & Profile */}
      <div className="flex items-center gap-2 min-w-[140px] justify-end">
        <SignedIn>
          {isAdmin && (
            <Tooltip>
              <TooltipTrigger asChild>
                <span className="inline-flex">
                  <NavLink
                    to="/admin"
                    className={({ isActive }) =>
                      cn(
                        "size-9 rounded-full flex items-center justify-center transition-colors focus:outline-none",
                        isActive
                          ? "bg-zinc-800 text-white"
                          : "bg-vibra-bg text-vibra-secondary hover:text-white hover:bg-zinc-800"
                      )
                    }
                    aria-label="Admin Dashboard"
                  >
                    <LayoutGrid className="size-4" />
                  </NavLink>
                </span>
              </TooltipTrigger>
              <TooltipContent>Admin Dashboard</TooltipContent>
            </Tooltip>
          )}

          <Tooltip>
            <TooltipTrigger asChild>
              <button
                onClick={toggleFriendsSidebar}
                className={cn(
                  "size-9 rounded-full flex items-center justify-center transition-colors focus:outline-none",
                  isFriendsOpen
                    ? "bg-zinc-800 text-white"
                    : "bg-vibra-bg text-vibra-secondary hover:text-white hover:bg-zinc-800"
                )}
                aria-label="Friend Activity"
              >
                <Users className="size-4" />
              </button>
            </TooltipTrigger>
            <TooltipContent>Friend Activity</TooltipContent>
          </Tooltip>

          <Tooltip>
            <TooltipTrigger asChild>
              <span className="inline-flex">
                <NavLink
                  to="/chat"
                  className={({ isActive }) =>
                    cn(
                      "relative size-9 rounded-full flex items-center justify-center transition-colors focus:outline-none",
                      isActive
                        ? "bg-zinc-800 text-white"
                        : "bg-vibra-bg text-vibra-secondary hover:text-white hover:bg-zinc-800"
                    )
                  }
                  aria-label="Messages"
                >
                  <MessageCircle className="size-4" />
                  {totalUnread > 0 && (
                    <span className="absolute top-1.5 right-1.5 size-2 rounded-full bg-primary" />
                  )}
                </NavLink>
              </span>
            </TooltipTrigger>
            <TooltipContent>Messages</TooltipContent>
          </Tooltip>

          <Tooltip>
            <TooltipTrigger asChild>
              <span className="inline-flex">
                <NavLink
                  to="/profile"
                  className={({ isActive }) =>
                    cn(
                      "size-9 shrink-0 rounded-full overflow-hidden border-2 transition-colors flex items-center justify-center bg-vibra-bg focus:outline-none",
                      isActive ? "border-white" : "border-transparent hover:border-white/40"
                    )
                  }
                  aria-label={user?.fullName || "Profile"}
                >
                  {user?.imageUrl ? (
                    <img
                      src={user.imageUrl}
                      alt={user.fullName || "Profile"}
                      className="w-full h-full object-cover"
                    />
                  ) : (
                    <UserIcon className="size-4 text-vibra-secondary" />
                  )}
                </NavLink>
              </span>
            </TooltipTrigger>
            <TooltipContent>{user?.fullName || "Profile"}</TooltipContent>
          </Tooltip>
        </SignedIn>

        <SignedOut>
          <SignInButton mode="modal">
            <button className="px-4 py-1.5 rounded-full bg-white text-black text-sm font-semibold transition-transform duration-500 ease-out hover:scale-105">
              Log in
            </button>
          </SignInButton>
        </SignedOut>
      </div>
    </header>
    </TooltipProvider>
  );
};

export default DesktopTopbar;
