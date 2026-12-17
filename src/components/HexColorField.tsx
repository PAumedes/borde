import { useEffect, useState } from "react";
import { isValidHexColor, normalizeHexColor } from "../engine/color";

interface HexColorFieldProps {
  value: string;
  label?: string;
  ariaLabel?: string;
  invalidMessage: string;
  onChange: (hex: string) => void;
}

export function HexColorField({
  value,
  label,
  ariaLabel,
  invalidMessage,
  onChange,
}: HexColorFieldProps) {
  const [draft, setDraft] = useState(value);
  const [invalid, setInvalid] = useState(false);

  useEffect(() => {
    setDraft(value);
    setInvalid(false);
  }, [value]);

  const handleChange = (raw: string) => {
    setDraft(raw);
    if (isValidHexColor(raw)) {
      setInvalid(false);
      onChange(normalizeHexColor(raw, value));
    } else {
      setInvalid(true);
    }
  };

  const handleBlur = () => {
    if (invalid) {
      setDraft(value);
      setInvalid(false);
    }
  };

  const input = (
    <input
      type="text"
      className="text-input"
      value={draft}
      aria-label={label ? undefined : ariaLabel}
      aria-invalid={invalid}
      onChange={(e) => handleChange(e.target.value)}
      onBlur={handleBlur}
    />
  );

  return (
    <>
      {label ? (
        <label className="field">
          <span>{label}</span>
          {input}
        </label>
      ) : (
        input
      )}
      {invalid && <p className="hint-text">{invalidMessage}</p>}
    </>
  );
}
