"use client";

import { Dialog, DialogPanel } from "@headlessui/react";
import React, { createContext, useContext, useEffect } from "react";
import { X } from "lucide-react";
import { ModalProps } from "./types";
import { cn } from "@/lib/utils";

// --- Internal Modal Context ---
interface ModalContextValue {
  onClose: () => void;
  showCloseButton?: boolean;
}

export const ModalContext = createContext<ModalContextValue | null>(null);

export function useModalContext() {
  const context = useContext(ModalContext);
  if (!context) {
    throw new Error("useModalContext must be used within a Modal");
  }
  return context;
}

// --- Subcomponents ---
export interface ModalOverlayProps {
  className?: string;
}

export function ModalOverlay({ className }: ModalOverlayProps) {
  return (
    <div
      className={cn(
        "fixed inset-0 bg-black/40 backdrop-blur-xs transition-opacity",
        className,
      )}
    />
  );
}

export interface ModalCloseButtonProps {
  className?: string;
}

export function ModalCloseButton({ className }: ModalCloseButtonProps) {
  const { onClose } = useModalContext();

  return (
    <button
      type="button"
      onClick={onClose}
      className={cn(
        "rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-600 transition-colors cursor-pointer min-h-[36px] min-w-[36px] flex items-center justify-center touch-manipulation",
        className,
      )}
      aria-label="Close modal"
    >
      <X size={18} />
    </button>
  );
}

export interface ModalHeaderProps {
  children: React.ReactNode;
  className?: string;
  showCloseButton?: boolean;
}

export function ModalHeader({
  children,
  className,
  showCloseButton = true,
}: ModalHeaderProps) {
  return (
    <div
      className={cn(
        "flex items-start justify-between px-4 sm:px-6 pt-4 sm:pt-6 pb-3 border-b border-slate-100 shrink-0",
        className,
      )}
    >
      <div className="flex-1 min-w-0">{children}</div>
      {showCloseButton && (
        <ModalCloseButton className="shrink-0 -mt-1 -mr-1 ml-4" />
      )}
    </div>
  );
}

export interface ModalTitleProps {
  children: React.ReactNode;
  className?: string;
}

export function ModalTitle({ children, className }: ModalTitleProps) {
  return (
    <h3
      className={cn(
        "text-base font-bold text-slate-900 tracking-tight",
        className,
      )}
    >
      {children}
    </h3>
  );
}

export interface ModalDescriptionProps {
  children: React.ReactNode;
  className?: string;
}

export function ModalDescription({ children, className }: ModalDescriptionProps) {
  return (
    <p className={cn("text-xs text-slate-500 mt-1", className)}>
      {children}
    </p>
  );
}

export interface ModalBodyProps {
  children: React.ReactNode;
  className?: string;
}

export function ModalBody({ children, className }: ModalBodyProps) {
  return (
    <div
      className={cn(
        "px-4 sm:px-6 py-4 text-sm text-slate-600 flex-1 overflow-y-auto min-h-0 overscroll-contain",
        className,
      )}
    >
      {children}
    </div>
  );
}

export interface ModalFooterProps {
  children: React.ReactNode;
  className?: string;
}

export function ModalFooter({ children, className }: ModalFooterProps) {
  return (
    <div
      className={cn(
        "flex flex-col-reverse sm:flex-row sm:items-center sm:justify-end gap-2.5 sm:gap-3 px-4 sm:px-6 py-3.5 sm:py-4 bg-slate-50/80 border-t border-slate-100 rounded-b-2xl shrink-0",
        className,
      )}
    >
      {children}
    </div>
  );
}

// --- Style Maps ---
const sizeClasses = {
  xs: "max-w-xs",
  sm: "max-w-sm",
  md: "max-w-md",
  lg: "max-w-lg",
  xl: "max-w-xl",
  "2xl": "max-w-2xl",
  "3xl": "max-w-3xl",
  "4xl": "max-w-4xl",
  "5xl": "max-w-5xl",
  full: "max-w-full h-full max-h-full rounded-none my-0",
};

const positionClasses = {
  center: "items-center justify-center",
  top: "items-start justify-center pt-6 sm:pt-12",
  bottom: "items-end justify-center pb-6 sm:pb-12",
  left: "items-center justify-start pl-0 sm:pl-8",
  right: "items-center justify-end pr-0 sm:pr-8",
};

const animationClasses = {
  fade: "transition duration-300 ease-out data-[closed]:opacity-0",
  zoom: "transition duration-300 ease-out data-[closed]:scale-95 data-[closed]:opacity-0",
  scale: "transition duration-300 ease-out data-[closed]:scale-90 data-[closed]:opacity-0",
  "slide-up": "transition duration-300 ease-out data-[closed]:translate-y-4 data-[closed]:opacity-0",
  "slide-down": "transition duration-300 ease-out data-[closed]:-translate-y-4 data-[closed]:opacity-0",
  "slide-left": "transition duration-300 ease-out data-[closed]:-translate-x-4 data-[closed]:opacity-0",
  "slide-right": "transition duration-300 ease-out data-[closed]:translate-x-4 data-[closed]:opacity-0",
};

// --- Main Modal Component ---
export default function Modal({
  open,
  onClose,
  size = "md",
  position = "center",
  animation = "zoom",
  closeOnBackdrop = true,
  closeOnEsc = true,
  showCloseButton = true,
  preventScroll = true,
  children,
}: ModalProps) {
  // Handle ESC close
  useEffect(() => {
    if (!open || !closeOnEsc) return;

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        onClose();
      }
    };

    document.addEventListener("keydown", handleKeyDown);
    return () => document.removeEventListener("keydown", handleKeyDown);
  }, [open, closeOnEsc, onClose]);

  const handleBackdropClick = (e: React.MouseEvent) => {
    if (closeOnBackdrop && e.target === e.currentTarget) {
      onClose();
    }
  };

  return (
    <ModalContext.Provider value={{ onClose, showCloseButton }}>
      <Dialog
        open={open}
        onClose={() => {}} // Controlled manually via ESC listener and click handler
        className="relative z-50"
      >
        <ModalOverlay />

        <div
          className="fixed inset-0 z-50 overflow-y-auto"
          onClick={handleBackdropClick}
        >
          <div
            className={cn(
              "flex min-h-full w-full p-2.5 sm:p-4 md:p-6 text-center",
              positionClasses[position],
            )}
          >
            <DialogPanel
              transition
              className={cn(
                "w-full bg-white rounded-2xl shadow-2xl border border-slate-100 flex flex-col text-left align-middle my-auto",
                "max-h-[calc(100dvh-2rem)] sm:max-h-[calc(100dvh-3rem)] overflow-hidden",
                sizeClasses[size],
                animationClasses[animation],
              )}
            >
              {children}
            </DialogPanel>
          </div>
        </div>
      </Dialog>
    </ModalContext.Provider>
  );
}

Modal.Overlay = ModalOverlay;
Modal.Header = ModalHeader;
Modal.Title = ModalTitle;
Modal.Description = ModalDescription;
Modal.Body = ModalBody;
Modal.Footer = ModalFooter;
Modal.CloseButton = ModalCloseButton;
export type { ModalProps };
