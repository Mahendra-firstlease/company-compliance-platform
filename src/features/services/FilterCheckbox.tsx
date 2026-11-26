import { FilterOption } from "@/types/filter";

interface Props {
  option: FilterOption;

  checked: boolean;

  onChange: () => void;
}

export default function FilterCheckbox({
  option,
  checked,
  onChange,
}: Props) {
  return (
    <label className="flex cursor-pointer items-center gap-2.5 text-xs font-medium text-slate-600 hover:text-slate-900 select-none py-1 group">
      <input
        type="checkbox"
        checked={checked}
        onChange={onChange}
        className="size-4 rounded border-slate-300 text-primary focus:ring-primary/20 cursor-pointer accent-primary"
      />

      <span className="group-hover:text-primary transition-colors">
        {option.label}
      </span>
    </label>
  );
}