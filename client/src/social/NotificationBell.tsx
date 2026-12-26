// Bell for the top bar: a red badge with the unread count, and a panel
// listing notifications. Checks GET /api/notifications every `pollMs` and
// when the user returns to the tab. A notification that arrives while the
// page is open pops up as an alert (Figma, Flow 5: "Change my dish" /
// "Not now"); ones already there on load only count in the badge.
//
//   <NotificationBell onOpen={(n) => n.eventId && navigate(`/events/${n.eventId}`)} />
//
// Clicking a notification, or "Change my dish", marks it read and calls
// onOpen. Messages come from the server and never name the guest.
import {
  useCallback,
  useEffect,
  useId,
  useRef,
  useState,
  type CSSProperties,
} from "react";
import { errorMessage } from "../dietary/api";
import { AlertIcon } from "../dietary/Chip";
import { notificationsApi, type NotificationsApi } from "./api";
import {
  arrivals,
  badgeText,
  newestFirst,
  timeAgo,
  unreadCount,
  withRead,
} from "./notifications";
import type { NotificationItem } from "./types";
import { usePolling } from "./usePolling";
import "../dietary/dietary.css";
import "./social.css";

type Props = {
  // Defaults to the real endpoints. Pass a stable object.
  api?: NotificationsApi;
  pollMs?: number;
  onOpen?: (n: NotificationItem) => void;
  maxShown?: number;
  alertTitle?: string;
};

export function NotificationBell({
  api = notificationsApi,
  pollMs = 30_000,
  onOpen,
  maxShown = 20,
  alertTitle = "Dietary conflict with your dish",
}: Props) {
  const [list, setList] = useState<NotificationItem[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [open, setOpen] = useState(false);
  // Which edge of the bell the panel lines up with; flips when the bell sits
  // too close to the left of the screen for a right-aligned panel.
  const [side, setSide] = useState<"left" | "right">("right");
  // Bottom of the bell, for phones, where the panel spans the screen.
  const [top, setTop] = useState(64);
  const [alert, setAlert] = useState<NotificationItem | null>(null);
  const [now, setNow] = useState(() => Date.now());
  // Ids from the previous fetch; null until the first one.
  const seen = useRef<Set<number> | null>(null);
  const wrap = useRef<HTMLDivElement>(null);
  const button = useRef<HTMLButtonElement>(null);
  const panelId = useId();

  const load = useCallback(
    () =>
      api.list().then(
        (fetched) => {
          const next = newestFirst(fetched);
          setList(next);
          setError(null);
          setNow(Date.now());
          if (seen.current) {
            const fresh = arrivals(seen.current, next);
            if (fresh.length > 0) setAlert(fresh[0]);
          }
          seen.current = new Set(next.map((n) => n.id));
        },
        (err: unknown) => setError(errorMessage(err)),
      ),
    [api],
  );

  useEffect(() => {
    void load();
  }, [load]);
  usePolling(() => void load(), pollMs);

  // Close the panel on Escape or a click outside it.
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setOpen(false);
        button.current?.focus();
      }
    };
    const onPointer = (e: PointerEvent) => {
      if (!wrap.current?.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener("keydown", onKey);
    document.addEventListener("pointerdown", onPointer);
    return () => {
      document.removeEventListener("keydown", onKey);
      document.removeEventListener("pointerdown", onPointer);
    };
  }, [open]);

  // Marks read here first, then on the server; reloads if that fails.
  function markRead(ids: number[]) {
    if (ids.length === 0) return;
    const set = new Set(ids);
    setList((l) => l && withRead(l, set));
    setAlert((a) => (a && set.has(a.id) ? null : a));
    Promise.all(ids.map((id) => api.markRead(id))).catch(() => void load());
  }

  function openItem(n: NotificationItem) {
    if (!n.isRead) markRead([n.id]);
    setOpen(false);
    setAlert(null);
    onOpen?.(n);
  }

  const unread = list ? unreadCount(list) : 0;
  const badge = badgeText(unread);
  const label =
    unread > 0
      ? `Notifications, ${unread} unread`
      : "Notifications, none unread";

  return (
    <div className="dt dt-bell" ref={wrap}>
      <button
        ref={button}
        type="button"
        className="dt-bell-btn"
        aria-label={label}
        aria-expanded={open}
        aria-controls={panelId}
        onClick={() => {
          const rect = button.current?.getBoundingClientRect();
          setSide((rect?.right ?? 0) < PANEL_WIDTH + 12 ? "left" : "right");
          setTop(Math.round((rect?.bottom ?? 56) + 8));
          setOpen((o) => !o);
          setNow(Date.now());
        }}
      >
        <BellIcon />
        {badge && (
          <span className="dt-bell-badge" aria-hidden="true">
            {badge}
          </span>
        )}
      </button>

      {open && (
        <div
          id={panelId}
          className={`dt-bell-panel side-${side}`}
          style={{ "--dt-bell-top": `${top}px` } as CSSProperties}
          role="dialog"
          aria-label="Notifications"
        >
          <div className="dt-bell-head">
            <h2 className="dt-bell-title">Notifications</h2>
            {unread > 0 && (
              <button
                type="button"
                className="dt-link"
                onClick={() =>
                  markRead(
                    (list ?? []).filter((n) => !n.isRead).map((n) => n.id),
                  )
                }
              >
                Mark all as read
              </button>
            )}
          </div>
          {error && (
            <p className="dt-err dt-bell-note" role="alert">
              {error}{" "}
              <button
                type="button"
                className="dt-link"
                onClick={() => void load()}
              >
                Try again
              </button>
            </p>
          )}
          {list === null ? (
            !error && <p className="dt-bell-note">Loading…</p>
          ) : list.length === 0 ? (
            <p className="dt-bell-note">You're all caught up.</p>
          ) : (
            <ul className="dt-bell-list">
              {list.slice(0, maxShown).map((n) => (
                <li key={n.id}>
                  <button
                    type="button"
                    className={`dt-bell-item${n.isRead ? "" : " is-unread"}`}
                    onClick={() => openItem(n)}
                  >
                    <span className="dt-bell-dot" aria-hidden="true" />
                    <span className="dt-bell-text">
                      <span className="dt-bell-msg">{n.message}</span>
                      <span className="dt-bell-meta">
                        {[n.eventName, timeAgo(n.createdAt, now)]
                          .filter(Boolean)
                          .join(" · ")}
                        {!n.isRead && <span className="dt-sr">, unread</span>}
                      </span>
                    </span>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>
      )}

      {alert && (
        <div className="dt-toast" role="alert">
          <div className="dt-toast-head">
            <AlertIcon />
            <b className="dt-toast-title">{alertTitle}</b>
            <span className="dt-toast-time">
              {timeAgo(alert.createdAt, now)}
            </span>
          </div>
          <p className="dt-toast-msg">{alert.message}</p>
          {alert.eventName && (
            <p className="dt-toast-event">{alert.eventName}</p>
          )}
          <div className="dt-toast-actions">
            {onOpen && alert.eventId !== null ? (
              <button
                type="button"
                className="dt-btn primary"
                onClick={() => openItem(alert)}
              >
                Change my dish
              </button>
            ) : (
              <button
                type="button"
                className="dt-btn primary"
                onClick={() => markRead([alert.id])}
              >
                Got it
              </button>
            )}
            {onOpen && alert.eventId !== null && (
              <button
                type="button"
                className="dt-btn secondary"
                onClick={() => setAlert(null)}
              >
                Not now
              </button>
            )}
          </div>
        </div>
      )}
    </div>
  );
}

// Matches .dt-bell-panel's width in social.css.
const PANEL_WIDTH = 380;

function BellIcon() {
  return (
    <svg
      width="20"
      height="20"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d="M6 8a6 6 0 0 1 12 0c0 7 3 9 3 9H3s3-2 3-9" />
      <path d="M10.3 21a1.94 1.94 0 0 0 3.4 0" />
    </svg>
  );
}
