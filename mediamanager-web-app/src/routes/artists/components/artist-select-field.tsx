import type { Ref } from "react";
import { Field, FieldError, FieldLabel } from "@/components/ui/field";
import { Select, SelectContent, SelectGroup, SelectItem, SelectLabel, SelectTrigger, SelectValue } from "@/components/ui/select";

type ArtistSelectFieldProps<Value extends string> = {
  id: string;
  label: string;
  items: { label: string; value: Value }[];
  /** null while nothing is chosen yet. */
  value: Value | null;
  onValueChange: (value: Value) => void;
  required?: boolean;
  error?: string;
  triggerRef?: Ref<HTMLButtonElement>;
};

/** One choice about an artist (type, gender or status), shared by the dialogs to add and to edit one. */
export function ArtistSelectField<Value extends string>({
  id,
  label,
  items,
  value,
  onValueChange,
  required = false,
  error,
  triggerRef,
}: ArtistSelectFieldProps<Value>) {
  return (
    <Field>
      <FieldLabel htmlFor={id}>{label}{required && " (required)"}</FieldLabel>
      {/* With `items` the trigger shows the label ("Active") and not the value ("active"). */}
      <Select items={items} value={value} onValueChange={(next) => next && onValueChange(next)}>
        <SelectTrigger
          ref={triggerRef}
          id={id}
          className="w-full"
          aria-required={required}
          aria-invalid={Boolean(error)}
          aria-describedby={error ? `${id}-error` : undefined}
        >
          <SelectValue placeholder={`Choose a ${label.toLowerCase()}`} />
        </SelectTrigger>
        <SelectContent alignItemWithTrigger={false}>
          <SelectGroup>
            <SelectLabel>{label}</SelectLabel>
            {items.map((item) => (
              <SelectItem key={item.value} value={item.value}>
                {item.label}
              </SelectItem>
            ))}
          </SelectGroup>
        </SelectContent>
      </Select>
      <FieldError id={`${id}-error`}>{error}</FieldError>
    </Field>
  );
}
