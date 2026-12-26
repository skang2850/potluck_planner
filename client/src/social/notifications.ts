// Pure helpers for the notification bell. No React, so they're unit-tested.
import type { NotificationItem } from "./types";

export function unreadCount(list: NotificationItem[]): number {
  return list.filter((n) => !n.isRead).length;
}

// What the red badge shows: nothing, 1 to 9, or 9+.
export function badgeText(count: number): string {
  if (count <= 0) return "";
  return count > 9 ? "9+" : String(count);
}

export function newestFirst(list: NotificationItem[]): NotificationItem[] {
  return [...list].sort(
    (a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt) || b.id - a.id,
  );
}

// "now", "5m", "2h", "3d", then a date ("Nov 3").
export function timeAgo(iso: string, now: number = Date.now()): string {
  const then = Date.parse(iso);
  const seconds = Math.max(0, (now - then) / 1000);
  if (seconds < 60) return "now";
  const minutes = Math.floor(seconds / 60);
  if (minutes < 60) return `${minutes}m`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours}h`;
  const days = Math.floor(hours / 24);
  if (days < 7) return `${days}d`;
  return new Date(then).toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
  });
}

// Unread notifications that weren't there last time, newest first. The bell
// pops the newest one up as an alert; the rest wait behind the badge.
export function arrivals(
  seen: ReadonlySet<number>,
  list: NotificationItem[],
): NotificationItem[] {
  return newestFirst(list.filter((n) => !n.isRead && !seen.has(n.id)));
}

export function withRead(
  list: NotificationItem[],
  ids: ReadonlySet<number>,
): NotificationItem[] {
  return list.map((n) => (ids.has(n.id) ? { ...n, isRead: true } : n));
}
