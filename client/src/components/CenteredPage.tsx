import type { ReactNode } from "react";
import { Logo } from "./Logo";
import { TypingText } from "./TypingText";

type Props = {
  title?: string; // big heading on the orange band; types itself out
  children: ReactNode;
};

// Orange band with the logo, and one card overlapping it: log in, sign up,
// and the invite page.
export function CenteredPage({ title, children }: Props) {
  return (
    <main className="centered-page">
      <Logo />
      {title && (
        <h1 className="band-title">
          <TypingText text={title} />
        </h1>
      )}
      <div className="card">{children}</div>
    </main>
  );
}
