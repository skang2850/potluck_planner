import { useState } from "react";
import { Button } from "../components/Button";
import { inviteLink } from "../utils/invites";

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
      <span>
        Invite code: <b>{code}</b>
      </span>
      <Button variant="secondary" onClick={() => void copy()}>
        {status === "copied" ? "Copied!" : "Copy invite link"}
      </Button>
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
