// HTTP calls for the notification bell and polls. Same auth and error
// handling as the dietary calls (see ../dietary/api.ts).
import { request } from "../dietary/api";
import type {
  CreatePollBody,
  NotificationItem,
  PollDetail,
  UpdateNotificationBody,
  UpdatePollBody,
  VoteBody,
} from "./types";

// Components take these as props, so previews and tests can pass a mock.
export type NotificationsApi = {
  list(): Promise<NotificationItem[]>;
  markRead(id: number): Promise<NotificationItem>;
};

export type PollsApi = {
  list(eventId: number): Promise<PollDetail[]>;
  create(claimId: number, body: CreatePollBody): Promise<PollDetail>;
  vote(pollId: number, optionId: number): Promise<PollDetail>;
  close(pollId: number): Promise<PollDetail>;
  remove(pollId: number): Promise<void>;
};

const json = (method: string, body: unknown): RequestInit => ({
  method,
  body: JSON.stringify(body),
});

export const notificationsApi: NotificationsApi = {
  list: () => request<NotificationItem[]>("/api/notifications"),
  markRead: (id) =>
    request<NotificationItem>(
      `/api/notifications/${id}`,
      json("PATCH", { isRead: true } satisfies UpdateNotificationBody),
    ),
};

export const pollsApi: PollsApi = {
  list: (eventId) => request<PollDetail[]>(`/api/events/${eventId}/polls`),
  create: (claimId, body) =>
    request<PollDetail>(`/api/claims/${claimId}/polls`, json("POST", body)),
  vote: (pollId, optionId) =>
    request<PollDetail>(
      `/api/polls/${pollId}/vote`,
      json("PUT", { optionId } satisfies VoteBody),
    ),
  close: (pollId) =>
    request<PollDetail>(
      `/api/polls/${pollId}`,
      json("PATCH", { closed: true } satisfies UpdatePollBody),
    ),
  remove: async (pollId) => {
    await request<unknown>(`/api/polls/${pollId}`, { method: "DELETE" });
  },
};
