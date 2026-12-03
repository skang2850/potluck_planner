// Turning polls into PollDetail responses. No database access here (only
// types), so tests run without Postgres. The query shape lives next to the
// serializer so the two can't drift apart.

import type { PollDetail } from "@potluck/shared";
import type { Prisma } from "../generated/prisma/client.js";

// Everything toPollDetail needs. `votes` on each option is filtered to the
// viewer's own vote, so who else voted never leaves the database.
export function pollInclude(viewerId: number) {
  return {
    claim: {
      select: {
        id: true,
        userId: true,
        dishName: true,
        member: { select: { user: { select: { name: true } } } },
      },
    },
    options: {
      orderBy: { id: "asc" },
      select: {
        id: true,
        label: true,
        _count: { select: { votes: true } },
        votes: { where: { userId: viewerId }, select: { userId: true } },
      },
    },
  } satisfies Prisma.PollInclude;
}

export type PollRow = Prisma.PollGetPayload<{
  include: ReturnType<typeof pollInclude>;
}>;

export function toPollDetail(poll: PollRow, viewerId: number): PollDetail {
  return {
    id: poll.id,
    claimId: poll.claim.id,
    dishName: poll.claim.dishName,
    ownerName: poll.claim.member.user.name,
    isMine: poll.claim.userId === viewerId,
    question: poll.question,
    closed: poll.closed,
    options: poll.options.map((o) => ({
      id: o.id,
      label: o.label,
      votes: o._count.votes,
    })),
    myVote: poll.options.find((o) => o.votes.length > 0)?.id ?? null,
  };
}
