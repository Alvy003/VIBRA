// components/EditAlbumDialog.tsx
import { useState, useEffect, useRef } from "react";
import { motion } from "framer-motion";
import { useMusicStore } from "@/stores/useMusicStore";
import { Loader, ImagePlus, Trash2, Grid2X2 } from "lucide-react";
import { axiosInstance } from "@/lib/axios";
import toast from "react-hot-toast";
import { Album } from "@/types";
import AlbumThumbnail from "./AlbumThumbnail";
import { cn } from "@/lib/utils";
import {
  VibraModal,
  VibraFloatingInput,
  VibraModalPrimaryButton,
} from "@/components/ui/VibraModal";

interface EditAlbumDialogProps {
  isOpen: boolean;
  onClose: () => void;
  album: Album;
}

const EditAlbumDialog = ({ isOpen, onClose, album }: EditAlbumDialogProps) => {
  const { fetchAlbums, fetchAlbumById, updateAlbum, toggleAlbumActive } = useMusicStore();
  const [formData, setFormData] = useState({
    title: album.title,
    artist: album.artist,
    releaseYear: album.releaseYear,
  });
  const [isLoading, setIsLoading] = useState(false);
  const [isImageLoading, setIsImageLoading] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (isOpen) {
      setFormData({
        title: album.title,
        artist: album.artist,
        releaseYear: album.releaseYear,
      });
    }
  }, [isOpen, album]);

  const handleReplaceImage = () => {
    fileInputRef.current?.click();
  };

  const handleImageSelected = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const formData = new FormData();
    formData.append("imageFile", file);

    try {
      setIsImageLoading(true);
      await axiosInstance.patch(`/admin/albums/${album._id}/image`, formData, {
        headers: { "Content-Type": "multipart/form-data" },
      });

      await fetchAlbumById(album._id);
      await fetchAlbums();
      
      toast.custom(
        <motion.div
          initial={{ y: 30, opacity: 0 }}
          animate={{ y: 0, opacity: 1 }}
          className="bg-primary/90 text-white px-4 py-2 rounded-full shadow-lg border border-primary/20"
        >
          <span className="text-sm">Playlist artwork updated</span>
        </motion.div>,
        { duration: 1500 }
      );
    } catch (err: any) {
      toast.error(err.response?.data?.message || "Failed to update artwork");
    } finally {
      setIsImageLoading(false);
      if (fileInputRef.current) {
        fileInputRef.current.value = "";
      }
    }
  };

  const handleRemoveImage = async () => {
    try {
      setIsImageLoading(true);

      await axiosInstance.patch(`/admin/albums/${album._id}`, {
        imageUrl: null,
      });

      await fetchAlbumById(album._id);
      await fetchAlbums();

      toast.custom(
        <motion.div
          initial={{ y: 30, opacity: 0 }}
          animate={{ y: 0, opacity: 1 }}
          className="bg-vibra-bg/95 text-white px-4 py-2 rounded-full shadow-lg border border-white/10"
        >
          <span className="text-sm">Playlist artwork removed</span>
        </motion.div>,
        { duration: 1500 }
      );
    } catch (err: any) {
      toast.error(err.response?.data?.message || "Failed to remove artwork");
    } finally {
      setIsImageLoading(false);
    }
  };

  const handleToggleMosaic = async () => {
    try {
      await updateAlbum(album._id, {
        useMosaicCover: !album.useMosaicCover,
      });
      await fetchAlbumById(album._id);
    } catch (err) {
      toast.error("Failed to update mosaic setting");
    }
  };

  const handleSubmit = async () => {
    if (!formData.title.trim() || !formData.artist.trim()) return;

    setIsLoading(true);
    try {
      await updateAlbum(album._id, formData);

      // 🔑 refresh BOTH
      await fetchAlbumById(album._id);
      await fetchAlbums(true);
      
      
      toast.custom(
        <motion.div
          initial={{ y: 30, opacity: 0 }}
          animate={{ y: 0, opacity: 1 }}
          className="bg-primary/90 text-white px-4 py-2 rounded-full shadow-lg border border-primary/20"
        >
          <span className="text-sm">Playlist updated successfully</span>
        </motion.div>,
        { duration: 1500 }
      );
      onClose();
    } catch (error: any) {
      console.error("Error updating album:", error);
      toast.error(error.response?.data?.message || "Failed to update album");
    } finally {
      setIsLoading(false);
    }
  };

  const handleClose = (e?: React.MouseEvent) => {
    if (e) {
      e.preventDefault();
      e.stopPropagation();
    }
    onClose();
  };

  if (!isOpen) return null;

  return (
    <VibraModal
      isOpen={isOpen}
      onClose={handleClose}
      title="Edit details"
      subtitle={album.title}
      disabled={isLoading}
      footer={
        <VibraModalPrimaryButton
          onClick={handleSubmit}
          disabled={isLoading || !formData.title.trim() || !formData.artist.trim()}
        >
          {isLoading ? (
            <>
              <Loader className="w-4 h-4 animate-spin" />
              Saving...
            </>
          ) : (
            "Save"
          )}
        </VibraModalPrimaryButton>
      }
    >
      <input
        ref={fileInputRef}
        type="file"
        accept="image/*"
        hidden
        onChange={handleImageSelected}
      />

      {/* Content */}
      <div className="px-6 py-3 max-h-[450px] overflow-y-auto no-scrollbar space-y-4">
        {/* Album Artwork Section */}
        <div className="flex gap-4">
          {/* Thumbnail */}
          <div className="relative shrink-0">
            <div className="w-24 h-24 rounded-lg bg-[#3e3e3e] flex items-center justify-center overflow-hidden shadow-lg">
              {isImageLoading ? (
                <Loader className="w-6 h-6 text-primary animate-spin" />
              ) : album.imageUrl ? (
                <img
                  src={album.imageUrl}
                  alt={album.title}
                  className="w-full h-full object-cover"
                />
              ) : (
                <AlbumThumbnail
                  imageUrl={album.imageUrl}
                  previewImages={album.previewImages}
                  title={album.title}
                  useMosaicCover={album.useMosaicCover}
                  className="w-full h-full object-cover"
                />
              )}
            </div>
          </div>

          {/* Artwork Actions */}
          <div className="flex-1 flex flex-col justify-center gap-2">
            <button
              onClick={handleReplaceImage}
              disabled={isImageLoading}
              className="flex items-center gap-2 px-3 py-2 rounded-md bg-[#3e3e3e] hover:bg-[#464646] text-white text-sm transition-colors disabled:opacity-50"
            >
              <ImagePlus className="w-4 h-4 text-primary" />
              {album.imageUrl ? "Replace Artwork" : "Add Artwork"}
            </button>

            {album.imageUrl && (
              <button
                onClick={handleRemoveImage}
                disabled={isImageLoading}
                className="flex items-center gap-2 px-3 py-2 rounded-md bg-[#3e3e3e]/70 hover:bg-red-500/15 text-vibra-secondary hover:text-red-400 text-sm transition-colors disabled:opacity-50"
              >
                <Trash2 className="w-4 h-4" />
                Remove Artwork
              </button>
            )}

            {/* Active Toggle */}
            <div className="flex items-center justify-between px-1 py-1.5">
              <div>
                <p className="text-sm text-white">Visible in Library</p>
                <p className="text-xs text-vibra-muted">Toggle visibility for users</p>
              </div>
              <button
                onClick={async () => {
                  await toggleAlbumActive(album._id);
                  await fetchAlbumById(album._id);
                  await fetchAlbums(true);
                }}
                className={cn(
                  "relative w-11 h-6 rounded-full transition-colors",
                  album.isActive !== false ? "bg-primary" : "bg-[#3e3e3e]"
                )}
              >
                <div className={cn(
                  "absolute top-0.5 w-5 h-5 rounded-full bg-white transition-transform",
                  album.isActive !== false ? "translate-x-5" : "translate-x-0.5"
                )} />
              </button>
            </div>

            {/* Mosaic Toggle */}
            <button
              onClick={handleToggleMosaic}
              className={`flex items-center gap-2 px-3 py-2 rounded-md text-sm transition-colors ${
                album.useMosaicCover
                  ? "bg-primary/20 text-primary"
                  : "bg-[#3e3e3e]/70 text-vibra-secondary hover:bg-[#464646]"
              }`}
            >
              <Grid2X2 className="w-4 h-4" />
              Mosaic Cover
              {album.useMosaicCover && (
                <span className="ml-auto text-[10px] bg-primary/30 px-1.5 py-0.5 rounded">ON</span>
              )}
            </button>
          </div>
        </div>

        {/* Form Fields */}
        <div className="space-y-4 pt-2">
          <VibraFloatingInput
            id="album-title"
            label="Title"
            value={formData.title}
            onChange={(e) =>
              setFormData((prev) => ({ ...prev, title: e.target.value }))
            }
            placeholder="Album title"
          />

          <VibraFloatingInput
            id="album-artist"
            label="Artist"
            value={formData.artist}
            onChange={(e) =>
              setFormData((prev) => ({ ...prev, artist: e.target.value }))
            }
            placeholder="Artist name"
          />

          <VibraFloatingInput
            id="album-year"
            label="Release Year"
            type="number"
            value={formData.releaseYear}
            onChange={(e) =>
              setFormData((prev) => ({
                ...prev,
                releaseYear: parseInt(e.target.value) || new Date().getFullYear(),
              }))
            }
            placeholder="Release year"
            min="1900"
            max={new Date().getFullYear() + 1}
          />
        </div>
      </div>
    </VibraModal>
  );
};

export default EditAlbumDialog;