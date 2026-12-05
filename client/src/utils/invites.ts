// The link a host shares. The "#" is there because the app uses HashRouter.
export function inviteLink(code: string): string {
  return `${window.location.origin}${import.meta.env.BASE_URL}#/invite/${code}`;
}

// Accepts a bare code or a whole pasted invite link.
export function parseInviteCode(text: string): string {
  return (text.trim().split("/").pop() ?? "").toUpperCase();
}
