"use client";

import { ChevronLeft, ChevronRight } from "lucide-react";
import { DayPicker, getDefaultClassNames, type DayPickerProps } from "react-day-picker";
import { id } from "date-fns/locale";

import { cn } from "cn";

const defaultClassNames = getDefaultClassNames();

export function Calendar({ className, classNames, components, ...props }: DayPickerProps) {
  return (
    <DayPicker
      locale={id}
      weekStartsOn={1}
      showOutsideDays
      className={cn("w-full", className)}
      classNames={{
        ...defaultClassNames,
        root: "w-full",
        months: "flex w-full",
        month: "w-full space-y-3",
        month_caption: "relative flex h-9 items-center justify-center px-10",
        caption_label: "text-sm font-semibold capitalize text-foreground",
        nav: "absolute inset-x-1 flex items-center justify-between",
        button_previous:
          "inline-flex size-8 items-center justify-center rounded-lg text-muted-foreground transition-colors hover:bg-muted hover:text-foreground active:translate-y-px focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/40 disabled:pointer-events-none disabled:opacity-40",
        button_next:
          "inline-flex size-8 items-center justify-center rounded-lg text-muted-foreground transition-colors hover:bg-muted hover:text-foreground active:translate-y-px focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/40 disabled:pointer-events-none disabled:opacity-40",
        chevron: "size-4 fill-none",
        month_grid: "w-full border-collapse",
        weekdays: "flex",
        weekday:
          "flex-1 py-2 text-center text-[11px] font-medium capitalize text-muted-foreground",
        weeks: "flex flex-col gap-1",
        week: "flex w-full",
        day: "relative h-9 flex-1 p-0 text-center text-sm",
        day_button:
          "inline-flex size-9 items-center justify-center rounded-lg text-sm text-foreground outline-none transition-[background-color,color,box-shadow,transform] hover:bg-secondary hover:text-secondary-foreground active:translate-y-px focus-visible:ring-2 focus-visible:ring-ring/40 aria-selected:bg-primary aria-selected:font-semibold aria-selected:text-primary-foreground",
        today:
          "text-primary [&>button]:font-semibold [&>button]:ring-1 [&>button]:ring-primary/25",
        selected:
          "text-primary-foreground [&>button]:bg-primary [&>button]:text-primary-foreground",
        outside: "text-muted-foreground/55 [&>button]:text-muted-foreground/55",
        disabled: "opacity-35 [&>button]:pointer-events-none",
        focused: "z-10 outline-none [&>button]:ring-2 [&>button]:ring-ring/50",
        hidden: "invisible",
        ...classNames,
      }}
      components={{
        Chevron: ({ orientation, className: chevronClassName, ...chevronProps }) =>
          orientation === "left" ? (
            <ChevronLeft
              aria-hidden="true"
              className={cn(defaultClassNames.chevron, chevronClassName)}
              {...chevronProps}
            />
          ) : (
            <ChevronRight
              aria-hidden="true"
              className={cn(defaultClassNames.chevron, chevronClassName)}
              {...chevronProps}
            />
          ),
        ...components,
      }}
      {...props}
    />
  );
}
