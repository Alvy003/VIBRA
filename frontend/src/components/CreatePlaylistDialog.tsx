import { useState } from "react";
import { Plus, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  VibraModal,
  VibraFloatingInput,
  VibraFloatingTextarea,
  VibraModalPrimaryButton,
} from "@/components/ui/VibraModal";
import { usePlaylistStore } from "@/stores/usePlaylistStore";
import toast from "react-hot-toast";

interface CreatePlaylistDialogProps {
  open?: boolean;
  onOpenChange?: (open: boolean) => void;
  hideTrigger?: boolean;
}

export const CreatePlaylistDialog = ({
  open,
  onOpenChange,
  hideTrigger = false,
}: CreatePlaylistDialogProps = {}) => {
  const [internalOpen, setInternalOpen] = useState(false);
  const isControlled = open !== undefined;
  const isOpen = isControlled ? open : internalOpen;
  const setIsOpen = (val: boolean) => {
    if (!isControlled) setInternalOpen(val);
    onOpenChange?.(val);
  };
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const { createPlaylist } = usePlaylistStore();

  const handleSubmit = async () => {
    if (!name.trim()) return;

    setIsLoading(true);
    try {
      await createPlaylist(name.trim(), description.trim());
      setIsOpen(false);
      setName("");
      setDescription("");
      toast.success("Playlist created!");
    } catch (error: any) {
      toast.error(error.message || "Failed to create playlist");
    } finally {
      setIsLoading(false);
    }
  };

  const handleClose = () => {
    if (!isLoading) {
      setIsOpen(false);
      setName("");
      setDescription("");
    }
  };

  const handleOpen = (e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setIsOpen(true);
  };

  return (
    <>
      {!hideTrigger && (
        <Button
          variant="ghost"
          size="icon"
          onClick={handleOpen}
          className="h-8 w-8 text-vibra-secondary p-2 md:p-0 md:bg-transparent rounded-full font-semibold active:text-white"
        >
          <Plus className="size-5" />
        </Button>
      )}

      <VibraModal
        isOpen={isOpen}
        onClose={handleClose}
        title="Create playlist"
        disabled={isLoading}
        footer={
          <VibraModalPrimaryButton
            onClick={handleSubmit}
            disabled={isLoading || !name.trim()}
          >
            {isLoading ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin" />
                Creating...
              </>
            ) : (
              "Create"
            )}
          </VibraModalPrimaryButton>
        }
      >
        <div className="px-6 py-3 space-y-4">
          <VibraFloatingInput
            id="create-playlist-name"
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
            id="create-playlist-desc"
            label="Description"
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder="Add an optional description"
          />
        </div>
      </VibraModal>
    </>
  );
};
