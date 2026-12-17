import { useState } from "react";
import { Loader2, Link2, AlertCircle } from "lucide-react";
import {
  VibraModal,
  VibraFloatingInput,
  VibraModalPrimaryButton,
} from "@/components/ui/VibraModal";
import { axiosInstance } from "@/lib/axios";
import { usePlaylistStore } from "@/stores/usePlaylistStore";
import toast from "react-hot-toast";

interface ImportPlaylistDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

type DetectedPlatform = "spotify" | "youtube" | null;

function detectPlatform(url: string): DetectedPlatform {
  const lower = url.trim().toLowerCase();
  if (lower.includes("spotify.com/playlist/")) return "spotify";
  if (
    lower.includes("youtube.com/playlist") ||
    lower.includes("music.youtube.com/playlist")
  ) {
    return "youtube";
  }
  return null;
}

export const ImportPlaylistDialog = ({
  open,
  onOpenChange,
}: ImportPlaylistDialogProps) => {
  const [url, setUrl] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [pendingUpdateMessage, setPendingUpdateMessage] = useState<string | null>(
    null
  );
  const { fetchUserPlaylists } = usePlaylistStore();

  const platform = detectPlatform(url);

  const resetState = () => {
    setUrl("");
    setError(null);
    setPendingUpdateMessage(null);
  };

  const handleClose = () => {
    if (isLoading) return;
    onOpenChange(false);
    resetState();
  };

  const runImport = async (confirmUpdate = false) => {
    const trimmed = url.trim();
    const detected = detectPlatform(trimmed);

    if (!detected) {
      setError(
        "Please enter a valid Spotify or YouTube / YouTube Music playlist link."
      );
      return;
    }

    setError(null);
    setPendingUpdateMessage(null);
    onOpenChange(false);
    toast.success("Importing playlist in background...");

    try {
      const endpoint =
        detected === "spotify"
          ? "/ai-playlists/import/spotify"
          : "/ai-playlists/import/youtube";

      const response = await axiosInstance.post(endpoint, {
        url: trimmed,
        confirmUpdate,
      });

      const {
        playlist,
        status,
        requiresUpdateConfirmation,
        message: serverMessage,
      } = response.data || {};

      if (requiresUpdateConfirmation || status === "update_available") {
        setPendingUpdateMessage(
          serverMessage ||
            "This playlist was already imported. Update from source? This replaces the track list, including edits you made in Vibra."
        );
        onOpenChange(true);
        return;
      }

      // If backend is still populating tracks asynchronously, wait until tracks are ready
      if (playlist?._id && status !== "ready" && (!playlist.songs || playlist.songs.length === 0)) {
        const maxAttempts = 20;
        for (let i = 0; i < maxAttempts; i++) {
          await new Promise((r) => setTimeout(r, 4000));
          try {
            const pollRes = await axiosInstance.get(`/playlists/${playlist._id}`);
            const polled = pollRes.data?.playlist || pollRes.data;
            if (polled?.songs?.length > 0 || polled?.status === "ready") {
              break;
            }
          } catch {
            // ignore transient poll errors
          }
        }
      }

      await fetchUserPlaylists();
      toast.success(
        playlist?.name
          ? `Imported "${playlist.name}"`
          : "Playlist imported!"
      );
      resetState();
    } catch (err: any) {
      const msg =
        err?.response?.data?.message ||
        err?.message ||
        "Failed to import playlist";
      toast.error(msg);
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <VibraModal
      isOpen={open}
      onClose={handleClose}
      title={pendingUpdateMessage ? "Update existing playlist?" : "Import playlist"}
      disabled={isLoading}
      footer={
        pendingUpdateMessage ? (
          <>
            <button
              type="button"
              onClick={handleClose}
              disabled={isLoading}
              className="px-5 py-2.5 rounded-full text-sm font-semibold text-vibra-secondary hover:text-white hover:bg-white/10 transition-colors disabled:opacity-50"
            >
              Keep existing
            </button>
            <VibraModalPrimaryButton
              type="button"
              onClick={() => runImport(true)}
              disabled={isLoading}
            >
              {isLoading ? (
                <span className="flex items-center gap-2">
                  <Loader2 className="w-4 h-4 animate-spin" />
                  Updating...
                </span>
              ) : (
                "Update playlist"
              )}
            </VibraModalPrimaryButton>
          </>
        ) : (
          <VibraModalPrimaryButton
            type="button"
            onClick={() => runImport(false)}
            disabled={isLoading || !url.trim()}
          >
            Import
          </VibraModalPrimaryButton>
        )
      }
    >
      <div className="px-6 py-2 space-y-4">
        {pendingUpdateMessage ? (
          <div className="flex items-start gap-3 p-3.5 rounded-lg bg-white/5 border border-white/10 text-sm text-zinc-200">
            <AlertCircle className="w-5 h-5 text-vibra-accent shrink-0 mt-0.5" />
            <p className="leading-relaxed">{pendingUpdateMessage}</p>
          </div>
        ) : (
          <>
            <VibraFloatingInput
              label="Playlist URL"
              placeholder="https://open.spotify.com/playlist/..."
              value={url}
              onChange={(e) => {
                setUrl(e.target.value);
                if (error) setError(null);
              }}
              onKeyDown={(e) => {
                if (e.key === "Enter" && url.trim() && !isLoading) {
                  runImport(false);
                }
              }}
              disabled={isLoading}
              autoFocus
            />

            <div className="flex items-center justify-between text-xs text-vibra-secondary">
              <span className="flex items-center gap-1.5">
                <Link2 className="w-3.5 h-3.5" />
                Supports Spotify, YouTube & YT Music
              </span>
              {platform && (
                <span className="px-2 py-0.5 rounded-full bg-vibra-accent/15 text-vibra-accent font-medium capitalize">
                  {platform === "youtube" ? "YouTube" : "Spotify"} detected
                </span>
              )}
            </div>

            {error && (
              <p className="text-xs text-red-400 flex items-center gap-1.5">
                <AlertCircle className="w-3.5 h-3.5 shrink-0" />
                {error}
              </p>
            )}
          </>
        )}
      </div>
    </VibraModal>
  );
};
