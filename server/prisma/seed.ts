import "dotenv/config";
import { prisma } from "../src/db.js";

// Every row here exists to exercise a specific code path.
// Run with: npx prisma db seed   (wipes all data first)

async function main() {
  // Wipe. Deleting events cascades to members, categories, claims, polls,
  // votes and event notifications. Users go after, so the "last host's
  // account deleted" trigger path never fires here.
  await prisma.event.deleteMany();
  await prisma.user.deleteMany();

  // ---------------------------------------------------------------------------
  // Users
  // ---------------------------------------------------------------------------

  // No restrictions. Hosts both events.
  const alice = await prisma.user.create({
    data: {
      firebaseUid: "seed-alice",
      email: "alice@example.com",
      name: "Alice",
    },
  });

  // whole_event peanut allergy → triggers event-wide conflicts.
  const bob = await prisma.user.create({
    data: {
      firebaseUid: "seed-bob",
      email: "bob@example.com",
      name: "Bob",
      restrictions: { create: [{ tag: "peanuts", severity: "whole_event" }] },
    },
  });

  // Vegetarian, only_me → personal conflicts and diet gaps.
  // FoodTag splits meat into beef/pork/poultry/other_meat, so the preset has
  // to list all of them (plus gelatin) or turkey wouldn't conflict for her.
  const carol = await prisma.user.create({
    data: {
      firebaseUid: "seed-carol",
      email: "carol@example.com",
      name: "Carol",
      restrictions: {
        create: (
          [
            "beef",
            "pork",
            "poultry",
            "other_meat",
            "fish",
            "shellfish",
            "gelatin",
          ] as const
        ).map((tag) => ({
          tag,
          severity: "only_me" as const,
        })),
      },
    },
  });

  // Member of nothing. For testing the join flow with invite code TESTCODE.
  await prisma.user.create({
    data: { firebaseUid: "seed-dan", email: "dan@example.com", name: "Dan" },
  });

  // ---------------------------------------------------------------------------
  // Event 1: Friendsgiving
  // ---------------------------------------------------------------------------

  const friendsgiving = await prisma.event.create({
    data: {
      name: "Friendsgiving",
      description: "Seed event covering every conflict and slot state.",
      location: "Alice's apartment",
      startTime: new Date("2026-11-28T18:00:00-06:00"),
      inviteCode: "TESTCODE", // fixed so the join URL never changes
      members: {
        create: [
          { userId: alice.id, role: "host" },
          { userId: bob.id, role: "guest" },
          { userId: carol.id, role: "guest" },
        ],
      },
      categories: {
        create: [
          { name: "Mains", targetCount: 2 },
          { name: "Sides", targetCount: 2 },
          { name: "Desserts", targetCount: 1 },
          { name: "Drinks", targetCount: 1 },
        ],
      },
    },
    include: { categories: true },
  });
  const fgCat = (name: string) =>
    friendsgiving.categories.find((c) => c.name === name)!.id;

  // Mains: 1 of 2, and the only main has poultry, so Carol has nothing to eat
  // → diet gap plus a personal (only_me) conflict.
  await prisma.claim.create({
    data: {
      eventId: friendsgiving.id,
      categoryId: fgCat("Mains"),
      userId: alice.id,
      dishName: "Roast turkey",
      contains: ["poultry"],
    },
  });

  // Sides: no claims on purpose → empty slot.

  // Desserts: peanuts vs. Bob's whole_event allergy → event-wide conflict.
  const cookies = await prisma.claim.create({
    data: {
      eventId: friendsgiving.id,
      categoryId: fgCat("Desserts"),
      userId: carol.id,
      dishName: "Peanut butter cookies",
      contains: ["peanuts", "gluten", "dairy", "eggs"],
    },
  });

  // Drinks: 2 claims for a target of 1 → over-target display.
  const cider = await prisma.claim.create({
    data: {
      eventId: friendsgiving.id,
      categoryId: fgCat("Drinks"),
      userId: bob.id,
      dishName: "Cider",
    },
  });
  const lemonade = await prisma.claim.create({
    data: {
      eventId: friendsgiving.id,
      categoryId: fgCat("Drinks"),
      userId: alice.id,
      dishName: "Lemonade",
    },
  });

  // ---------------------------------------------------------------------------
  // Event 2: Office lunch. Bob is NOT a member.
  // Alice's peanut dish must not conflict with Bob's whole_event allergy here,
  // because his restriction only applies to events he belongs to.
  // ---------------------------------------------------------------------------

  const officeLunch = await prisma.event.create({
    data: {
      name: "Office lunch",
      location: "3rd floor kitchen",
      startTime: new Date("2026-12-03T12:00:00-06:00"),
      inviteCode: "OFFICE01",
      members: {
        create: [
          { userId: alice.id, role: "host" },
          { userId: carol.id, role: "guest" },
        ],
      },
      categories: { create: [{ name: "Mains", targetCount: 3 }] },
    },
    include: { categories: true },
  });

  await prisma.claim.create({
    data: {
      eventId: officeLunch.id,
      categoryId: officeLunch.categories[0].id,
      userId: alice.id,
      dishName: "Peanut noodle salad",
      contains: ["peanuts", "gluten", "soy", "sesame"],
    },
  });

  // ---------------------------------------------------------------------------
  // Polls
  // ---------------------------------------------------------------------------

  // Open poll: 3 options, 2 votes (one option has none).
  const ciderPoll = await prisma.poll.create({
    data: {
      claimId: cider.id,
      question: "Which cider?",
      options: {
        create: [{ label: "Dry" }, { label: "Sweet" }, { label: "Spiced" }],
      },
    },
    include: { options: true },
  });
  const ciderOpt = (label: string) =>
    ciderPoll.options.find((o) => o.label === label)!.id;
  await prisma.vote.createMany({
    data: [
      { pollId: ciderPoll.id, userId: alice.id, optionId: ciderOpt("Spiced") },
      { pollId: ciderPoll.id, userId: carol.id, optionId: ciderOpt("Dry") },
    ],
  });

  // Closed poll: voting should be rejected and results shown as final.
  const lemonadePoll = await prisma.poll.create({
    data: {
      claimId: lemonade.id,
      question: "Classic or pink lemonade?",
      closed: true,
      options: { create: [{ label: "Classic" }, { label: "Pink" }] },
    },
    include: { options: true },
  });
  await prisma.vote.create({
    data: {
      pollId: lemonadePoll.id,
      userId: bob.id,
      optionId: lemonadePoll.options.find((o) => o.label === "Pink")!.id,
    },
  });

  // ---------------------------------------------------------------------------
  // Notifications
  // ---------------------------------------------------------------------------

  await prisma.notification.createMany({
    data: [
      {
        userId: carol.id,
        eventId: friendsgiving.id,
        message: `Your ${cookies.dishName} conflict with a guest's peanut allergy.`,
        isRead: false,
      },
      {
        userId: alice.id,
        eventId: friendsgiving.id,
        message: "Bob claimed Cider in Drinks.",
        isRead: true,
      },
    ],
  });

  console.log("Seeded: 4 users, 2 events (invite codes TESTCODE, OFFICE01).");
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
