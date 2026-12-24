import React from "react";

interface SlidingSwitchProps<T extends string> {
  label: string;
  options: readonly [SwitchOption<T>, SwitchOption<T>];
  /** Neither side is highlighted when this matches no option. */
  value: T | null | undefined;
  onChange: (value: T) => void;
  disabled?: boolean;
  className?: string;
  buttonClassName?: string;
}

interface SwitchOption<T extends string> {
  value: T;
  text: string;
  /** Spoken name when the text is only a symbol. */
  name?: string;
}

export const DISCOUNT_TYPE_OPTIONS = [
  { value: "percentage", text: "%", name: "Discount in percent" },
  { value: "value", text: "৳", name: "Discount in taka" },
] as const;

/** Two choices with a pill that slides to the selected one. */
export function SlidingSwitch<T extends string>({
  label,
  options,
  value,
  onChange,
  disabled = false,
  className = "",
  buttonClassName = "min-h-11 px-2 text-sm",
}: SlidingSwitchProps<T>) {
  const selectedIndex = options.findIndex((option) => option.value === value);

  return (
    <div
      role="group"
      aria-label={label}
      className={`relative isolate grid grid-cols-2 rounded-xl bg-slate-200/70 p-1 ${className}`}
    >
      {selectedIndex >= 0 && (
        <span
          aria-hidden
          className={`absolute inset-y-1 left-1 -z-10 w-[calc(50%-0.25rem)] rounded-lg bg-white shadow-sm transition-transform duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] ${
            selectedIndex === 1 ? "translate-x-full" : "translate-x-0"
          }`}
        />
      )}
      {options.map((option) => {
        const isSelected = option.value === value;
        return (
          <button
            key={option.value}
            type="button"
            aria-label={option.name}
            aria-pressed={isSelected}
            disabled={disabled}
            onClick={() => !isSelected && onChange(option.value)}
            className={`cursor-pointer rounded-lg font-semibold transition-colors duration-200 focus-visible:outline-2 focus-visible:outline-clinic disabled:cursor-not-allowed disabled:opacity-60 ${buttonClassName} ${
              isSelected ? "text-clinic-ink" : "text-slate-600 hover:text-slate-900"
            }`}
          >
            {option.text}
          </button>
        );
      })}
    </div>
  );
}

export default SlidingSwitch;
