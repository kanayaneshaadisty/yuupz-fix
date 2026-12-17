"use client";

import { useState } from "react";
import { format, isValid, parseISO } from "date-fns";
import { id as indonesianLocale } from "date-fns/locale";
import { CalendarDays, X } from "lucide-react";
import * as Popover from "@radix-ui/react-popover";

import { Button } from "@/components/ui/button";
import { Calendar } from "@/components/ui/calendar";

export function DatePickerField({
  id,
  value,
  onValueChange,
  placeholder = "Pilih tanggal",
  disabled,
  minDate,
  maxDate,
  invalid,
  clearable = false,
}: {
  id?: string;
  value: string;
  onValueChange: (value: string) => void;
  placeholder?: string;
  disabled?: boolean;
  minDate?: Date;
  maxDate?: Date;
  invalid?: boolean;
  clearable?: boolean;
}) {
  const [open, setOpen] = useState(false);
  const parsed = value ? parseISO(value) : undefined;
  const selected = parsed && isValid(parsed) ? parsed : undefined;
  const disabledDates = [
    ...(minDate ? [{ before: minDate }] : []),
    ...(maxDate ? [{ after: maxDate }] : []),
  ];

  return (
    <Popover.Root open={open} onOpenChange={setOpen}>
      <div className="relative">
        <Popover.Trigger asChild>
          <Button
            id={id}
            type="button"
            variant="outline"
            aria-haspopup="dialog"
            aria-expanded={open}
            aria-invalid={invalid || undefined}
            disabled={disabled}
            className="h-10 w-full justify-start gap-2 px-3 font-normal aria-expanded:border-ring aria-expanded:ring-3 aria-expanded:ring-ring/25"
          >
            <CalendarDays aria-hidden="true" className="size-4 text-muted-foreground" />
            <span className={selected ? "text-foreground" : "text-muted-foreground"}>
              {selected
                ? format(selected, "d MMM yyyy", { locale: indonesianLocale })
                : placeholder}
            </span>
          </Button>
        </Popover.Trigger>
        {clearable && selected && !disabled ? (
          <button
            type="button"
            aria-label="Hapus tanggal"
            className="absolute right-9 top-1/2 z-10 -translate-y-1/2 rounded-md p-1 text-muted-foreground transition-colors hover:bg-muted hover:text-foreground active:translate-y-[-45%] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/40"
            onClick={() => onValueChange("")}
          >
            <X aria-hidden="true" className="size-3.5" />
          </button>
        ) : null}
      </div>
      <Popover.Portal>
        <Popover.Content
          side="bottom"
          align="start"
          sideOffset={6}
          collisionPadding={12}
          className="z-50 w-[min(20rem,calc(100vw-1.5rem))] rounded-2xl border border-border bg-popover p-3 text-popover-foreground shadow-xl shadow-foreground/10 outline-none data-[state=open]:animate-in data-[state=open]:fade-in-0 data-[state=open]:zoom-in-95"
        >
          <Calendar
            mode="single"
            selected={selected}
            onSelect={(date) => {
              onValueChange(
                date ? format(date, "yyyy-MM-dd", { locale: indonesianLocale }) : "",
              );
              setOpen(false);
            }}
            disabled={disabledDates}
            defaultMonth={selected ?? minDate ?? new Date()}
            startMonth={minDate}
            endMonth={maxDate}
            autoFocus
          />
        </Popover.Content>
      </Popover.Portal>
    </Popover.Root>
  );
}
