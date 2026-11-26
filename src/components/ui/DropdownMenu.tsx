"use client";

import React, { ReactNode } from "react";
import { Menu, MenuButton, MenuItems, MenuItem } from "@headlessui/react";
import { cn } from "@/lib/utils";

export interface DropdownMenuProps {
  trigger: ReactNode;
  children: ReactNode;
  align?: "left" | "right";
  className?: string;
  menuClassName?: string;
}

export function DropdownMenu({
  trigger,
  children,
  align = "right",
  className,
  menuClassName,
}: DropdownMenuProps) {
  return (
    <Menu as="div" className={cn("relative inline-block text-left", className)}>
      <MenuButton as={React.Fragment}>{trigger}</MenuButton>

      <MenuItems
        transition
        className={cn(
          "absolute z-50 mt-2 min-w-[180px] origin-top rounded-lg bg-white p-1.5 shadow-lg border border-slate-200/80 outline-none text-xs",
          "transition duration-150 ease-out data-[closed]:scale-95 data-[closed]:opacity-0",
          align === "right" ? "right-0" : "left-0",
          menuClassName
        )}
      >
        {children}
      </MenuItems>
    </Menu>
  );
}

export interface DropdownMenuItemProps {
  children: ReactNode;
  onClick?: () => void;
  disabled?: boolean;
  destructive?: boolean;
  icon?: ReactNode;
  className?: string;
}

export function DropdownMenuItem({
  children,
  onClick,
  disabled = false,
  destructive = false,
  icon,
  className,
}: DropdownMenuItemProps) {
  return (
    <MenuItem disabled={disabled}>
      {({ focus }) => (
        <button
          type="button"
          onClick={onClick}
          disabled={disabled}
          className={cn(
            "group flex w-full items-center gap-2 rounded-md px-2.5 py-2 text-left font-medium transition-colors cursor-pointer select-none",
            focus ? "bg-slate-100" : "text-slate-700",
            destructive && (focus ? "bg-red-50 text-red-600" : "text-red-600"),
            disabled && "opacity-50 cursor-not-allowed",
            className
          )}
        >
          {icon && <span className="shrink-0 size-4">{icon}</span>}
          <span className="flex-1 truncate">{children}</span>
        </button>
      )}
    </MenuItem>
  );
}

export function DropdownMenuSeparator({ className }: { className?: string }) {
  return <div className={cn("my-1 h-px bg-slate-100", className)} />;
}

export default DropdownMenu;
