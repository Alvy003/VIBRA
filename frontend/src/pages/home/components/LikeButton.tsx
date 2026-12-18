// src/pages/home/components/LikeButton.tsx
import { useAuth } from "@clerk/clerk-react";
import { useMusicStore } from "@/stores/useMusicStore";
import { usePlaylistStore } from "@/stores/usePlaylistStore";
import { PlusCircle, CheckCircle2 } from "lucide-react";
import Colors from "@/constants/Colors";
import { useState } from "react";
import { toast } from "react-hot-toast";
import { Song } from "@/types";
import AddToPlaylistDialog from "@/components/AddToPlaylistDialog";

interface LikeButtonProps {
  song: Song;
  /** @deprecated Use `song` prop instead. Kept for backward compat. */
  songId?: string;
  className?: string;
  size?: number;
}

const LikeButton = ({ song, songId: legacySongId, className, size = 5 }: LikeButtonProps) => {
  const { isSignedIn } = useAuth();
  const { likedSongs, likeSong } = useMusicStore();
  const { playlists } = usePlaylistStore();
  const [loading, setLoading] = useState(false);
  const [showAddToPlaylist, setShowAddToPlaylist] = useState(false);

  // Determine the ID to use for matching
  const songId = song?._id || song?.externalId || legacySongId || "";

  // Check if liked — match by _id OR externalId
  const isLiked = likedSongs.some((s) => {
    const likedId = s._id || (s as any).externalId;
    return likedId === songId || (song?.externalId && likedId === song.externalId);
  });

  // Check if song is in any user playlist
  const isInPlaylist = playlists.some((p) =>
    p.songs?.some((s) => {
      const id = typeof s === "string" ? s : s._id || (s as any).externalId;
      return id === songId || (song?.externalId && id === song.externalId);
    })
  );

  const isSaved = isLiked || isInPlaylist;

  const handleClick = async (e: React.MouseEvent) => {
    e.stopPropagation();

    if (!isSignedIn) {
      toast.error("Please sign in to Like Songs");
      return;
    }

    if (isSaved) {
      setShowAddToPlaylist(true);
      return;
    }

    try {
      setLoading(true);
      await likeSong(songId, song);
      toast(
        (t) => (
          <div className="flex items-center gap-4">
            <span>Added to Liked Songs.</span>
            <button
              type="button"
              onClick={() => {
                toast.dismiss(t.id);
                setShowAddToPlaylist(true);
              }}
              className="font-bold text-[#121212] underline underline-offset-2 hover:opacity-75"
            >
              Change
            </button>
          </div>
        ),
        { duration: 3500 }
      );
    } catch (err) {
      console.error("Error liking song:", err);
      toast.error("Failed to add to Liked Songs");
    } finally {
      setLoading(false);
    }
  };

  const sizeClass = `size-${size}`;

  return (
    <>
      <button
        onClick={handleClick}
        disabled={loading}
        className={className || "focus:outline-none"}
        aria-label={isSaved ? "Add to playlist" : "Add to Liked Songs"}
      >
        {isSaved ? (
          <CheckCircle2
            className={`${sizeClass} transition ${loading ? "opacity-50" : ""}`}
            style={{ color: "#000000", fill: Colors.accent }}
          />
        ) : (
          <PlusCircle
            className={`${sizeClass} transition text-vibra-secondary hover:text-white ${loading ? "opacity-50" : ""}`}
          />
        )}
      </button>

      {showAddToPlaylist && (
        <AddToPlaylistDialog
          isOpen={showAddToPlaylist}
          onClose={() => setShowAddToPlaylist(false)}
          song={song}
        />
      )}
    </>
  );
};

export default LikeButton;
