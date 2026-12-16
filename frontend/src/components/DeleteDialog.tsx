import { AlertTriangle } from "lucide-react";
import {
  VibraModal,
  VibraModalSecondaryButton,
} from "@/components/ui/VibraModal";

interface DeleteDialogProps {
  isOpen: boolean;
  onClose: () => void;
  onConfirm: () => void;
  title?: string;
  message?: string;
}

export function DeleteDialog({
  isOpen,
  onClose,
  onConfirm,
  title = "Delete Message",
  message = "Are you sure you want to delete this message? This action cannot be undone.",
}: DeleteDialogProps) {
  return (
    <VibraModal
      isOpen={isOpen}
      onClose={onClose}
      maxWidthClass="max-w-md"
      headerLeft={
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-full bg-red-500/10 flex items-center justify-center shrink-0">
            <AlertTriangle className="w-5 h-5 text-red-500" />
          </div>
          <h3 className="text-xl font-bold text-white tracking-tight">{title}</h3>
        </div>
      }
      footer={
        <>
          <VibraModalSecondaryButton onClick={onClose}>
            Cancel
          </VibraModalSecondaryButton>
          <button
            onClick={() => {
              onConfirm();
              onClose();
            }}
            className="px-6 py-2.5 rounded-full bg-red-600 hover:bg-red-500 text-white font-bold text-sm transition-colors"
          >
            Delete
          </button>
        </>
      }
    >
      <div className="px-6 py-3">
        <p className="text-vibra-secondary text-sm leading-relaxed">{message}</p>
      </div>
    </VibraModal>
  );
}
