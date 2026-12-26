import type {
  EventInfo,
  EventSummary,
  CategoryDetail,
  ClaimDetail,
} from "@potluck/shared";
import type {
  Event,
  MemberRole,
  Prisma,
  Claim,
} from "./generated/prisma/client.js";

type CategoryWithClaims = Prisma.CategoryGetPayload<{
  include: { claims: true };
}>;
// Turns database rows into the response types in @potluck/shared, with dates as ISO strings.

// The public event fields every event response shares, safe to show non-members.
export function toEventInfo(event: Event): EventInfo {
  return {
    id: event.id,
    name: event.name,
    description: event.description,
    startTime: event.startTime.toISOString(),
    cancelledAt: event.cancelledAt?.toISOString() ?? null,
    inviteCode: event.inviteCode,
  };
}

// Members only.
export function toEventSummary(event: Event, myRole: MemberRole): EventSummary {
  return { ...toEventInfo(event), location: event.location, myRole };
}

export function toCategoryDetail(category: CategoryWithClaims): CategoryDetail {
  return {
    id: category.id,
    name: category.name,
    targetCount: category.targetCount,
    filledCount: category.claims.length,
    claims: category.claims.map(toClaimDetail),
  };
}

export function toClaimDetail(claim: Claim): ClaimDetail {
  return {
    id: claim.id,
    userId: claim.userId,
    dishName: claim.dishName,
    notes: claim.notes,
    contains: claim.contains,
    containsCustom: claim.containsCustom,
    ingredients: claim.ingredients,
  };
}
