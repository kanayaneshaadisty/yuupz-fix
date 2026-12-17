type YuupzBrandProps = {
  size?: "default" | "compact";
};

export function YuupzBrand({ size = "default" }: YuupzBrandProps) {
  const compact = size === "compact";

  return (
    <span className="inline-flex items-center gap-3">
      <span
        className={`flex shrink-0 items-center justify-center bg-[#0b4fca] ${compact ? "size-10 rounded-xl" : "size-11 rounded-[14px]"}`}
      >
        <svg
          aria-hidden="true"
          className={compact ? "size-6" : "size-[26px]"}
          viewBox="0 0 32 32"
          fill="none"
        >
          <path
            d="M8.5 8.5 16 15.5l7.5-7M16 15.5v8"
            stroke="white"
            strokeLinecap="round"
            strokeLinejoin="round"
            strokeWidth="3"
          />
        </svg>
      </span>
      <span
        className={`font-heading font-bold tracking-[-0.055em] text-foreground ${compact ? "text-[21px]" : "text-[25px]"}`}
      >
        Yuupz
      </span>
    </span>
  );
}
