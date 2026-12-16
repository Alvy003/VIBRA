import React, { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { motion, AnimatePresence } from "framer-motion";
import { X } from "lucide-react";
import { cn } from "@/lib/utils";

interface VibraModalProps {
  isOpen: boolean;
  onClose: () => void;
  title?: React.ReactNode;
  subtitle?: React.ReactNode;
  headerLeft?: React.ReactNode;
  footer?: React.ReactNode;
  maxWidthClass?: string;
  disabled?: boolean;
  children: React.ReactNode;
}

export const VibraModal = ({
  isOpen,
  onClose,
  title,
  subtitle,
  headerLeft,
  footer,
  maxWidthClass = "max-w-[460px]",
  disabled = false,
  children,
}: VibraModalProps) => {
  useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape" && !disabled) {
        onClose();
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [isOpen, disabled, onClose]);

  if (!isOpen) return null;

  return createPortal(
    <AnimatePresence>
      <motion.div
        key="vibra-modal-backdrop"
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        className="fixed inset-0 bg-black/75 backdrop-blur-[2px] z-[99999]"
        onClick={() => !disabled && onClose()}
      />

      <div className="fixed inset-0 z-[100000] flex items-center justify-center p-4 pointer-events-none">
        <motion.div
          key="vibra-modal-card"
          initial={{ opacity: 0, scale: 0.96, y: 12 }}
          animate={{ opacity: 1, scale: 1, y: 0 }}
          exit={{ opacity: 0, scale: 0.96, y: 12 }}
          transition={{ type: "spring", duration: 0.28, bounce: 0.15 }}
          className={cn(
            "bg-[#282828] rounded-xl shadow-[0_24px_60px_rgba(0,0,0,0.75)] w-full overflow-hidden pointer-events-auto",
            maxWidthClass
          )}
          onClick={(e) => e.stopPropagation()}
        >
          {(title || headerLeft) && (
            <div className="px-6 pt-5 pb-3 flex items-start justify-between gap-4">
              {headerLeft ? (
                <div className="flex-1 min-w-0">{headerLeft}</div>
              ) : (
                <div className="min-w-0">
                  <h3 className="text-xl font-bold text-white tracking-tight truncate">
                    {title}
                  </h3>
                  {subtitle && (
                    <p className="text-sm text-vibra-secondary line-clamp-1 mt-0.5">
                      {subtitle}
                    </p>
                  )}
                </div>
              )}
              <button
                type="button"
                onClick={() => !disabled && onClose()}
                disabled={disabled}
                aria-label="Close"
                className="p-1.5 -mr-1.5 text-vibra-secondary hover:text-white hover:bg-white/10 rounded-full transition-colors disabled:opacity-50 shrink-0"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
          )}

          {children}

          {footer && (
            <div className="px-6 pt-2 pb-6 flex items-center justify-end gap-3">
              {footer}
            </div>
          )}
        </motion.div>
      </div>
    </AnimatePresence>,
    document.body
  );
};

interface VibraFloatingInputProps extends React.InputHTMLAttributes<HTMLInputElement> {
  label: string;
}

export const VibraFloatingInput = ({
  label,
  id,
  value,
  placeholder,
  className,
  onFocus,
  onBlur,
  ...props
}: VibraFloatingInputProps) => {
  const [focused, setFocused] = useState(false);
  const hasValue = value !== undefined && String(value).length > 0;
  const showLabel = focused || hasValue;

  return (
    <div className="relative">
      {showLabel && (
        <label
          htmlFor={id}
          className="absolute -top-2 left-2.5 px-1 bg-[#282828] text-[11px] font-semibold text-white/80 z-10 select-none transition-colors"
        >
          {label}
        </label>
      )}
      <input
        id={id}
        value={value}
        onFocus={(e) => {
          setFocused(true);
          onFocus?.(e);
        }}
        onBlur={(e) => {
          setFocused(false);
          onBlur?.(e);
        }}
        placeholder={focused ? "" : placeholder}
        className={cn(
          "w-full rounded-md px-3.5 py-2.5 text-white text-sm transition-colors focus:outline-none placeholder:text-white/45",
          showLabel
            ? "bg-[#282828] border border-white/30 focus:border-white/55"
            : "bg-[#3e3e3e] border border-transparent hover:bg-[#464646]",
          className
        )}
        {...props}
      />
    </div>
  );
};

interface VibraFloatingTextareaProps extends React.TextareaHTMLAttributes<HTMLTextAreaElement> {
  label: string;
}

export const VibraFloatingTextarea = ({
  label,
  id,
  value,
  placeholder,
  className,
  onFocus,
  onBlur,
  ...props
}: VibraFloatingTextareaProps) => {
  const [focused, setFocused] = useState(false);
  const hasValue = value !== undefined && String(value).length > 0;
  const showLabel = focused || hasValue;

  return (
    <div className="relative">
      {showLabel && (
        <label
          htmlFor={id}
          className="absolute -top-2 left-2.5 px-1 bg-[#282828] text-[11px] font-semibold text-white/80 z-10 select-none transition-colors"
        >
          {label}
        </label>
      )}
      <textarea
        id={id}
        value={value}
        onFocus={(e) => {
          setFocused(true);
          onFocus?.(e);
        }}
        onBlur={(e) => {
          setFocused(false);
          onBlur?.(e);
        }}
        placeholder={focused ? "" : placeholder}
        className={cn(
          "w-full rounded-md px-3.5 py-2.5 text-white text-sm transition-colors focus:outline-none placeholder:text-white/45 resize-none h-28",
          showLabel
            ? "bg-[#282828] border border-white/30 focus:border-white/55"
            : "bg-[#3e3e3e] border border-transparent hover:bg-[#464646]",
          className
        )}
        {...props}
      />
    </div>
  );
};

export const VibraModalPrimaryButton = ({
  className,
  children,
  ...props
}: React.ButtonHTMLAttributes<HTMLButtonElement>) => (
  <button
    className={cn(
      "px-8 py-2.5 rounded-full bg-white text-black font-bold text-sm hover:scale-[1.04] active:scale-[0.98] disabled:opacity-40 disabled:hover:scale-100 disabled:cursor-not-allowed transition-all flex items-center justify-center gap-2",
      className
    )}
    {...props}
  >
    {children}
  </button>
);

export const VibraModalSecondaryButton = ({
  className,
  children,
  ...props
}: React.ButtonHTMLAttributes<HTMLButtonElement>) => (
  <button
    className={cn(
      "px-5 py-2 rounded-full border border-white/20 text-white text-sm font-semibold hover:border-white/40 hover:bg-white/5 disabled:opacity-40 transition-colors flex items-center justify-center gap-2",
      className
    )}
    {...props}
  >
    {children}
  </button>
);
