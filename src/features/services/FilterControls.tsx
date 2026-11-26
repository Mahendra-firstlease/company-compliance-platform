"use client";

import React, { useState, useTransition } from "react";
import { useRouter, usePathname, useSearchParams } from "next/navigation";
import { filters } from "@/constants/filters";
import FilterSection from "./FilterSection";
import Button from "@/components/common/Button";
import {
  Dialog,
  DialogBackdrop,
  DialogPanel,
} from "@headlessui/react";
import { Filter, X } from "lucide-react";

export function ActiveFilterChips() {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const [, startTransition] = useTransition();

  const getActiveFilterValues = (sectionId: string) => {
    const val = searchParams.get(sectionId);
    return val ? val.split(",") : [];
  };

  const activeFilterCount = filters.reduce((acc, f) => {
    return acc + getActiveFilterValues(f.id).length;
  }, 0);

  const handleFilterChange = (sectionId: string, value: string) => {
    const currentValues = getActiveFilterValues(sectionId);
    const updatedValues = currentValues.includes(value)
      ? currentValues.filter((v) => v !== value)
      : [...currentValues, value];

    const params = new URLSearchParams(searchParams.toString());
    if (updatedValues.length > 0) {
      params.set(sectionId, updatedValues.join(","));
    } else {
      params.delete(sectionId);
    }
    params.set("page", "1");

    startTransition(() => {
      router.push(`${pathname}?${params.toString()}`);
    });
  };

  const clearFilters = () => {
    const params = new URLSearchParams(searchParams.toString());
    filters.forEach((f) => params.delete(f.id));
    params.set("page", "1");

    startTransition(() => {
      router.push(`${pathname}?${params.toString()}`);
    });
  };

  if (activeFilterCount === 0) return null;

  return (
    <div className="flex items-center flex-wrap gap-2 py-2.5 px-3.5 bg-slate-50/90 border border-slate-200/80 rounded-xl mb-4">
      <span className="text-[11px] font-bold text-slate-500 uppercase tracking-wider mr-1">
        Active Filters:
      </span>
      {filters.flatMap((section) => {
        const activeVals = getActiveFilterValues(section.id);
        return activeVals.map((val) => {
          const opt = section.options.find((o) => o.value === val);
          return (
            <button
              key={`${section.id}-${val}`}
              type="button"
              onClick={() => handleFilterChange(section.id, val)}
              className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold bg-white border border-primary/30 text-primary hover:bg-primary-light transition-all cursor-pointer shadow-2xs group"
              title={`Remove filter: ${opt?.label || val}`}
            >
              <span>{opt?.label || val}</span>
              <X size={12} className="text-primary/70 group-hover:text-primary transition-colors" />
            </button>
          );
        });
      })}
      <button
        type="button"
        onClick={clearFilters}
        className="text-xs font-bold text-slate-500 hover:text-primary underline ml-auto cursor-pointer py-1 px-1.5"
      >
        Clear all
      </button>
    </div>
  );
}

export default function FilterControls() {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const [, startTransition] = useTransition();
  const [mobileOpen, setMobileOpen] = useState(false);

  const getActiveFilterValues = (sectionId: string) => {
    const val = searchParams.get(sectionId);
    return val ? val.split(",") : [];
  };

  const activeFilterCount = filters.reduce((acc, f) => {
    return acc + getActiveFilterValues(f.id).length;
  }, 0);

  const handleFilterChange = (sectionId: string, value: string) => {
    const currentValues = getActiveFilterValues(sectionId);
    const updatedValues = currentValues.includes(value)
      ? currentValues.filter((v) => v !== value)
      : [...currentValues, value];

    const params = new URLSearchParams(searchParams.toString());
    if (updatedValues.length > 0) {
      params.set(sectionId, updatedValues.join(","));
    } else {
      params.delete(sectionId);
    }
    params.set("page", "1");

    startTransition(() => {
      router.push(`${pathname}?${params.toString()}`);
    });
  };

  const clearFilters = () => {
    const params = new URLSearchParams(searchParams.toString());
    filters.forEach((f) => params.delete(f.id));
    params.set("page", "1");

    startTransition(() => {
      router.push(`${pathname}?${params.toString()}`);
    });
  };

  const filterContent = (
    <div className="space-y-6">
      <div className="flex items-center justify-between pb-3 border-b border-slate-100">
        <div className="flex items-center gap-2">
          <h2 className="text-base font-bold text-slate-800">Filters</h2>
          {activeFilterCount > 0 && (
            <span className="size-5 rounded-full bg-primary/10 text-primary text-[10px] font-black flex items-center justify-center">
              {activeFilterCount}
            </span>
          )}
        </div>
        {activeFilterCount > 0 && (
          <Button
            variant="ghost"
            size="sm"
            onClick={clearFilters}
            className="text-xs font-semibold text-primary h-auto py-1 px-2"
          >
            Clear
          </Button>
        )}
      </div>

      <div className="space-y-6">
        {filters.map((filter) => (
          <FilterSection
            key={filter.id}
            filter={filter}
            selected={getActiveFilterValues(filter.id)}
            onChange={(value) => handleFilterChange(filter.id, value)}
          />
        ))}
      </div>
    </div>
  );

  return (
    <div className="w-full">
      {/* Mobile Filter Button Bar (< lg) */}
      <div className="lg:hidden mb-4">
        <button
          type="button"
          onClick={() => setMobileOpen(true)}
          className="w-full flex items-center justify-between px-4 py-3 bg-white border border-slate-200 rounded-lg shadow-2xs hover:border-primary/30 hover:bg-slate-50 transition-all text-xs font-bold text-slate-700 min-h-[44px] cursor-pointer touch-manipulation"
        >
          <span className="flex items-center gap-2">
            <Filter className="size-4 text-primary" />
            <span>Filter Catalog Services</span>
          </span>
          {activeFilterCount > 0 ? (
            <span className="px-2.5 py-0.5 rounded-full bg-primary text-white text-[11px] font-black">
              {activeFilterCount} Active
            </span>
          ) : (
            <span className="text-slate-400 text-xs font-medium">Select Filters →</span>
          )}
        </button>
      </div>

      {/* Desktop Sticky Sidebar (>= lg) */}
      <div className="hidden lg:block">
        <div className="sticky top-24 rounded-xl border border-slate-200/90 bg-white p-5 shadow-xs">
          {filterContent}
        </div>
      </div>

      {/* Mobile Filter Drawer Modal (< lg) */}
      <Dialog
        open={mobileOpen}
        onClose={setMobileOpen}
        className="relative z-50 lg:hidden"
      >
        <DialogBackdrop
          transition
          className="fixed inset-0 bg-black/40 backdrop-blur-xs transition duration-300 ease-out data-closed:opacity-0"
        />

        <div className="fixed inset-0 overflow-hidden">
          <div className="absolute inset-0 overflow-hidden">
            <div className="fixed inset-y-0 right-0 flex max-w-full pl-10">
              <DialogPanel
                transition
                className="w-screen max-w-md bg-white shadow-2xl duration-300 ease-in-out data-closed:translate-x-full flex flex-col"
              >
                {/* Header */}
                <div className="flex items-center justify-between border-b border-slate-100 px-5 py-4">
                  <div className="flex items-center gap-2">
                    <Filter className="size-4 text-primary" />
                    <h3 className="font-bold text-slate-900 text-sm">
                      Filter Services Catalog
                    </h3>
                  </div>
                  <button
                    onClick={() => setMobileOpen(false)}
                    className="size-9 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100 transition-colors cursor-pointer flex items-center justify-center min-h-[44px] min-w-[44px]"
                    aria-label="Close filters"
                  >
                    <X className="size-5" />
                  </button>
                </div>

                {/* Filter List Body */}
                <div className="flex-1 overflow-y-auto p-5 sm:p-6">
                  {filterContent}
                </div>

                {/* Footer Action Bar */}
                <div className="border-t border-slate-200/80 p-4 bg-slate-50/80 flex gap-3">
                  <Button
                    variant="outline"
                    fullWidth
                    size="md"
                    className="font-bold text-xs"
                    onClick={() => {
                      clearFilters();
                    }}
                  >
                    Clear All
                  </Button>
                  <Button
                    variant="primary"
                    fullWidth
                    size="md"
                    className="font-bold text-xs"
                    onClick={() => setMobileOpen(false)}
                  >
                    Apply Filters
                  </Button>
                </div>
              </DialogPanel>
            </div>
          </div>
        </div>
      </Dialog>
    </div>
  );
}
