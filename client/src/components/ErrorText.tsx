// Renders nothing when there's no error, so you can always include it.
export function ErrorText({ children }: { children: string | null }) {
  if (!children) return null;
  return (
    <p className="error-text" role="alert">
      {children}
    </p>
  );
}
