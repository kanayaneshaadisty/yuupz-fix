"use client";

import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";

export type SelectFieldOption = { value: string; label: string };

export function SelectField({
  id,
  value,
  onValueChange,
  placeholder,
  options,
  disabled,
  invalid,
  ariaDescribedBy,
  ariaLabel,
  ariaRequired,
  variant = "default",
}: {
  id?: string;
  value: string;
  onValueChange: (value: string) => void;
  placeholder: string;
  options: SelectFieldOption[];
  disabled?: boolean;
  invalid?: boolean;
  ariaDescribedBy?: string;
  ariaLabel?: string;
  ariaRequired?: boolean;
  variant?: "default" | "form" | "filter";
}) {
  return (
    <Select value={value} onValueChange={onValueChange} disabled={disabled}>
      <SelectTrigger
        className={
          variant === "form"
            ? "h-8 rounded-lg px-2.5 py-1 text-base md:text-sm"
            : variant === "filter"
              ? "h-10 rounded-lg bg-transparent px-2.5 py-1 text-base transition-colors hover:bg-transparent focus-visible:ring-ring/50 active:translate-y-0 md:text-sm"
              : undefined
        }
        id={id}
        aria-label={ariaLabel}
        aria-required={ariaRequired || undefined}
        aria-invalid={invalid || undefined}
        aria-describedby={ariaDescribedBy}
      >
        <SelectValue placeholder={placeholder} />
      </SelectTrigger>
      <SelectContent align="start">
        {options.map((option) => (
          <SelectItem key={option.value} value={option.value}>
            {option.label}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
}
