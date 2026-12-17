"use client";

import { useState } from "react";
import { X } from "lucide-react";

import { Button } from "@/components/ui/button";
import { SelectField } from "@/components/ui/select-field";

const HOURS = Array.from({ length: 24 }, (_, hour) => String(hour).padStart(2, "0")).map(
  (value) => ({ value, label: value }),
);
const MINUTES = Array.from({ length: 60 }, (_, minute) => String(minute).padStart(2, "0")).map(
  (value) => ({ value, label: value }),
);

type TimeParts = { hour: string; minute: string };
type DraftParts = TimeParts & { sourceValue: string };

export function TimePickerField({
  id,
  label,
  value,
  onValueChange,
  disabled = false,
  clearable = false,
  required = false,
  invalid = false,
  variant = "default",
}: {
  id: string;
  label: string;
  value: string;
  onValueChange: (value: string) => void;
  disabled?: boolean;
  clearable?: boolean;
  required?: boolean;
  invalid?: boolean;
  variant?: "default" | "form";
}) {
  const [draftParts, setDraftParts] = useState<DraftParts>();
  const parsed = parseTime(value);
  const draft = draftParts?.sourceValue === value ? draftParts : undefined;
  const hour = draft?.hour ?? parsed?.hour ?? "";
  const minute = draft?.minute ?? parsed?.minute ?? "";

  function updatePart(part: keyof TimeParts, nextValue: string) {
    const currentDraft = draftParts?.sourceValue === value ? draftParts : undefined;
    const currentHour = currentDraft?.hour ?? parsed?.hour ?? "";
    const currentMinute = currentDraft?.minute ?? parsed?.minute ?? "";
    const nextParts = {
      hour: part === "hour" ? nextValue : currentHour,
      minute: part === "minute" ? nextValue : currentMinute,
    };

    if (nextParts.hour && nextParts.minute) {
      setDraftParts(undefined);
      onValueChange(`${nextParts.hour}:${nextParts.minute}`);
      return;
    }

    setDraftParts({ ...nextParts, sourceValue: value });
  }

  function clearTime() {
    setDraftParts(undefined);
    onValueChange("");
  }

  const hasSelection = Boolean(value || draft);

  return (
    <div
      role="group"
      aria-label={label}
      className={`grid min-w-0 items-center gap-2 ${clearable && hasSelection ? "grid-cols-[minmax(0,1fr)_minmax(0,1fr)_auto]" : "grid-cols-2"}`}
    >
      <SelectField
        id={id}
        ariaLabel={`${label}, jam`}
        value={hour}
        onValueChange={(nextValue) => updatePart("hour", nextValue)}
        placeholder="Jam"
        options={HOURS}
        disabled={disabled}
        invalid={invalid}
        ariaRequired={required}
        variant={variant}
      />
      <SelectField
        id={`${id}-minute`}
        ariaLabel={`${label}, menit`}
        value={minute}
        onValueChange={(nextValue) => updatePart("minute", nextValue)}
        placeholder="Menit"
        options={MINUTES}
        disabled={disabled}
        invalid={invalid}
        ariaRequired={required}
        variant={variant}
      />
      {clearable && hasSelection ? (
        <Button
          type="button"
          size="icon-sm"
          variant="ghost"
          aria-label="Hapus waktu"
          disabled={disabled}
          onClick={clearTime}
          className="text-muted-foreground hover:text-foreground"
        >
          <X aria-hidden="true" />
        </Button>
      ) : null}
    </div>
  );
}

function parseTime(value: string): TimeParts | undefined {
  const match = /^(?:([01]\d|2[0-3])):([0-5]\d)$/.exec(value);
  return match ? { hour: match[1], minute: match[2] } : undefined;
}
