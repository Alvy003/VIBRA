import { useState, useEffect } from "react";
import { Loader2, Trash2 } from "lucide-react";
import {
  VibraModal,
  VibraFloatingInput,
  VibraFloatingTextarea,
  VibraModalPrimaryButton,
  VibraModalSecondaryButton,
} from "@/components/ui/VibraModal";
import { usePlaylistStore } from "@/stores/usePlaylistStore";
import { Playlist } from "@/types";
import toast from "react-hot-toast";

interface EditPlaylistDialogProps {
  isOpen: boolean;
  onClose: () => void;
  playlist: Playlist;
  onDelete?: () => void;
}

const EditPlaylistDialog = ({ isOpen, onClose, playlist, onDelete }: EditPlaylistDialogProps) => {
  const [name, setName] = useState(playlist.name);
  const [description, setDescription] = useState(playlist.description || "");
  const [isLoading, setIsLoading] = useState(false);
  const [showDeleteConfirm, setShowDeleteConfirm] = useState(false);
  const { updatePlaylist, deletePlaylist } = usePlaylistStore();

  useEffect(() => {
    if (isOpen) {
      setName(playlist.name);
      setDescription(playlist.description || "");
      setShowDeleteConfirm(false);
    }
  }, [isOpen, playlist]);

  const handleSubmit = async () => {
    if (!name.trim()) return;

    setIsLoading(true);
    try {
      await updatePlaylist(playlist._id, {
        name: name.trim(),
        description: description.trim(),
      });
      toast.success("Playlist updated!");
      onClose();
    } catch (error: any) {
      toast.error(error.message || "Failed to update playlist");
    } finally {
      setIsLoading(false);
    }
  };

  const handleDelete = async () => {
    setIsLoading(true);
    try {
      await deletePlaylist(playlist._id);
      toast.success("Playlist deleted");
      onClose();
      onDelete?.();
    } catch {
      toast.error("Failed to delete playlist");
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <VibraModal
      isOpen={isOpen}
      onClose={onClose}
      title={showDeleteConfirm ? "Delete playlist" : "Edit details"}
      disabled={isLoading}
      footer={
        showDeleteConfirm ? (
          <div className="flex items-center justify-end gap-3 w-full">
            <VibraModalSecondaryButton
              onClick={() => setShowDeleteConfirm(false)}
              disabled={isLoading}
            >
              Cancel
            </VibraModalSecondaryButton>
            <button
              onClick={handleDelete}
              disabled={isLoading}
              className="px-6 py-2.5 rounded-full bg-red-600 hover:bg-red-500 text-white font-bold text-sm transition-colors flex items-center justify-center gap-2 disabled:opacity-40"
            >
              {isLoading ? <Loader2 className="w-4 h-4 animate-spin" /> : "Delete"}
            </button>
          </div>
        ) : (
          <div className="flex items-center justify-between w-full">
            <VibraModalSecondaryButton
              onClick={() => setShowDeleteConfirm(true)}
              disabled={isLoading}
              className="text-red-400 border-red-500/30 hover:border-red-500/60 hover:bg-red-500/10"
            >
              <Trash2 className="w-4 h-4" />
              Delete
            </VibraModalSecondaryButton>

            <VibraModalPrimaryButton
              onClick={handleSubmit}
              disabled={isLoading || !name.trim()}
            >
              {isLoading ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  Saving...
                </>
              ) : (
                "Save"
              )}
            </VibraModalPrimaryButton>
          </div>
        )
      }
    >
      {showDeleteConfirm ? (
        <div className="px-6 py-4 flex items-center gap-3">
          <div className="w-10 h-10 rounded-full bg-red-500/10 flex items-center justify-center shrink-0">
            <Trash2 className="w-5 h-5 text-red-500" />
          </div>
          <p className="text-sm text-vibra-secondary leading-relaxed">
            Delete <span className="text-white font-semibold">{playlist.name}</span>? This action cannot be undone.
          </p>
        </div>
      ) : (
        <div className="px-6 py-3 space-y-4">
          <VibraFloatingInput
            id="edit-playlist-name"
            label="Name"
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="Add a name"
            autoFocus
            onKeyDown={(e) => {
              if (e.key === "Enter" && name.trim()) {
                handleSubmit();
              }
            }}
          />

          <VibraFloatingTextarea
            id="edit-playlist-desc"
            label="Description"
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder="Add an optional description"
          />
        </div>
      )}
    </VibraModal>
  );
};

export default EditPlaylistDialog;
