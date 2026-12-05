import { useState } from "react";
import { MetaIcon } from "../components/MetaIcon";
import { inviteLink } from "../utils/invites";

// A small pill next to the event's name: the invite code, and a button that
// copies the full link. The code is for reading out loud; the link is for
// sending in a message. Both work in "Join now" on the My events page.
export function InviteBox({ code }: { code: string }) {
  const [status, setStatus] = useState<"idle" | "copied" | "failed">("idle");
  const link = inviteLink(code);

  async function copy() {
    try {
      await navigator.clipboard.writeText(link);
      setStatus("copied");
      window.setTimeout(() => setStatus("idle"), 2000);
    } catch {
      setStatus("failed"); // clipboard blocked: show the link to copy by hand
    }
  }

  return (
    <div className="invite-box">
      <span className="invite-chip">
        <span className="invite-code" title="Invite code">
          <MetaIcon name="ticket" />
          <span className="sr-only">Invite code </span>
          <b>{code}</b>
        </span>
        <button
          type="button"
          className="invite-copy"
          aria-label={status === "copied" ? "Link copied" : "Copy invite link"}
          onClick={() => void copy()}
        >
          <MetaIcon name="link" />
          <span aria-hidden="true">
            {status === "copied" ? "Copied!" : "Copy link"}
          </span>
        </button>
      </span>
      {status === "failed" && (
        <input
          aria-label="Invite link"
          readOnly
          value={link}
          onFocus={(e) => e.target.select()}
        />
      )}
    </div>
  );
}
