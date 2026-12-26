// Dev-only page laid out like the team Figma, with data from
// server/prisma/seed.ts. Viewer: Carol (vegetarian, only_me) at Friendsgiving,
// where Bob asked the whole event to avoid peanuts.
//
//   1. "Any allergies or diets?" onboarding screen (RestrictionsPage)
//   2. Event board: EventAvoidBanner, category columns, dish cards with
//      DishDietaryTags and dishCardClass()
//   3. "Claim a dish" drawer from any column: ContainsPicker +
//      DishConflictWarning, Claim disabled on an event-wide clash
//   4. NotificationBell in the top bar. "Simulate a conflict" adds a
//      notification the way a server trigger would; it pops up as the
//      Figma's alert within a couple of seconds.
//   5. PollsPanel under the board: vote, start a poll for one of your
//      dishes, close it, and "Bring <winner>" renames the dish.
//
// Saving restrictions updates the board, the way the real dietary-summary
// would after a refetch. The board, columns and drawer shell stand in for
// the core frontend's; only the dietary pieces are real components.
//
//   /dietary-preview.html            mock data, no backend needed
//   /dietary-preview.html?api=real   real GET/PUT /api/me/restrictions
//                                    (needs the server running with
//                                    DEV_AUTH_BYPASS=true and VITE_DEV_UID set).
//                                    Notifications and polls stay mocked:
//                                    their endpoints aren't built yet.
import { useEffect, useId, useState, type FormEvent } from "react";
import type { DishConflict, FoodTag } from "@potluck/shared";
import {
  ContainsPicker,
  DishConflictWarning,
  DishDietaryTags,
  EMPTY_CONTAINS,
  EventAvoidBanner,
  RestrictionsPage,
  dishCardClass,
  draftConflicts,
  hasEventConflict,
  restrictionsApi,
  type ContainsValue,
} from "..";
import { createMockRestrictionsApi } from "../mockApi";
import { EMPTY_RESTRICTIONS, type Restrictions } from "../restrictions";
import { NotificationBell, PollsPanel, type PollDetail } from "../../social";
import {
  createMockNotificationsApi,
  createMockPollsApi,
  type MockClaim,
} from "../../social/mockApi";

const USE_REAL_API =
  new URLSearchParams(window.location.search).get("api") === "real";

const CAROL: Restrictions = {
  tags: (
    [
      "beef",
      "pork",
      "poultry",
      "other_meat",
      "fish",
      "shellfish",
      "gelatin",
    ] as FoodTag[]
  ).map((tag) => ({ tag, severity: "only_me" })),
  custom: [{ label: "cilantro", severity: "only_me" }],
};

// Created once, outside render, so RestrictionsPage doesn't reload.
const api = USE_REAL_API ? restrictionsApi : createMockRestrictionsApi(CAROL);

// Other members' whole-event requests (Bob: peanuts). Never who asked.
const OTHERS: DishConflict[] = [
  { kind: "tag", item: "peanuts", scope: "event" },
];

// What dietary-summary's proposed avoid list would hold for the viewer.
function avoidFor(mine: Restrictions): DishConflict[] {
  const scope = (s: string) => (s === "whole_event" ? "event" : "you");
  return [
    ...OTHERS,
    ...mine.tags.map((t): DishConflict => ({
      kind: "tag",
      item: t.tag,
      scope: scope(t.severity),
    })),
    ...mine.custom.map((c): DishConflict => ({
      kind: "custom",
      item: c.label,
      scope: scope(c.severity),
    })),
  ];
}

type Category = { name: string; target: number };
type Dish = ContainsValue & {
  id: number;
  category: string;
  dishName: string;
  by: string;
  mine?: boolean;
};

const CATEGORIES: Category[] = [
  { name: "Mains", target: 2 },
  { name: "Sides", target: 2 },
  { name: "Desserts", target: 1 },
  { name: "Drinks", target: 1 },
];

const SEED_DISHES: Dish[] = [
  {
    id: 1,
    category: "Mains",
    dishName: "Roast turkey",
    by: "Alice",
    contains: ["poultry"],
    containsCustom: [],
  },
  {
    id: 2,
    category: "Desserts",
    dishName: "Peanut butter cookies",
    by: "Carol",
    contains: ["peanuts", "gluten", "dairy", "eggs"],
    containsCustom: [],
    mine: true,
  },
  {
    id: 3,
    category: "Drinks",
    dishName: "Cider",
    by: "Bob",
    contains: [],
    containsCustom: [],
  },
  {
    id: 4,
    category: "Drinks",
    dishName: "Lemonade",
    by: "Alice",
    contains: [],
    containsCustom: [],
  },
];

// The dishes as they are now, for the polls mock's claim lookup (the real
// server joins the claim). Updated after each render of the board.
const board: { dishes: Dish[] } = { dishes: SEED_DISHES };

function claimInfo(claimId: number): MockClaim | undefined {
  const dish = board.dishes.find((d) => d.id === claimId);
  return dish
    ? { dishName: dish.dishName, ownerName: dish.by, isMine: !!dish.mine }
    : undefined;
}

const minutesAgo = (m: number) =>
  new Date(Date.now() - m * 60_000).toISOString();

const notifications = createMockNotificationsApi([
  {
    id: 1,
    eventId: 1,
    eventName: "Friendsgiving",
    message:
      "A guest asked for a peanut-free event. Your Peanut butter cookies contain peanuts.",
    isRead: false,
    createdAt: minutesAgo(125),
  },
  {
    id: 2,
    eventId: 2,
    eventName: "Office lunch",
    message: "A new guest avoids dairy. Your Mac and cheese contains dairy.",
    isRead: true,
    createdAt: minutesAgo(3 * 24 * 60),
  },
]);

// What onMemberJoined would send Carol when a gluten-free guest joins.
function simulateConflict() {
  notifications.push({
    eventId: 1,
    eventName: "Friendsgiving",
    message:
      "A guest who just joined can't have gluten. Your Peanut butter cookies contain gluten.",
  });
}

const SEED_POLLS: PollDetail[] = [
  {
    id: 1,
    claimId: 3,
    dishName: "Cider",
    ownerName: "Bob",
    isMine: false,
    question: "Hot or cold cider?",
    closed: false,
    options: [
      { id: 1, label: "Hot mulled cider", votes: 2 },
      { id: 2, label: "Cold sparkling cider", votes: 1 },
    ],
    myVote: null,
  },
  {
    id: 2,
    claimId: 2,
    dishName: "Peanut butter cookies",
    ownerName: "Carol",
    isMine: true,
    question: "Which cookies should I bake instead?",
    closed: false,
    options: [
      { id: 3, label: "Oatmeal raisin", votes: 1 },
      { id: 4, label: "Chocolate chip", votes: 2 },
      { id: 5, label: "Snickerdoodle", votes: 0 },
    ],
    myVote: 4,
  },
  {
    id: 3,
    claimId: 4,
    dishName: "Lemonade",
    ownerName: "Alice",
    isMine: false,
    question: "Which lemonade?",
    closed: true,
    options: [
      { id: 6, label: "Classic", votes: 1 },
      { id: 7, label: "Strawberry", votes: 2 },
    ],
    myVote: 7,
  },
];

const polls = createMockPollsApi(SEED_POLLS, { claim: claimInfo });

// Figma: "+ Claim a main (1 open)".
function claimLabel(cat: Category, claimed: number): string {
  const one = cat.name.toLowerCase().replace(/s$/, "");
  const open = cat.target - claimed;
  return `+ Claim a ${one}${open > 0 ? ` (${open} open)` : ""}`;
}

export function DietaryPreview() {
  const [mine, setMine] = useState<Restrictions>(
    USE_REAL_API ? EMPTY_RESTRICTIONS : CAROL,
  );
  const [dishes, setDishes] = useState<Dish[]>(SEED_DISHES);
  const [claiming, setClaiming] = useState<string | null>(null);
  const avoid = avoidFor(mine);

  useEffect(() => {
    board.dishes = dishes;
  }, [dishes]);

  const toBoard = () =>
    document
      .getElementById("pv-board")
      ?.scrollIntoView({ behavior: "smooth", block: "start" });

  return (
    <div className="pv">
      <header className="pv-top">
        <span className="pv-logo">Potluck</span>
        <span className="pv-tag">Dev preview · dietary &amp; social</span>
        <span className="pv-tag">
          {USE_REAL_API ? "Real API" : "Mock data"} · viewing as Carol
        </span>
        <span className="pv-tools">
          <button type="button" className="pv-sim" onClick={simulateConflict}>
            Simulate a conflict
          </button>
          <NotificationBell
            api={notifications}
            pollMs={2000}
            onOpen={toBoard}
          />
        </span>
      </header>

      <section className="pv-section" aria-labelledby="pv-onboard">
        <h2 className="pv-h" id="pv-onboard">
          After joining Friendsgiving
        </h2>
        <div className="pv-narrow">
          <RestrictionsPage
            api={api}
            saveLabel="Save and continue"
            onSaved={(saved) => {
              setMine(saved);
              toBoard();
            }}
            onSkip={toBoard}
          />
        </div>
      </section>

      <section className="pv-section" id="pv-board" aria-labelledby="pv-event">
        <div className="pv-event">
          <h2 className="pv-event-name" id="pv-event">
            Friendsgiving
          </h2>
          <p className="pv-muted">
            Sat, Nov 28 · 6:00 PM · Alice&apos;s apartment · 3 going
          </p>
        </div>
        <EventAvoidBanner avoid={avoid} />
        <div className="pv-columns">
          {CATEGORIES.map((cat) => {
            const list = dishes.filter((d) => d.category === cat.name);
            return (
              <section key={cat.name} className="pv-col" aria-label={cat.name}>
                <header className="pv-col-head">
                  <h3>{cat.name}</h3>
                  <span className="pv-muted">
                    {list.length} of {cat.target}
                  </span>
                </header>
                <div className="pv-bar" aria-hidden="true">
                  <span
                    style={{
                      width: `${Math.min(100, (list.length / cat.target) * 100)}%`,
                    }}
                  />
                </div>
                {list.map((dish) => {
                  const conflicts = draftConflicts(dish, avoid);
                  return (
                    <article
                      key={dish.id}
                      className={dishCardClass(conflicts, dish.mine)}
                    >
                      <div className="pv-dish-name">
                        {dish.dishName}{" "}
                        <span className="pv-muted pv-dish-by">
                          · {dish.mine ? "You" : dish.by}
                        </span>
                      </div>
                      <DishDietaryTags
                        contains={dish.contains}
                        containsCustom={dish.containsCustom}
                        conflicts={conflicts}
                      />
                    </article>
                  );
                })}
                <button
                  type="button"
                  className="pv-claim"
                  onClick={() => setClaiming(cat.name)}
                >
                  {claimLabel(cat, list.length)}
                </button>
              </section>
            );
          })}
        </div>

        <div className="pv-polls">
          <PollsPanel
            eventId={1}
            api={polls}
            refreshMs={5000}
            myClaims={dishes
              .filter((d) => d.mine)
              .map((d) => ({ id: d.id, dishName: d.dishName }))}
            onUseWinner={(poll, label) =>
              setDishes((list) =>
                list.map((d) =>
                  d.id === poll.claimId ? { ...d, dishName: label } : d,
                ),
              )
            }
          />
        </div>
      </section>

      {claiming && (
        <ClaimDrawer
          category={claiming}
          avoid={avoid}
          onClose={() => setClaiming(null)}
          onClaim={(dishName, contains) => {
            setDishes((list) => [
              ...list,
              {
                id: Math.max(0, ...list.map((d) => d.id)) + 1,
                category: claiming,
                dishName,
                by: "Carol",
                mine: true,
                ...contains,
              },
            ]);
            setClaiming(null);
          }}
        />
      )}
    </div>
  );
}

// Stand-in for the core frontend's drawer; the Contains picker and the
// warning inside it are the real components.
function ClaimDrawer({
  category,
  avoid,
  onClose,
  onClaim,
}: {
  category: string;
  avoid: DishConflict[];
  onClose: () => void;
  onClaim: (dishName: string, contains: ContainsValue) => void;
}) {
  const [dishName, setDishName] = useState("");
  const [contains, setContains] = useState<ContainsValue>(EMPTY_CONTAINS);
  const id = useId();
  const blocked = hasEventConflict(draftConflicts(contains, avoid));
  const name = dishName.trim();

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  function submit(e: FormEvent) {
    e.preventDefault();
    if (name && !blocked) onClaim(name, contains);
  }

  return (
    <div className="pv-scrim" onClick={onClose}>
      <form
        className="dt pv-drawer"
        role="dialog"
        aria-modal="true"
        aria-labelledby={`${id}-title`}
        onSubmit={submit}
        onClick={(e) => e.stopPropagation()}
      >
        <header className="pv-drawer-head">
          <div>
            <h2 className="dt-title pv-drawer-title" id={`${id}-title`}>
              Claim a dish
            </h2>
            <p className="dt-sub">{category}</p>
          </div>
          <button
            type="button"
            className="dt-x pv-close"
            aria-label="Close"
            onClick={onClose}
          >
            ×
          </button>
        </header>

        <div className="pv-drawer-body">
          <label className="dt-label" htmlFor={`${id}-name`}>
            Dish name
          </label>
          <input
            id={`${id}-name`}
            className="pv-input"
            value={dishName}
            onChange={(e) => setDishName(e.target.value)}
            placeholder="e.g. Garlic roasted potatoes"
            autoFocus
          />
          <div className="pv-gap" />
          <ContainsPicker value={contains} onChange={setContains} />
          <DishConflictWarning value={contains} avoid={avoid} />
          <code className="pv-code">{JSON.stringify(contains)}</code>
        </div>

        <footer className="pv-drawer-foot">
          <button type="button" className="dt-btn secondary" onClick={onClose}>
            Cancel
          </button>
          <button
            type="submit"
            className="dt-btn primary"
            disabled={!name || blocked}
          >
            Claim dish
          </button>
        </footer>
      </form>
    </div>
  );
}
