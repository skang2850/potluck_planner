import type {
  CategoryDetail,
  ClaimDetail,
  CreateCategoryBody,
  CreateClaimInput,
  CreateEventInput,
  DietarySummary,
  DishReach,
  DishReachInput,
  EventDetail,
  EventSummary,
  InvitePreview,
  UpdateCategoryBody,
  UpdateEventInput,
} from "@potluck/shared";
import { request } from "./dietary/api";
import type { User } from "./types";

// One function per endpoint. They throw ApiError; show it with errorMessage().

const json = (method: string, body: unknown): RequestInit => ({
  method,
  body: JSON.stringify(body),
});

export const getMe = () => request<User>("/api/me");

// Events
export const getMyEvents = () => request<EventSummary[]>("/api/events");
export const getEvent = (eventId: number) =>
  request<EventDetail>(`/api/events/${eventId}`);
export const createEvent = (body: CreateEventInput) =>
  request<EventSummary>("/api/events", json("POST", body));
export const updateEvent = (eventId: number, body: UpdateEventInput) =>
  request<EventSummary>(`/api/events/${eventId}`, json("PATCH", body));
export const cancelEvent = (eventId: number) =>
  request<null>(`/api/events/${eventId}`, { method: "DELETE" });
export const getDietarySummary = (eventId: number) =>
  request<DietarySummary>(`/api/events/${eventId}/dietary-summary`);
export const getDishReach = (eventId: number, body: DishReachInput) =>
  request<DishReach>(`/api/events/${eventId}/dish-reach`, json("POST", body));

// Invites
const invitePath = (code: string) => `/api/invites/${encodeURIComponent(code)}`;
export const getInvite = (code: string) =>
  request<InvitePreview>(invitePath(code));
export const joinEvent = (code: string) =>
  request<EventSummary>(`${invitePath(code)}/join`, { method: "POST" });

// Categories (host only)
export const createCategory = (eventId: number, body: CreateCategoryBody) =>
  request<CategoryDetail>(
    `/api/events/${eventId}/categories`,
    json("POST", body),
  );
export const updateCategory = (categoryId: number, body: UpdateCategoryBody) =>
  request<CategoryDetail>(`/api/categories/${categoryId}`, json("PATCH", body));
export const deleteCategory = (categoryId: number) =>
  request<null>(`/api/categories/${categoryId}`, { method: "DELETE" });

// Claims (dishes)
export const createClaim = (categoryId: number, body: CreateClaimInput) =>
  request<ClaimDetail>(
    `/api/categories/${categoryId}/claims`,
    json("POST", body),
  );
export const updateClaim = (claimId: number, body: Partial<CreateClaimInput>) =>
  request<ClaimDetail>(`/api/claims/${claimId}`, json("PATCH", body));
export const deleteClaim = (claimId: number) =>
  request<null>(`/api/claims/${claimId}`, { method: "DELETE" });
