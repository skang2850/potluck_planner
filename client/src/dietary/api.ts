// HTTP calls for the dietary pages.
//
// Auth: until the Firebase sign-in screens exist, local dev can act as a
// seed user by setting VITE_DEV_UID=seed-alice in client/.env.local (the
// server needs DEV_AUTH_BYPASS=true). Once sign-in lands, call
// setAuthHeadersProvider() with a function that returns
// { Authorization: `Bearer ${await user.getIdToken()}` }.
// If the core frontend ends up with its own fetch helper, swap request() for it.
import type { MyRestrictions, PutRestrictionsBody } from "@potluck/shared";

const API_BASE: string = import.meta.env.VITE_API_URL ?? "";

export type AuthHeadersProvider = () =>
  Record<string, string> | Promise<Record<string, string>>;

let authHeaders: AuthHeadersProvider = (): Record<string, string> => {
  const devUid: string | undefined = import.meta.env.DEV
    ? import.meta.env.VITE_DEV_UID
    : undefined;
  return devUid ? { "X-Dev-Uid": devUid } : {};
};

export function setAuthHeadersProvider(provider: AuthHeadersProvider): void {
  authHeaders = provider;
}

export class ApiError extends Error {
  readonly status: number;

  constructor(status: number, message: string) {
    super(message);
    this.name = "ApiError";
    this.status = status;
  }
}

// A sentence to show the user for any thrown error.
export function errorMessage(err: unknown): string {
  if (err instanceof ApiError) {
    if (err.status === 401) return "You're signed out. Sign in and try again.";
    return err.message;
  }
  return "Something went wrong. Please try again.";
}

// Sends JSON, parses JSON, and turns { error } responses into ApiError.
export async function request<T>(
  path: string,
  init: RequestInit = {},
): Promise<T> {
  const headers = new Headers(init.headers);
  for (const [name, value] of Object.entries(await authHeaders())) {
    headers.set(name, value);
  }
  if (init.body !== undefined) headers.set("Content-Type", "application/json");

  let res: Response;
  try {
    res = await fetch(`${API_BASE}${path}`, { ...init, headers });
  } catch {
    throw new ApiError(0, "Can't reach the server. Check your connection.");
  }

  const data: unknown = await res.json().catch(() => null);
  if (!res.ok) {
    const message =
      data !== null &&
      typeof data === "object" &&
      "error" in data &&
      typeof data.error === "string"
        ? data.error
        : `Request failed (${res.status})`;
    throw new ApiError(res.status, message);
  }
  return data as T;
}

// ---------------------------------------------------------------------------
// GET / PUT /api/me/restrictions
// ---------------------------------------------------------------------------

// Components take this as a prop, so previews and tests can pass a mock.
export type RestrictionsApi = {
  load(): Promise<MyRestrictions>;
  save(body: PutRestrictionsBody): Promise<MyRestrictions>;
};

export const restrictionsApi: RestrictionsApi = {
  load: () => request<MyRestrictions>("/api/me/restrictions"),
  save: (body) =>
    request<MyRestrictions>("/api/me/restrictions", {
      method: "PUT",
      body: JSON.stringify(body),
    }),
};
