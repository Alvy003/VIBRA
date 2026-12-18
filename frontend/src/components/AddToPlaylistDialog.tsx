import { useState, useEffect, useCallback } from "react";
import { motion } from "framer-motion";
import { usePlaylistStore } from "@/stores/usePlaylistStore";
import { ListMusic, Check, Music, Loader, Plus, Heart } from "lucide-react";
import { useMusicStore } from "@/stores/useMusicStore";
import Colors from "@/constants/Colors";
import toast from "react-hot-toast";
import { Song, Playlist } from "@/types";
import { axiosInstance } from "@/lib/axios";
import {
  VibraModal,
  VibraFloatingInput,
  VibraModalPrimaryButton,
  VibraModalSecondaryButton,
} from "@/components/ui/VibraModal";

interface AddToPlaylistDialogProps {
  isOpen: boolean;
  onClose: () => void;
  song: Song;
}

const AddToPlaylistDialog = ({ isOpen, onClose, song }: AddToPlaylistDialogProps) => {
//   const { createPlaylist } = usePlaylistStore();
  
  // Completely local state - no store dependencies for list
  const [localPlaylists, setLocalPlaylists] = useState<Playlist[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [isSaving, setIsSaving] = useState<string | null>(null);
  const [showCreate, setShowCreate] = useState(false);
  const [newPlaylistName, setNewPlaylistName] = useState("");
  const [isInitialized, setIsInitialized] = useState(false);
  const { likedSongs, likeSong, unlikeSong } = useMusicStore();

  const songId = song?._id || (song as any)?.externalId || "";
  const isLiked = likedSongs.some((s) => {
    const id = s._id || (s as any).externalId;
    return id === songId || ((song as any)?.externalId && id === (song as any).externalId);
  });

  const handleToggleLiked = async () => {
    if (!songId || isSaving) return;
    setIsSaving("liked");
    try {
      if (isLiked) {
        await unlikeSong(songId);
        toast.success("Removed from Liked Songs");
      } else {
        await likeSong(songId, song);
        toast.success("Added to Liked Songs");
      }
    } catch {
      toast.error("Failed to update Liked Songs");
    } finally {
      setIsSaving(null);
    }
  };

  // Fetch playlists directly - bypassing store to avoid re-renders
  useEffect(() => {
    if (isOpen && !isInitialized) {
      setIsLoading(true);
      setIsInitialized(true);
      
      axiosInstance.get("/playlists/my-playlists")
        .then((res) => {
          setLocalPlaylists(res.data);
        })
        .catch((err) => {
          console.error("Failed to fetch playlists:", err);
        })
        .finally(() => {
          setIsLoading(false);
        });
    }
    
    // Reset when dialog closes
    if (!isOpen) {
      setIsInitialized(false);
      setShowCreate(false);
      setNewPlaylistName("");
      setIsSaving(null);
      // Keep localPlaylists to avoid flash on reopen
    }
  }, [isOpen, isInitialized]);

  const isSongInPlaylist = useCallback(
    (playlistId: string) => {
      const playlist = localPlaylists.find((p) => p._id === playlistId);
      return playlist?.songs?.some((s) => s._id === song._id) || false;
    },
    [localPlaylists, song._id]
  );

  const handleTogglePlaylist = async (playlistId: string) => {
    const isInPlaylist = isSongInPlaylist(playlistId);
    setIsSaving(playlistId);
  
    try {
      if (isInPlaylist) {
        const res = await axiosInstance.patch(`/playlists/${playlistId}/songs`, {
          op: "remove",
          songId: song._id,
        });
        setLocalPlaylists((prev) =>
          prev.map((p) => (p._id === playlistId ? res.data : p))
        );
        toast.custom(
          <motion.div
            initial={{ y: 30, opacity: 0 }}
            animate={{ y: 0, opacity: 1 }}
            className="bg-vibra-bg/95 text-white px-4 py-2 rounded-full shadow-lg border border-white/10"
          >
            <span className="text-sm">Removed from playlist</span>
          </motion.div>,
          { duration: 1500 }
        );
      } else {
        // Send songData for external songs so backend can create a Song document
        const isExternal = !/^[0-9a-fA-F]{24}$/.test(song._id);
        const res = await axiosInstance.patch(`/playlists/${playlistId}/songs`, {
          op: "add",
          songId: song._id,
          ...(isExternal && {
            songData: {
              title: song.title,
              artist: song.artist,
              imageUrl: song.imageUrl,
              audioUrl: song.audioUrl,
              streamUrl: (song as any).streamUrl || song.audioUrl,
              duration: song.duration,
              videoId: (song as any).videoId || null,
              language: (song as any).language || null,
            },
          }),
        });
        setLocalPlaylists((prev) =>
          prev.map((p) => (p._id === playlistId ? res.data : p))
        );
        toast.custom(
          <motion.div
            initial={{ y: 30, opacity: 0 }}
            animate={{ y: 0, opacity: 1 }}
            className="bg-primary/90 text-white px-4 py-2 rounded-full shadow-lg border border-primary/20"
          >
            <span className="text-sm">Added to playlist</span>
          </motion.div>,
          { duration: 1500 }
        );
      }
    } catch (error) {
      console.error("Failed to update playlist:", error);
      toast.error("Failed to update playlist");
    } finally {
      setIsSaving(null);
    }
  };

  const handleCreateAndAdd = async () => {
    if (!newPlaylistName.trim()) return;
    setIsSaving("new");
  
    try {
      const createRes = await axiosInstance.post("/playlists", {
        name: newPlaylistName.trim(),
      });
      const newPlaylist = createRes.data;
  
      const isExternal = !/^[0-9a-fA-F]{24}$/.test(song._id);
      const addRes = await axiosInstance.patch(
        `/playlists/${newPlaylist._id}/songs`,
        {
          op: "add",
          songId: song._id,
          ...(isExternal && {
            songData: {
              title: song.title,
              artist: song.artist,
              imageUrl: song.imageUrl,
              audioUrl: song.audioUrl,
              streamUrl: (song as any).streamUrl || song.audioUrl,
              duration: song.duration,
              videoId: (song as any).videoId || null,
              language: (song as any).language || null,
            },
          }),
        }
      );
  
      setLocalPlaylists((prev) => [addRes.data, ...prev]);
      usePlaylistStore.getState().fetchUserPlaylists();
      toast.success("Created playlist and added song!");
      setShowCreate(false);
      setNewPlaylistName("");
    } catch (error: any) {
      console.error("Failed to create playlist:", error);
      toast.error(error.response?.data?.message || "Failed to create playlist");
    } finally {
      setIsSaving(null);
    }
  };

  const handleClose = (e?: React.MouseEvent) => {
    if (e) {
      e.preventDefault();
      e.stopPropagation();
    }
    
    // Sync changes back to store when closing
    usePlaylistStore.getState().fetchUserPlaylists();
    onClose();
  };

  return (
    <VibraModal
      isOpen={isOpen}
      onClose={handleClose}
      title="Add to playlist"
      subtitle={song.title}
      maxWidthClass="max-w-md"
      footer={
        <VibraModalPrimaryButton onClick={handleClose}>
          Done
        </VibraModalPrimaryButton>
      }
    >
      {/* Content */}
      <div className="px-4 py-2 max-h-[350px] overflow-y-auto no-scrollbar">
        {isLoading ? (
          <div className="flex items-center justify-center py-12">
            <Loader className="w-6 h-6 text-primary animate-spin" />
          </div>
        ) : (
          <div className="space-y-1">
            {/* Create New Button */}
            {!showCreate ? (
              <button
                onClick={() => setShowCreate(true)}
                className="w-full flex items-center gap-3 p-2.5 rounded-lg hover:bg-white/10 transition-all"
              >
                <div className="w-11 h-11 rounded-md bg-[#3e3e3e] flex items-center justify-center">
                  <Plus className="w-5 h-5 text-vibra-secondary" />
                </div>
                <span className="text-sm font-medium text-white">Create New Playlist</span>
              </button>
            ) : (
              <div className="p-3 rounded-lg bg-white/5 border border-white/10 space-y-3 my-1">
                <VibraFloatingInput
                  id="inline-new-playlist"
                  label="Playlist name"
                  value={newPlaylistName}
                  onChange={(e) => setNewPlaylistName(e.target.value)}
                  placeholder="Playlist name"
                  autoFocus
                  onKeyDown={(e) => {
                    if (e.key === "Enter" && newPlaylistName.trim()) {
                      handleCreateAndAdd();
                    }
                    if (e.key === "Escape") {
                      setShowCreate(false);
                      setNewPlaylistName("");
                    }
                  }}
                />
                <div className="flex justify-end gap-2">
                  <VibraModalSecondaryButton
                    onClick={() => {
                      setShowCreate(false);
                      setNewPlaylistName("");
                    }}
                    className="px-4 py-1.5 text-xs"
                  >
                    Cancel
                  </VibraModalSecondaryButton>
                  <VibraModalPrimaryButton
                    onClick={handleCreateAndAdd}
                    disabled={!newPlaylistName.trim() || isSaving === "new"}
                    className="px-5 py-1.5 text-xs"
                  >
                    {isSaving === "new" ? <Loader className="w-3.5 h-3.5 animate-spin" /> : "Create & Add"}
                  </VibraModalPrimaryButton>
                </div>
              </div>
            )}

            {/* Liked Songs Row */}
            <button
              type="button"
              onClick={handleToggleLiked}
              disabled={isSaving === "liked"}
              className="w-full flex items-center justify-between p-2.5 rounded-lg hover:bg-white/10 transition-all group"
            >
              <div className="flex items-center gap-3 min-w-0">
                <div
                  className="w-11 h-11 rounded-md flex items-center justify-center shrink-0"
                  style={{ background: `linear-gradient(135deg, ${Colors.primaryDark}, ${Colors.accent})` }}
                >
                  <Heart className="w-5 h-5 text-white fill-white" />
                </div>
                <div className="text-left min-w-0">
                  <p className="text-sm font-medium text-white truncate">Liked Songs</p>
                  <p className="text-xs text-vibra-secondary">
                    {(() => {
                      const count = likedSongs.filter((s: any) => s.externalId?.startsWith("jiosaavn_")).length;
                      return `${count} ${count === 1 ? "song" : "songs"}`;
                    })()}
                  </p>
                </div>
              </div>
              <div className="shrink-0 ml-2">
                {isSaving === "liked" ? (
                  <Loader className="w-5 h-5 animate-spin text-vibra-secondary" />
                ) : isLiked ? (
                  <div className="w-6 h-6 rounded-full bg-vibra-accent flex items-center justify-center">
                    <Check className="w-3.5 h-3.5 text-black stroke-[3]" />
                  </div>
                ) : (
                  <div className="w-6 h-6 rounded-full border-2 border-zinc-500 group-hover:border-white transition-colors" />
                )}
              </div>
            </button>

            {/* Empty State */}
            {localPlaylists.length === 0 && !showCreate && !isLoading && (
              <div className="text-center py-8 text-vibra-muted">
                <Music className="w-11 h-11 mx-auto mb-2 opacity-50" />
                <p className="text-sm">No playlists yet</p>
                <p className="text-xs mt-1">Create one to get started</p>
              </div>
            )}

            {/* Playlist List */}
            {localPlaylists.map((playlist) => {
              const isInPlaylist = isSongInPlaylist(playlist._id);
              const isModifying = isSaving === playlist._id;

              return (
                <button
                  key={playlist._id}
                  onClick={() => handleTogglePlaylist(playlist._id)}
                  disabled={!!isSaving}
                  className={`w-full flex items-center gap-3 p-2.5 rounded-lg transition-all duration-200 hover:bg-white/10 ${
                    isSaving ? "opacity-70" : ""
                  }`}
                >
                  {/* Thumbnail */}
                  <div className="w-11 h-11 rounded-md bg-[#3e3e3e] flex items-center justify-center overflow-hidden shrink-0">
                    {playlist.imageUrl ? (
                      <img src={playlist.imageUrl} alt="" className="w-full h-full object-cover" />
                    ) : playlist.songs && playlist.songs.length > 0 && playlist.songs[0].imageUrl ? (
                      <img src={playlist.songs[0].imageUrl} alt="" className="w-full h-full object-cover" />
                    ) : (
                      <ListMusic className="w-5 h-5 text-vibra-muted" />
                    )}
                  </div>

                  {/* Info */}
                  <div className="flex-1 text-left min-w-0">
                    <p className="text-sm font-medium text-white line-clamp-1">{playlist.name}</p>
                    <p className="text-xs text-vibra-secondary">{playlist.songs?.length || 0} songs</p>
                  </div>

                  {/* Checkbox */}
                  <div
                    className={`w-5 h-5 rounded-full flex items-center justify-center shrink-0 transition-all duration-200 ${
                      isInPlaylist
                        ? "bg-primary"
                        : "border-2 border-white/30"
                    }`}
                  >
                    {isModifying ? (
                      <Loader className="w-3 h-3 text-white animate-spin" />
                    ) : isInPlaylist ? (
                      <Check className="w-3.5 h-3.5 text-black" strokeWidth={3} />
                    ) : null}
                  </div>
                </button>
              );
            })}
          </div>
        )}
      </div>
    </VibraModal>
  );
};

export default AddToPlaylistDialog;