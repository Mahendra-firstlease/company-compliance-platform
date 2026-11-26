"use client";

import {
  Disclosure,
  DisclosureButton,
  DisclosurePanel,
} from "@headlessui/react";

import { ChevronDown } from "lucide-react";

import { FilterGroup } from "@/types/filter";
import FilterCheckbox from "./FilterCheckbox";

interface Props {
  filter: FilterGroup;

  selected: string[];

  onChange: (value: string) => void;
}

export default function FilterSection({
  filter,
  selected,
  onChange,
}: Props) {
  return (
    <Disclosure defaultOpen>
      {({ open }) => (
        <div className="border-b border-slate-100 last:border-b-0 pb-4 last:pb-0">
          <DisclosureButton className="group flex w-full items-center justify-between py-2 text-left text-xs font-bold uppercase tracking-wider text-slate-700 hover:text-primary transition-colors cursor-pointer select-none">
            <span>{filter.title}</span>

            <ChevronDown
              className={`h-4 w-4 text-slate-400 group-hover:text-primary transition-transform duration-200 ${
                open ? "rotate-180 text-primary" : ""
              }`}
            />
          </DisclosureButton>

          <DisclosurePanel className="pt-2.5 space-y-2">
            {filter.options.map((option) => (
              <FilterCheckbox
                key={option.value}
                option={option}
                checked={selected.includes(option.value)}
                onChange={() => onChange(option.value)}
              />
            ))}
          </DisclosurePanel>
        </div>
      )}
    </Disclosure>
  );
}