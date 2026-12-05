import type { ComponentProps } from "react";

type Props = ComponentProps<"button"> & {
  variant?: "primary" | "secondary" | "danger" | "link";
};

// Defaults to type="button" so it never submits a form by accident.
export function Button({
  variant = "primary",
  type = "button",
  className = "",
  ...rest
}: Props) {
  return (
    <button type={type} className={`btn ${variant} ${className}`} {...rest} />
  );
}
