import { describe, expect, it } from "vitest";
import {
  CreateCategoryBody,
  CreateClaimBody,
  CreateEventBody,
  UpdateCategoryBody,
  UpdateClaimBody,
  UpdateEventBody,
} from "@potluck/shared";

// Request body validation shared by the client and the routes.

describe("CreateEventBody", () => {
  const valid = {
    name: "Friendsgiving",
    startTime: "2026-12-05T18:00:00.000Z",
  };

  it("parses startTime into a Date", () => {
    const body = CreateEventBody.parse(valid);
    expect(body.startTime).toEqual(new Date("2026-12-05T18:00:00.000Z"));
  });

  it("trims the name and rejects a blank one", () => {
    expect(CreateEventBody.parse({ ...valid, name: "  Potluck " }).name).toBe(
      "Potluck",
    );
    expect(CreateEventBody.safeParse({ ...valid, name: "   " }).success).toBe(
      false,
    );
  });

  it("accepts what Date.toISOString() produces", () => {
    const startTime = new Date(2026, 11, 5, 18).toISOString();
    expect(CreateEventBody.safeParse({ ...valid, startTime }).success).toBe(
      true,
    );
  });

  it("rejects a date with no time, which would land on the wrong day", () => {
    expect(
      CreateEventBody.safeParse({ ...valid, startTime: "2026-12-05" }).success,
    ).toBe(false);
  });
});

describe("UpdateEventBody", () => {
  it("accepts any subset of fields", () => {
    expect(UpdateEventBody.parse({ location: "Bob's place" })).toEqual({
      location: "Bob's place",
    });
    expect(UpdateEventBody.parse({})).toEqual({});
  });

  it("accepts null to clear the description or location", () => {
    expect(
      UpdateEventBody.parse({ description: null, location: null }),
    ).toEqual({ description: null, location: null });
  });

  it("keeps the create rules for fields that are sent", () => {
    expect(UpdateEventBody.safeParse({ name: "  " }).success).toBe(false);
    expect(UpdateEventBody.safeParse({ startTime: "2026-12-05" }).success).toBe(
      false,
    );
    expect(UpdateEventBody.safeParse({ name: null }).success).toBe(false);
  });
});

describe("CreateCategoryBody", () => {
  it("trims the name", () => {
    expect(
      CreateCategoryBody.parse({ name: " Desserts ", targetCount: 3 }).name,
    ).toBe("Desserts");
  });

  it("rejects a blank name", () => {
    expect(
      CreateCategoryBody.safeParse({ name: "  ", targetCount: 3 }).success,
    ).toBe(false);
  });

  it("requires a whole-number target of at least 1", () => {
    for (const targetCount of [0, -1, 1.5]) {
      expect(
        CreateCategoryBody.safeParse({ name: "Desserts", targetCount }).success,
      ).toBe(false);
    }
  });
});

describe("UpdateCategoryBody", () => {
  it("accepts any subset of fields", () => {
    expect(UpdateCategoryBody.parse({ targetCount: 2 })).toEqual({
      targetCount: 2,
    });
    expect(UpdateCategoryBody.parse({ name: "Sweets" })).toEqual({
      name: "Sweets",
    });
  });

  it("keeps the create rules for fields that are sent", () => {
    expect(UpdateCategoryBody.safeParse({ name: "  " }).success).toBe(false);
    expect(UpdateCategoryBody.safeParse({ targetCount: 0 }).success).toBe(
      false,
    );
  });
});

describe("CreateClaimBody", () => {
  it("defaults the lists to empty", () => {
    expect(CreateClaimBody.parse({ dishName: "Pie" })).toEqual({
      dishName: "Pie",
      contains: [],
      containsCustom: [],
      ingredients: [],
    });
  });

  it("trims the dish name and rejects a blank one", () => {
    expect(CreateClaimBody.parse({ dishName: " Pie " }).dishName).toBe("Pie");
    expect(CreateClaimBody.safeParse({ dishName: "  " }).success).toBe(false);
  });

  it("normalizes custom labels the same way as restriction labels", () => {
    const body = CreateClaimBody.parse({
      dishName: "Risotto",
      containsCustom: ["  Mushrooms "],
    });
    expect(body.containsCustom).toEqual(["mushrooms"]);
  });

  it("rejects a custom label that is a built-in tag", () => {
    expect(
      CreateClaimBody.safeParse({ dishName: "Pie", containsCustom: ["dairy"] })
        .success,
    ).toBe(false);
  });

  it("rejects unknown and duplicate tags", () => {
    expect(
      CreateClaimBody.safeParse({ dishName: "Stew", contains: ["meat"] })
        .success,
    ).toBe(false);
    expect(
      CreateClaimBody.safeParse({
        dishName: "Pie",
        contains: ["dairy", "dairy"],
      }).success,
    ).toBe(false);
  });
});

describe("UpdateClaimBody", () => {
  // Regression: a plain CreateClaimBody.partial() fills in the [] defaults,
  // so editing only the notes would wipe the dish's tags.
  it("leaves out fields that weren't sent", () => {
    expect(UpdateClaimBody.parse({ notes: "warm" })).toEqual({ notes: "warm" });
    expect(UpdateClaimBody.parse({})).toEqual({});
  });

  it("accepts null notes, to clear them", () => {
    expect(UpdateClaimBody.parse({ notes: null })).toEqual({ notes: null });
  });

  it("keeps the create rules for fields that are sent", () => {
    expect(
      UpdateClaimBody.safeParse({ contains: ["soy", "soy"] }).success,
    ).toBe(false);
    expect(UpdateClaimBody.safeParse({ dishName: "  " }).success).toBe(false);
  });
});
