interface ResettableSliderProps {
  min: number;
  max: number;
  step: number;
  value: number;
  defaultValue: number;
  onChange: (value: number) => void;
  resetHint: string;
  className?: string;
  ariaLabel?: string;
}

/**
 * Range slider that resets to its default value on double-click, matching
 * Adobe Lightroom / Photoshop slider conventions.
 */
export function ResettableSlider({
  min,
  max,
  step,
  value,
  defaultValue,
  onChange,
  resetHint,
  className,
  ariaLabel,
}: ResettableSliderProps) {
  return (
    <input
      type="range"
      min={min}
      max={max}
      step={step}
      value={value}
      className={className}
      title={resetHint}
      aria-label={ariaLabel}
      onChange={(e) => onChange(Number(e.target.value))}
      onDoubleClick={() => {
        if (value !== defaultValue) {
          onChange(defaultValue);
        }
      }}
    />
  );
}
