import { describe, expect, it } from "vitest";
import {
  arrivals,
  badgeText,
  newestFirst,
  timeAgo,
  unreadCount,
  withRead,
} from "../src/social/notifications";
import { createMockNotificationsApi } from "../src/social/mockApi";
import { ApiError } from "../src/dietary/api";
import type { NotificationItem } from "../src/social/types";

const NOW = Date.parse("2026-11-28T18:00:00Z");
const ago = (minutes: number) => new Date(NOW - minutes * 60_000).toISOString();

const note = (
  id: number,
  minutes: number,
  isRead = false,
): NotificationItem => ({
  id,
  eventId: 1,
  eventName: "Friendsgiving",
  message: `message ${id}`,
  isRead,
  createdAt: ago(minutes),
});

describe("badge", () => {
  it("counts unread only and caps at 9+", () => {
    expect(unreadCount([note(1, 5), note(2, 5, true), note(3, 1)])).toBe(2);
    expect(badgeText(0)).toBe("");
    expect(badgeText(3)).toBe("3");
    expect(badgeText(9)).toBe("9");
    expect(badgeText(12)).toBe("9+");
  });
});

describe("timeAgo", () => {
  it("rounds down to minutes, hours, days, then a date", () => {
    expect(timeAgo(ago(0), NOW)).toBe("now");
    expect(timeAgo(ago(0.9), NOW)).toBe("now");
    expect(timeAgo(ago(5), NOW)).toBe("5m");
    expect(timeAgo(ago(150), NOW)).toBe("2h");
    expect(timeAgo(ago(3 * 24 * 60), NOW)).toBe("3d");
    // Built from local time so it's Nov 3 in whatever time zone runs the test.
    const nov3 = new Date(2026, 10, 3, 12).toISOString();
    expect(timeAgo(nov3, NOW)).toBe("Nov 3");
  });

  it("treats a slightly future clock as now", () => {
    expect(timeAgo(ago(-1), NOW)).toBe("now");
  });
});

describe("arrivals", () => {
  it("returns unread notifications not seen before, newest first", () => {
    const seen = new Set([1, 2]);
    const list = [note(1, 50), note(2, 40), note(3, 10), note(4, 1)];
    expect(arrivals(seen, list).map((n) => n.id)).toEqual([4, 3]);
  });

  it("ignores new ones that are already read", () => {
    expect(arrivals(new Set(), [note(5, 1, true)])).toEqual([]);
  });
});

describe("ordering and marking", () => {
  it("sorts newest first, breaking ties by id", () => {
    const list = [note(1, 30), note(3, 5), note(2, 5)];
    expect(newestFirst(list).map((n) => n.id)).toEqual([3, 2, 1]);
  });

  it("marks only the given ids read", () => {
    const list = withRead([note(1, 5), note(2, 5)], new Set([2]));
    expect(list.map((n) => n.isRead)).toEqual([false, true]);
  });
});

describe("createMockNotificationsApi", () => {
  it("lists newest first, marks read, and takes pushed notifications", async () => {
    const api = createMockNotificationsApi([note(1, 60), note(2, 5)], {
      delayMs: 0,
    });
    expect((await api.list()).map((n) => n.id)).toEqual([2, 1]);

    const read = await api.markRead(1);
    expect(read.isRead).toBe(true);

    api.push({ message: "new", eventId: 1, eventName: "Friendsgiving" });
    const [first] = await api.list();
    expect(first).toMatchObject({ id: 3, message: "new", isRead: false });

    await expect(api.markRead(99)).rejects.toBeInstanceOf(ApiError);
  });
});
