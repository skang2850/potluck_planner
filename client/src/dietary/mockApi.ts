// In-memory stand-ins for the dietary endpoints, for previews and for working
// without a database. They validate and sort the way the server does.
import {
  FoodTag,
  PutRestrictionsBody,
  type MyRestrictions,
} from "@potluck/shared";
import { ApiError, type RestrictionsApi } from "./api";

type MockOptions = {
  delayMs?: number;
};

function wait(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

// The server orders tags by the enum's declared order (Postgres enum sort)
// and custom labels alphabetically.
function sortLikeServer(r: MyRestrictions): MyRestrictions {
  const order = (tag: FoodTag) => FoodTag.options.indexOf(tag);
  return {
    tags: [...r.tags].sort((a, b) => order(a.tag) - order(b.tag)),
    custom: [...r.custom].sort((a, b) => a.label.localeCompare(b.label)),
  };
}

export function createMockRestrictionsApi(
  initial: MyRestrictions = { tags: [], custom: [] },
  { delayMs = 350 }: MockOptions = {},
): RestrictionsApi {
  let stored = sortLikeServer(initial);
  return {
    async load() {
      await wait(delayMs);
      return structuredClone(stored);
    },
    async save(body) {
      await wait(delayMs);
      const parsed = PutRestrictionsBody.safeParse(body);
      if (!parsed.success) throw new ApiError(400, "Invalid restrictions");
      stored = sortLikeServer(parsed.data);
      return structuredClone(stored);
    },
  };
}
