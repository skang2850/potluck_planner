// Notification and poll shapes. They live in @potluck/shared next to the
// endpoints that return them (Person 3); re-exported here so the social
// components and tests keep importing from "./types".
export type {
  CreatePollBody,
  NotificationItem,
  PollDetail,
  PollOptionDetail,
  UpdateNotificationBody,
  UpdatePollBody,
  VoteBody,
} from "@potluck/shared";
