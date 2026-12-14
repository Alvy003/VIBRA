import { useState, useEffect } from "react";
import { NavLink, useNavigate, useLocation } from "react-router-dom";
import { HomeIcon, Search, MessageCircle, User as UserIcon, X, Users, LayoutGrid } from "lucide-react";
import { SignedIn, SignedOut, SignInButton, useUser } from "@clerk/clerk-react";
import { useChatStore } from "@/stores/useChatStore";
import { useUIStore } from "@/stores/useUIStore";
import { useAuthStore } from "@/stores/useAuthStore";
import { cn } from "@/lib/utils";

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

  const [searchQuery, setSearchQuery] = useState("");

  useEffect(() => {
    if (location.pathname === "/search") {
      const params = new URLSearchParams(location.search);
      const q = params.get("q") || "";
      setSearchQuery(q);
    }
  }, [location.pathname, location.search]);

  const handleSearchChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const value = e.target.value;
    setSearchQuery(value);
    if (value.trim()) {
      navigate(`/search?q=${encodeURIComponent(value)}`);
    } else if (location.pathname === "/search") {
      navigate("/search");
    }
  };

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (searchQuery.trim()) {
      navigate(`/search?q=${encodeURIComponent(searchQuery.trim())}`);
    } else {
      navigate("/search");
    }
  };

  return (
    <header className="h-14 bg-black px-4 flex items-center justify-between gap-4 shrink-0 select-none">
      {/* Left: Brand Logo */}
      <div className="flex items-center gap-2 min-w-[140px]">
        <NavLink to="/" className="flex items-center group" title="Vibra">
          <img
            src="/vibra-white.png"
            alt="Vibra"
            className="size-8 object-contain group-hover:scale-105 transition-transform"
          />
        </NavLink>
      </div>

      {/* Center: Home + Global Search */}
      <div className="flex items-center gap-2 flex-1 max-w-xl justify-center">
        <NavLink
          to="/"
          end
          className={({ isActive }) =>
            cn(
              "size-10 rounded-full flex items-center justify-center transition-colors shrink-0",
              isActive
                ? "bg-zinc-800 text-white"
                : "bg-zinc-900 text-vibra-secondary hover:text-white hover:bg-zinc-800"
            )
          }
          title="Home"
        >
          <HomeIcon className="size-5" />
        </NavLink>

        <form onSubmit={handleSearchSubmit} className="relative flex-1 max-w-md">
          <Search className="size-4 text-vibra-secondary absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            value={searchQuery}
            onChange={handleSearchChange}
            onFocus={() => {
              if (location.pathname !== "/search") {
                navigate(searchQuery.trim() ? `/search?q=${encodeURIComponent(searchQuery)}` : "/search");
              }
            }}
            placeholder="What do you want to play?"
            className="w-full h-10 pl-10 pr-9 rounded-full bg-zinc-900 hover:bg-zinc-800/90 focus:bg-zinc-800 text-sm text-white placeholder:text-vibra-secondary border border-transparent focus:border-white/20 outline-none transition-colors"
          />
          {searchQuery && (
            <button
              type="button"
              onClick={() => {
                setSearchQuery("");
                navigate("/search");
              }}
              className="absolute right-3 top-1/2 -translate-y-1/2 text-vibra-secondary hover:text-white"
              aria-label="Clear search"
            >
              <X className="size-4" />
            </button>
          )}
        </form>
      </div>

      {/* Right: Admin, Friends Activity, Messages & Profile */}
      <div className="flex items-center gap-2 min-w-[140px] justify-end">
        <SignedIn>
          {isAdmin && (
            <NavLink
              to="/admin"
              className={({ isActive }) =>
                cn(
                  "size-9 rounded-full flex items-center justify-center transition-colors",
                  isActive
                    ? "bg-zinc-800 text-white"
                    : "bg-zinc-900 text-vibra-secondary hover:text-white hover:bg-zinc-800"
                )
              }
              title="Admin Dashboard"
            >
              <LayoutGrid className="size-4" />
            </NavLink>
          )}

          <button
            onClick={toggleFriendsSidebar}
            className={cn(
              "size-9 rounded-full flex items-center justify-center transition-colors",
              isFriendsOpen
                ? "bg-zinc-800 text-white"
                : "bg-zinc-900 text-vibra-secondary hover:text-white hover:bg-zinc-800"
            )}
            title="Friend Activity"
            aria-label="Friend Activity"
          >
            <Users className="size-4" />
          </button>

          <NavLink
            to="/chat"
            className={({ isActive }) =>
              cn(
                "relative size-9 rounded-full flex items-center justify-center transition-colors",
                isActive
                  ? "bg-zinc-800 text-white"
                  : "bg-zinc-900 text-vibra-secondary hover:text-white hover:bg-zinc-800"
              )
            }
            title="Messages"
          >
            <MessageCircle className="size-4" />
            {totalUnread > 0 && (
              <span className="absolute top-1.5 right-1.5 size-2 rounded-full bg-primary" />
            )}
          </NavLink>

          <NavLink
            to="/profile"
            className={({ isActive }) =>
              cn(
                "size-9 rounded-full overflow-hidden border-2 transition-colors flex items-center justify-center bg-zinc-900",
                isActive ? "border-white" : "border-transparent hover:border-white/40"
              )
            }
            title={user?.fullName || "Profile"}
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
  );
};

export default DesktopTopbar;
