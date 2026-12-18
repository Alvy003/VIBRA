// src/components/SaveToLibraryButton.tsx
import { useState } from "react";
import { useSavedItemsStore, SavedItem } from "@/stores/useSavedItemsStore";
import { useUser } from "@clerk/clerk-react";
import { PlusCircle, CheckCircle2 } from "lucide-react";
import Colors from "@/constants/Colors";
import { cn } from "@/lib/utils";
import { motion, AnimatePresence } from "framer-motion";
import toast from "react-hot-toast";

interface SaveToLibraryButtonProps {
  itemData: Omit<SavedItem, "_id" | "userId" | "createdAt">;
  variant?: "icon" | "button" | "follow";
  size?: "sm" | "md" | "lg"; // sm = sticky header, md = compact action bar, lg = full action bar
  className?: string;
}

const SaveToLibraryButton = ({ 
  itemData, 
  variant = "icon", 
  size = "md",
  className 
}: SaveToLibraryButtonProps) => {
  const { isSignedIn } = useUser();
  const { saveItem, unsaveItem, isSaved } = useSavedItemsStore();
  const [isSaving, setIsSaving] = useState(false);
  const saved = isSaved(itemData.externalId);

  const handleToggle = async (e: React.MouseEvent) => {
    e.stopPropagation();
    e.preventDefault();

    if (!isSignedIn) {
      toast.error("Sign in to save to library");
      return;
    }

    if (isSaving) return;

    setIsSaving(true);
    try {
      if (saved) {
        await unsaveItem(itemData.externalId);
        toast.success(
          variant === "follow" ? `Unfollowed ${itemData.title}` : "Removed from library"
        );
      } else {
        await saveItem(itemData);
        toast.success(
          variant === "follow" ? `Following ${itemData.title}` : "Saved to library"
        );
      }
    } catch {
      toast.error("Something went wrong");
    } finally {
      setIsSaving(false);
    }
  };

  // Size mappings to match Action Bar / Sticky Header buttons
  const sizeClasses = {
    sm: "w-8 h-8",      // Sticky header compact
    md: "w-10 h-10",    // Action bar compact
    lg: "w-12 h-12",    // Action bar full
  };

  const iconSizeClasses = {
    sm: "w-6 h-6",
    md: "w-7 h-7",
    lg: "w-8 h-8",
  };

  if (variant === "follow") {
    return (
      <button
        type="button"
        onClick={handleToggle}
        disabled={isSaving}
        className={cn(
          "px-4 py-1.5 rounded-full text-xs font-bold tracking-wide border transition-all duration-200 hover:scale-105 active:scale-95",
          saved
            ? "border-white/40 text-white hover:border-white"
            : "border-white/30 text-white hover:border-white",
          isSaving && "opacity-50",
          className
        )}
      >
        {saved ? "Following" : "Follow"}
      </button>
    );
  }

  return (
    <button
      onClick={handleToggle}
      disabled={isSaving}
      className={cn(
        "rounded-full transition-all duration-300 ease-out flex items-center justify-center hover:scale-105 active:scale-95",
        sizeClasses[size],
        isSaving && "opacity-50",
        className
      )}
      title={saved ? "Remove from library" : "Save to library"}
      data-variant={variant}
    >
      <AnimatePresence mode="wait">
        <motion.div
          key={saved ? "saved" : "unsaved"}
          initial={{ scale: 0.5, opacity: 0 }}
          animate={{ scale: 1, opacity: 1 }}
          exit={{ scale: 0.5, opacity: 0 }}
          transition={{ duration: 0.15 }}
          className="flex items-center justify-center"
        >
          {saved ? (
            <CheckCircle2
              className={iconSizeClasses[size]}
              style={{ color: "#000000", fill: Colors.accent }}
            />
          ) : (
            <PlusCircle
              className={cn(iconSizeClasses[size], "text-vibra-secondary hover:text-white transition-colors")}
            />
          )}
        </motion.div>
      </AnimatePresence>
    </button>
  );
};

export default SaveToLibraryButton;