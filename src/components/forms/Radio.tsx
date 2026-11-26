"use client";

import React, { createContext, useContext, ReactNode } from "react";
import { cn } from "@/lib/utils";

interface RadioGroupContextProps {
  name?: string;
  value?: string;
  onChange?: (val: string) => void;
  disabled?: boolean;
}

const RadioGroupContext = createContext<RadioGroupContextProps | undefined>(undefined);

export interface RadioGroupProps {
  name?: string;
  value?: string;
  defaultValue?: string;
  onChange?: (val: string) => void;
  disabled?: boolean;
  className?: string;
  children: ReactNode;
}

export function RadioGroup({
  name,
  value: controlledValue,
  defaultValue = "",
  onChange,
  disabled = false,
  className,
  children,
}: RadioGroupProps) {
  const [localVal, setLocalVal] = React.useState(defaultValue);
  const value = controlledValue !== undefined ? controlledValue : localVal;

  const handleChange = (val: string) => {
    if (controlledValue === undefined) {
      setLocalVal(val);
    }
    onChange?.(val);
  };

  return (
    <RadioGroupContext.Provider value={{ name, value, onChange: handleChange, disabled }}>
      <div role="radiogroup" className={cn("space-y-2.5", className)}>
        {children}
      </div>
    </RadioGroupContext.Provider>
  );
}

export interface RadioProps extends React.InputHTMLAttributes<HTMLInputElement> {
  value: string;
  label?: ReactNode;
  description?: string;
}

export const Radio = React.forwardRef<HTMLInputElement, RadioProps>(
  ({ value, label, description, className, disabled: itemDisabled, ...props }, ref) => {
    const group = useContext(RadioGroupContext);
    const checked = group ? group.value === value : props.checked;
    const disabled = itemDisabled || group?.disabled;

    return (
      <label
        className={cn(
          "flex items-start gap-3 cursor-pointer select-none text-xs sm:text-sm font-medium text-slate-700",
          disabled && "opacity-50 cursor-not-allowed",
          className
        )}
      >
        <input
          ref={ref}
          type="radio"
          name={group?.name || props.name}
          value={value}
          checked={checked}
          disabled={disabled}
          onChange={(e) => {
            props.onChange?.(e);
            group?.onChange?.(e.target.value);
          }}
          className="size-4.5 mt-0.5 border-slate-300 text-primary focus:ring-primary focus:ring-offset-2 cursor-pointer transition-colors"
          {...props}
        />
        <div className="space-y-0.5">
          {label && <span className="block font-semibold text-slate-800">{label}</span>}
          {description && (
            <span className="block text-xs text-slate-500 font-normal leading-relaxed">
              {description}
            </span>
          )}
        </div>
      </label>
    );
  }
);

Radio.displayName = "Radio";
