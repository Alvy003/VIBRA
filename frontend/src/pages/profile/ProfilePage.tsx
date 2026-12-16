// src/pages/profile/ProfilePage.tsx
import { useState, useEffect } from "react";
import { useUser, useClerk } from "@clerk/clerk-react";
import { motion } from "framer-motion";
import { ArrowLeft, Check } from "lucide-react";
import { useNavigate } from "react-router-dom";
import { Switch } from "@/components/ui/switch";
import { usePreferencesStore } from "@/stores/usePreferencesStore";
import { useOnboardingStore } from "@/stores/useOnboardingStore";
import { useStreamStore } from "@/stores/useStreamStore";
import { ScrollArea } from "@/components/ui/scroll-area";
import { useAppUpdate } from "@/hooks/useAppUpdate";
import { cn } from "@/lib/utils";
import { useStorageInfo } from "@/hooks/useStorageInfo";
import { useDownloads } from "@/hooks/useDownloads";
import { VibraModal } from "@/components/ui/VibraModal";

const ProfilePage = () => {
  const { user } = useUser();
  const { openUserProfile, signOut } = useClerk();
  const navigate = useNavigate();

  const { showMusicActivityInChat, setShowMusicActivityInChat } =
    usePreferencesStore();

  const [showLanguageEditor, setShowLanguageEditor] = useState(false);

  const handleBack = () => {
    navigate(-1);
  };

  const handleManageAccount = () => {
    openUserProfile();
  };

  const handleSignOut = () => {
    signOut(() => navigate("/"));
  };

  if (!user) return null;

  return (
    <motion.div
      initial={{ opacity: 0, x: "100%" }}
      animate={{ opacity: 1, x: 0 }}
      exit={{ opacity: 0, x: "100%" }}
      transition={{ type: "spring", damping: 25, stiffness: 200 }}
      className="fixed inset-0 z-50 bg-vibra-bg lg:relative lg:inset-auto lg:z-auto"
    >
      {/* Mobile Header */}
      <div className="sticky top-0 z-10 bg-vibra-bg/95 backdrop-blur-md border-b border-zinc-800/70 lg:hidden safe-area-top">
        <div className="flex items-center gap-3 p-4">
          <button
            onClick={handleBack}
            className="p-2 -ml-2 rounded-full hover:bg-zinc-800 active:bg-zinc-700 transition-colors"
          >
            <ArrowLeft className="w-5 h-5 text-zinc-300" />
          </button>
          <h1 className="text-lg font-semibold text-white">Settings</h1>
        </div>
      </div>

      <ScrollArea className="h-[calc(100vh-64px)] lg:h-[calc(100vh-140px)]">
        <div className="w-full px-5 py-6 lg:px-12 lg:py-8 space-y-8 pb-32 lg:pb-12">
          {/* Desktop Title (non-fixed, minimal, no chevron/description) */}
          <div className="hidden lg:block">
            <h1 className="text-3xl font-bold text-white tracking-tight">
              Settings
            </h1>
          </div>

          {/* Account Section */}
          <PreferencesSection title="Account">
            <ActionItem
              label="Manage account"
              description={
                user.primaryEmailAddress?.emailAddress ||
                "Update your profile information and settings"
              }
              buttonLabel="Edit"
              onClick={handleManageAccount}
            />
            <ActionItem
              label="Security & sessions"
              description="Manage your active sessions and security settings"
              buttonLabel="Manage"
              onClick={handleManageAccount}
            />
          </PreferencesSection>

          {/* Music Preferences Section */}
          <PreferencesSection title="Music Preferences">
            <LanguagePreferenceItem
              onEdit={() => setShowLanguageEditor(true)}
            />
          </PreferencesSection>

          {/* Chat & Social Section */}
          <PreferencesSection title="Chat & Social">
            <TogglePreference
              label="Show friends music activity"
              description={
                <>
                  <span className="md:hidden">
                    See what your friends are listening to in the chat list.
                  </span>
                  <span className="hidden md:inline">
                    See what your friends are listening to in activity feed.
                  </span>
                </>
              }
              checked={showMusicActivityInChat}
              onCheckedChange={setShowMusicActivityInChat}
            />
          </PreferencesSection>

          {/* App & Storage */}
          <PreferencesSection title="App & Storage">
            <StorageRow />
            <UpdateRow />
          </PreferencesSection>

          {/* Sign Out */}
          <div className="pt-4 flex justify-center">
            <button
              onClick={handleSignOut}
              className="px-6 py-2.5 rounded-full bg-white text-black hover:bg-white/90 active:scale-[0.98] font-semibold text-sm transition-all"
            >
              Log out
            </button>
          </div>
        </div>
      </ScrollArea>

      {/* Language Editor Modal */}
      <LanguageEditorModal
        isOpen={showLanguageEditor}
        onClose={() => setShowLanguageEditor(false)}
      />
    </motion.div>
  );
};

// ============ Storage Row ============

const StorageRow = () => {
  const { storage, formatBytes } = useStorageInfo();
  const { listDownloads } = useDownloads();
  const [downloadCount, setDownloadCount] = useState(0);

  useEffect(() => {
    listDownloads()
      .then((songs) => {
        setDownloadCount(songs.length);
      })
      .catch(() => {});
  }, [listDownloads]);

  return (
    <div className="flex items-center justify-between gap-6 py-2">
      <div className="flex-1 min-w-0">
        <p className="text-sm text-white">Downloads storage</p>
        <p className="text-xs text-vibra-muted mt-0.5">
          Offline songs stored on this device
        </p>
      </div>
      <span className="text-xs font-medium text-vibra-secondary shrink-0">
        {downloadCount} {downloadCount === 1 ? "song" : "songs"}
        {storage ? ` • ${formatBytes(storage.used)} used` : ""}
      </span>
    </div>
  );
};

// ============ Update Row ============

const UpdateRow = () => {
  const {
    updateAvailable,
    isUpdating,
    updateApplied,
    currentVersion,
    applyUpdate,
  } = useAppUpdate();

  if (updateApplied) {
    return (
      <div className="flex items-center justify-between gap-6 py-2">
        <div className="flex-1 min-w-0">
          <p className="text-sm text-white">App update</p>
          <p className="text-xs text-vibra-muted mt-0.5">
            Keep Vibra up to date
          </p>
        </div>
        <span className="text-xs font-medium text-vibra-secondary shrink-0">
          Restart to finish updating
        </span>
      </div>
    );
  }

  if (updateAvailable) {
    return (
      <div className="flex items-center justify-between gap-6 py-2">
        <div className="flex-1 min-w-0">
          <p className="text-sm text-white">App update</p>
          <p className="text-xs text-vibra-muted mt-0.5">
            {isUpdating ? "Installing update..." : "A new version is available"}
          </p>
        </div>
        <button
          onClick={applyUpdate}
          disabled={isUpdating}
          className="px-4 py-1.5 rounded-full border border-white/30 hover:border-white text-white text-xs font-semibold transition-colors disabled:opacity-50 shrink-0"
        >
          {isUpdating ? "Installing..." : "Update"}
        </button>
      </div>
    );
  }

  return (
    <div className="flex items-center justify-between gap-6 py-2">
      <div className="flex-1 min-w-0">
        <p className="text-sm text-white">App update</p>
        <p className="text-xs text-vibra-muted mt-0.5">
          Keep Vibra up to date
        </p>
      </div>
      <span className="text-xs font-medium text-vibra-secondary shrink-0">
        v{currentVersion || "..."} • Up to date
      </span>
    </div>
  );
};

export default ProfilePage;

// ============ Language Preference Display Item ============

const LanguagePreferenceItem = ({ onEdit }: { onEdit: () => void }) => {
  const { preferences, availableLanguages } = useOnboardingStore();

  const selectedLangs = availableLanguages.filter((l) =>
    preferences.languages.includes(l.id)
  );

  return (
    <div className="flex items-center justify-between gap-6 py-2">
      <div className="flex-1 min-w-0">
        <p className="text-sm text-white">Music languages</p>
        <p className="text-xs text-vibra-muted mt-0.5 truncate">
          {selectedLangs.length > 0
            ? selectedLangs.map((l) => l.label).join(", ")
            : "None selected"}
        </p>
      </div>
      <button
        onClick={onEdit}
        className="px-4 py-1.5 rounded-full border border-white/30 hover:border-white text-white text-xs font-semibold transition-colors shrink-0"
      >
        Edit
      </button>
    </div>
  );
};

// ============ Language Editor Modal ============

const LanguageEditorModal = ({
  isOpen,
  onClose,
}: {
  isOpen: boolean;
  onClose: () => void;
}) => {
  const { preferences, availableLanguages, setLanguages } =
    useOnboardingStore();

  const [localSelected, setLocalSelected] = useState<string[]>([
    ...preferences.languages,
  ]);

  useEffect(() => {
    if (isOpen) {
      setLocalSelected([...preferences.languages]);
    }
  }, [isOpen, preferences.languages]);

  const handleToggle = (langId: string) => {
    setLocalSelected((prev) =>
      prev.includes(langId)
        ? prev.filter((l) => l !== langId)
        : [...prev, langId]
    );
  };

  const handleSave = () => {
    setLanguages(localSelected);
    useStreamStore.setState({ homepageData: null });
    useStreamStore.getState().fetchHomepage();
    onClose();
  };

  const hasChanges =
    JSON.stringify([...localSelected].sort()) !==
    JSON.stringify([...preferences.languages].sort());

  return (
    <VibraModal
      isOpen={isOpen}
      onClose={onClose}
      title="Music languages"
      subtitle={`${localSelected.length} selected`}
      footer={
        <>
          <button
            type="button"
            onClick={onClose}
            className="px-5 py-2 rounded-full text-sm font-semibold text-white/80 hover:text-white hover:bg-white/10 transition-colors"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={handleSave}
            disabled={localSelected.length === 0}
            className={cn(
              "px-6 py-2 rounded-full text-sm font-semibold transition-all",
              localSelected.length > 0
                ? "bg-white text-black hover:bg-white/90 active:scale-[0.98]"
                : "bg-white/20 text-white/40 cursor-not-allowed"
            )}
          >
            {localSelected.length === 0
              ? "Select at least 1"
              : hasChanges
                ? "Save"
                : "Done"}
          </button>
        </>
      }
    >
      <div className="px-6 py-2 max-h-[50vh] overflow-y-auto scrollbar-none">
        <div className="grid grid-cols-2 gap-2">
          {availableLanguages.map((lang) => {
            const isSelected = localSelected.includes(lang.id);
            return (
              <button
                key={lang.id}
                type="button"
                onClick={() => handleToggle(lang.id)}
                className={cn(
                  "flex items-center gap-2.5 p-3 rounded-lg border transition-all text-left",
                  isSelected
                    ? "bg-white/15 border-white/40 text-white"
                    : "bg-white/5 border-white/10 hover:bg-white/10 text-vibra-secondary"
                )}
              >
                <span className="text-sm font-medium flex-1 truncate">
                  {lang.label}
                </span>
                <div
                  className={cn(
                    "w-5 h-5 rounded-full flex items-center justify-center shrink-0 transition-all",
                    isSelected ? "bg-white text-black" : "bg-white/10"
                  )}
                >
                  {isSelected && <Check className="w-3 h-3" strokeWidth={3} />}
                </div>
              </button>
            );
          })}
        </div>
      </div>
    </VibraModal>
  );
};

// ============ Sub-components ============

interface PreferencesSectionProps {
  title: string;
  children: React.ReactNode;
}

const PreferencesSection = ({ title, children }: PreferencesSectionProps) => (
  <div className="space-y-3">
    <h2 className="text-base font-bold text-white">{title}</h2>
    <div className="space-y-2">{children}</div>
  </div>
);

interface TogglePreferenceProps {
  label: string;
  description?: React.ReactNode;
  checked: boolean;
  onCheckedChange: (checked: boolean) => void;
}

const TogglePreference = ({
  label,
  description,
  checked,
  onCheckedChange,
}: TogglePreferenceProps) => (
  <div className="flex items-center justify-between gap-6 py-2">
    <div className="flex-1 min-w-0">
      <p className="text-sm text-white">{label}</p>
      {description && (
        <p className="text-xs text-vibra-muted mt-0.5 leading-relaxed">
          {description}
        </p>
      )}
    </div>
    <Switch
      checked={checked}
      onCheckedChange={onCheckedChange}
      className="data-[state=checked]:bg-primary shrink-0"
    />
  </div>
);

interface ActionItemProps {
  label: string;
  description?: string;
  buttonLabel: string;
  onClick: () => void;
}

const ActionItem = ({
  label,
  description,
  buttonLabel,
  onClick,
}: ActionItemProps) => (
  <div className="flex items-center justify-between gap-6 py-2">
    <div className="flex-1 min-w-0">
      <p className="text-sm text-white">{label}</p>
      {description && (
        <p className="text-xs text-vibra-muted mt-0.5 truncate">
          {description}
        </p>
      )}
    </div>
    <button
      onClick={onClick}
      className="px-4 py-1.5 rounded-full border border-white/30 hover:border-white text-white text-xs font-semibold transition-colors shrink-0"
    >
      {buttonLabel}
    </button>
  </div>
);
