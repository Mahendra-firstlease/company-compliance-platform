"use client";

import { Toaster as SonnerToaster } from "sonner";

import {
  DEFAULT_TOASTER_POSITION,
  ENABLE_RICH_COLORS,
  EXPAND_NOTIFICATIONS,
  MAX_VISIBLE_NOTIFICATIONS,
  SHOW_CLOSE_BUTTON,
} from "@/constants/notification";

export default function Toaster() {
  return (
    <SonnerToaster
      position={DEFAULT_TOASTER_POSITION}
      richColors={ENABLE_RICH_COLORS}
      closeButton={false}
      expand={EXPAND_NOTIFICATIONS}
      visibleToasts={MAX_VISIBLE_NOTIFICATIONS}
      gap={12}
      offset={20}
      mobileOffset={{ bottom: "5rem", top: "1rem" }}
      toastOptions={{
        unstyled: true,
        style: {
          transition: "transform 400ms cubic-bezier(0.16, 1, 0.3, 1), opacity 400ms, box-shadow 200ms",
        },
        classNames: {
          toast: "!bg-transparent !border-0 !shadow-none !p-0 w-full flex justify-end",
        },
      }}
    />
  );
}
