// Response and request shapes for the notification and poll endpoints
// (Person 3). The routes are still stubs, so these are a PROPOSAL, written
// from the proposal's endpoint table and the Prisma models. Once Person 3
// agrees, move them to @potluck/shared and import them from there.
// Dates are ISO strings, like the other responses.

// ---------------------------------------------------------------------------
// Notifications
//   GET   /api/notifications[?unread=true]  → NotificationItem[], newest first
//   PATCH /api/notifications/:id  { isRead: true }  → NotificationItem
// ---------------------------------------------------------------------------

export type NotificationItem = {
  id: number;
  eventId: number | null;
  // Joined from events, so the list can say where it happened. null when
  // eventId is null.
  eventName: string | null;
  // Written by the server. Anonymous: names the food, never the guest.
  message: string;
  isRead: boolean;
  createdAt: string;
};

// ---------------------------------------------------------------------------
// Polls
//   GET    /api/events/:eventId/polls   → PollDetail[]        (members)
//   POST   /api/claims/:claimId/polls   CreatePollBody → 201 PollDetail
//                                                          (claim owner)
//   PUT    /api/polls/:pollId/vote      VoteBody → PollDetail (members)
//   PATCH  /api/polls/:pollId           { closed: true } → PollDetail
//                                                          (claim owner)
//   DELETE /api/polls/:pollId           → 204                (claim owner)
// ---------------------------------------------------------------------------

export type PollOptionDetail = {
  id: number;
  label: string;
  votes: number; // a count only: who voted is never sent
};

export type PollDetail = {
  id: number;
  claimId: number;
  dishName: string; // the claim's dish
  ownerName: string; // the claim owner's display name
  isMine: boolean; // the caller owns the claim, so may close or delete
  question: string;
  closed: boolean;
  options: PollOptionDetail[]; // in the order they were written
  myVote: number | null; // the option id the caller voted for
};

export type CreatePollBody = {
  question: string; // 1 to 200 characters
  options: string[]; // 2 to 6 distinct labels, 1 to 60 characters each
};

export type VoteBody = { optionId: number };
