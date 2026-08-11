import { useState } from "react";

interface NumberInputProps {
  value: number;
  onChange: (value: number) => void;
  min?: number;
  max?: number;
  step?: string | number;
}

/**
 * A number input that's allowed to sit blank while the user is actively
 * editing it (e.g. clearing a field to type a fresh value), rather than
 * snapping back to "0" on every keystroke. The underlying value still
 * defaults to 0 for any calculation while the field is blank; the display
 * only shows "0" again once the field loses focus still empty.
 */
export function NumberInput({ value, onChange, min, max, step }: NumberInputProps) {
  const [text, setText] = useState(String(value));

  return (
    <input
      type="number"
      min={min}
      max={max}
      step={step}
      value={text}
      onChange={(e) => {
        const raw = e.target.value;
        setText(raw);
        const parsed = raw === "" || raw === "-" ? 0 : Number(raw);
        if (!Number.isNaN(parsed)) onChange(parsed);
      }}
      onBlur={() => {
        if (text === "" || text === "-" || Number.isNaN(Number(text))) setText(String(value));
      }}
    />
  );
}
