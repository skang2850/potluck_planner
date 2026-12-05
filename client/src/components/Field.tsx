import type { ComponentProps } from "react";

// A labelled input. Takes every normal <input> prop.
export function Field({
  label,
  ...input
}: ComponentProps<"input"> & { label: string }) {
  return (
    <label className="field">
      <span>{label}</span>
      <input {...input} />
    </label>
  );
}

export function TextAreaField({
  label,
  ...textarea
}: ComponentProps<"textarea"> & { label: string }) {
  return (
    <label className="field">
      <span>{label}</span>
      <textarea rows={3} {...textarea} />
    </label>
  );
}
