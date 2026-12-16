import { useState } from "react";
import { useUser } from "@clerk/clerk-react";
import { useOnboardingStore } from "@/stores/useOnboardingStore";
import { useStreamStore } from "@/stores/useStreamStore";
import { motion, AnimatePresence } from "framer-motion";
import { ChevronRight, Check } from "lucide-react";
import { cn } from "@/lib/utils";

const OnboardingModal = () => {
  const {
    preferences,
    availableLanguages,
    toggleLanguage,
    completeOnboarding,
    shouldShowOnboarding,
  } = useOnboardingStore();

  const [step, setStep] = useState(0);
  const { isSignedIn } = useUser();

  if (!isSignedIn || !shouldShowOnboarding()) return null;

  const selectedCount = preferences.languages.length;

  const handleContinue = () => {
    if (step === 0) {
      setStep(1);
      return;
    }

    completeOnboarding();
    useStreamStore.setState({ homepageData: null });
    useStreamStore.getState().fetchHomepage();
  };

  const handleSkip = () => {
    if (selectedCount === 0) {
      toggleLanguage("hindi");
      toggleLanguage("english");
    }
    completeOnboarding();
    useStreamStore.setState({ homepageData: null });
    useStreamStore.getState().fetchHomepage();
  };

  return (
    <AnimatePresence>
      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        className="fixed inset-0 z-[100] bg-black/70 backdrop-blur-md flex items-end sm:items-center justify-center"
      >
        <motion.div
          initial={{ opacity: 0, y: 60 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: 60 }}
          transition={{ type: "spring", damping: 28, stiffness: 280 }}
          className="bg-[#282828] w-full sm:max-w-md sm:rounded-xl rounded-t-2xl overflow-hidden shadow-[0_24px_60px_rgba(0,0,0,0.75)] max-h-[90vh] flex flex-col"
        >
          {/* Step Indicator */}
          <div className="flex items-center gap-1.5 px-6 pt-5 pb-1">
            {[0, 1].map((s) => (
              <div
                key={s}
                className={cn(
                  "h-1 rounded-full transition-all duration-300",
                  s <= step
                    ? "bg-white/90 flex-[2]"
                    : "bg-white/15 flex-1"
                )}
              />
            ))}
          </div>

          <AnimatePresence mode="wait">
            {step === 0 && (
              <motion.div
                key="welcome"
                initial={{ opacity: 0, x: -20 }}
                animate={{ opacity: 1, x: 0 }}
                exit={{ opacity: 0, x: -20 }}
                transition={{ duration: 0.2 }}
                className="p-6 flex flex-col items-center text-center"
              >
                <img
                  src="/vibra-white.png"
                  alt="Vibra"
                  className="size-16"
                />
                <h2 className="text-2xl font-bold text-white mb-2 tracking-tight">
                  Welcome to Vibra
                </h2>
                <p className="text-sm text-vibra-secondary mb-8 leading-relaxed max-w-[280px]">
                  Your personal music experience starts here. Let's set things
                  up in just a moment.
                </p>

                <button
                  onClick={handleContinue}
                  className="w-full flex items-center justify-center gap-2 px-6 py-3 bg-white hover:bg-white/90 text-black font-semibold rounded-full transition-all active:scale-[0.98]"
                >
                  Get Started
                  <ChevronRight className="w-4 h-4" />
                </button>
              </motion.div>
            )}

            {step === 1 && (
              <motion.div
                key="languages"
                initial={{ opacity: 0, x: 20 }}
                animate={{ opacity: 1, x: 0 }}
                exit={{ opacity: 0, x: 20 }}
                transition={{ duration: 0.2 }}
                className="flex flex-col min-h-0"
              >
                {/* Header */}
                <div className="px-6 pt-4 pb-3">
                  <div className="flex items-center gap-3 mb-1">
                    <div>
                      <h2 className="text-lg font-bold text-white leading-tight">
                        Music Languages
                      </h2>
                      <p className="text-xs text-vibra-muted">
                        Choose what you'd like to hear
                      </p>
                    </div>
                  </div>
                </div>

                {/* Language Grid */}
                <div className="px-6 flex-1 overflow-y-auto scrollbar-none min-h-0 max-h-[45vh]">
                  <div className="grid grid-cols-2 gap-2 pb-2">
                    {availableLanguages.map((lang) => {
                      const isSelected = preferences.languages.includes(
                        lang.id
                      );
                      return (
                        <motion.button
                          key={lang.id}
                          whileTap={{ scale: 0.96 }}
                          onClick={() => toggleLanguage(lang.id)}
                          className={cn(
                            "relative flex items-center gap-2.5 p-3 rounded-lg border transition-all duration-200 text-left",
                            isSelected
                              ? "bg-white/15 border-white/40"
                              : "bg-white/5 border-white/10 hover:bg-white/10"
                          )}
                        >
                          <span
                            className={cn(
                              "text-sm font-medium flex-1 transition-colors",
                              isSelected ? "text-white" : "text-vibra-secondary"
                            )}
                          >
                            {lang.label}
                          </span>

                          {/* Checkmark */}
                          <div
                            className={cn(
                              "w-5 h-5 rounded-full flex items-center justify-center shrink-0 transition-all duration-200",
                              isSelected
                                ? "bg-white text-black scale-100"
                                : "bg-white/10 scale-90"
                            )}
                          >
                            {isSelected && (
                              <Check className="w-3 h-3" strokeWidth={3} />
                            )}
                          </div>
                        </motion.button>
                      );
                    })}
                  </div>
                </div>

                {/* Footer */}
                <div className="px-6 pt-3 pb-6 border-t border-zinc-800/40 mt-1">
                  {/* Selected count badge */}
                  {selectedCount > 0 && (
                    <motion.div
                      initial={{ opacity: 0, y: 5 }}
                      animate={{ opacity: 1, y: 0 }}
                      className="flex items-center justify-center gap-1.5 mb-3"
                    >
                      <div className="flex -space-x-1">
                        {selectedCount > 3 && (
                          <span className="w-6 h-6 rounded-full bg-zinc-800 border-2 border-vibra-bg flex items-center justify-center text-[10px] text-vibra-secondary font-medium">
                            +{selectedCount - 3}
                          </span>
                        )}
                      </div>
                      <span className="text-xs text-vibra-secondary">
                        {selectedCount} selected
                      </span>
                    </motion.div>
                  )}

                  <button
                    onClick={handleContinue}
                    disabled={selectedCount === 0}
                    className={cn(
                      "w-full flex items-center justify-center gap-2 px-6 py-3 font-semibold rounded-full transition-all active:scale-[0.98]",
                      selectedCount > 0
                        ? "bg-white hover:bg-white/90 text-black"
                        : "bg-white/20 text-white/40 cursor-not-allowed"
                    )}
                  >
                    {selectedCount > 0 ? "Continue" : "Select at least 1"}
                    {selectedCount > 0 && (
                      <ChevronRight className="w-4 h-4" />
                    )}
                  </button>

                  <button
                    onClick={handleSkip}
                    className="w-full text-center text-xs text-vibra-muted hover:text-vibra-secondary active:text-zinc-300 mt-2.5 py-1.5 transition-colors"
                  >
                    Skip · defaults to Hindi & English
                  </button>
                </div>
              </motion.div>
            )}
          </AnimatePresence>
        </motion.div>
      </motion.div>
    </AnimatePresence>
  );
};

export default OnboardingModal;