// Dietary notification hooks (Person 3).
//
// Routes call these AFTER their write has committed. Each hook looks up
// whatever it needs itself, so callers only pass ids.
//
// Hooks never throw: a failed notification must not turn a successful
// join/claim/restriction save into a 500. Errors are logged instead, so
// callers can simply `await` them without a try/catch.
//
// Who calls what:
//   onMemberJoined         POST /api/invites/:code/join   (new members only)
//   onDishSaved            POST /api/categories/:categoryId/claims, PATCH /api/claims/:claimId
//   onRestrictionsChanged  PUT  /api/me/restrictions

// Runs a hook body and logs instead of throwing.
async function safely(name: string, body: () => Promise<void>): Promise<void> {
  try {
    await body();
  } catch (err) {
    console.error(`[dietary hook] ${name} failed:`, err);
  }
}

// A user just joined an event as a new member.
// Will notify owners of dishes in that event whose contents clash with the
// new member's restrictions (anonymously: the notification names the
// ingredient, not the person).
export async function onMemberJoined(
  eventId: number,
  userId: number,
): Promise<void> {
  await safely("onMemberJoined", async () => {
    void eventId;
    void userId;
    // TODO(Person 3): implement
  });
}

// A claim was created or edited (dish name, contains, containsCustom).
// Will notify the dish owner if the dish clashes with any member's
// restrictions in that event.
export async function onDishSaved(claimId: number): Promise<void> {
  await safely("onDishSaved", async () => {
    void claimId;
    // TODO(Person 3): implement
  });
}

// A user's restriction list was replaced.
// Will re-check every active event the user belongs to and notify owners of
// dishes that now clash.
export async function onRestrictionsChanged(userId: number): Promise<void> {
  await safely("onRestrictionsChanged", async () => {
    void userId;
    // TODO(Person 3): implement
  });
}
