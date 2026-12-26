// Display data for the built-in food tags (FoodTag in server/prisma/schema.prisma).
import { FoodTag } from "@potluck/shared";

export const ALL_FOOD_TAGS: readonly FoodTag[] = FoodTag.options;

// Record<FoodTag, …>: adding a tag to the schema without a label here is a
// compile error.
export const FOOD_TAG_LABELS: Record<FoodTag, string> = {
  beef: "Beef",
  pork: "Pork",
  poultry: "Poultry",
  other_meat: "Other meat",
  fish: "Fish",
  shellfish: "Shellfish",
  gelatin: "Gelatin",
  dairy: "Dairy",
  eggs: "Eggs",
  honey: "Honey",
  alcohol: "Alcohol",
  peanuts: "Peanuts",
  tree_nuts: "Tree nuts",
  gluten: "Gluten",
  soy: "Soy",
  sesame: "Sesame",
};

// Shown as a tooltip where the name alone is ambiguous.
export const FOOD_TAG_HINTS: Partial<Record<FoodTag, string>> = {
  other_meat: "Lamb, goat, game",
  gelatin: "Gummies, marshmallows, some desserts",
  tree_nuts: "Almonds, cashews, walnuts, pecans…",
  gluten: "Wheat, barley, rye",
};

// Chip rows, in the Figma's order. The Figma's allergy row has no Fish; it is
// added after Shellfish because fish is one of the nine major allergens.
// Together the two rows hold every tag once (checked in client/test).
export const ALLERGY_TAGS: FoodTag[] = [
  "peanuts",
  "tree_nuts",
  "shellfish",
  "fish",
  "gluten",
  "dairy",
  "eggs",
  "soy",
  "sesame",
];
export const OTHER_FOOD_TAGS: FoodTag[] = [
  "beef",
  "pork",
  "poultry",
  "other_meat",
  "gelatin",
  "honey",
  "alcohol",
];

// The claim form's "Contains" row: the Figma's six first, then the rest.
export const CONTAINS_ORDER: FoodTag[] = [
  "dairy",
  "gluten",
  "eggs",
  "peanuts",
  "tree_nuts",
  "soy",
  "sesame",
  "fish",
  "shellfish",
  "beef",
  "pork",
  "poultry",
  "other_meat",
  "gelatin",
  "honey",
  "alcohol",
];

// "peanut-free", for "Make the whole event peanut-free". Missing where the
// word doesn't work ("other meat"); callers fall back to plain phrasing.
const FREE_NAMES: Partial<Record<FoodTag, string>> = {
  peanuts: "peanut-free",
  tree_nuts: "tree-nut-free",
  shellfish: "shellfish-free",
  fish: "fish-free",
  gluten: "gluten-free",
  dairy: "dairy-free",
  eggs: "egg-free",
  soy: "soy-free",
  sesame: "sesame-free",
  beef: "beef-free",
  pork: "pork-free",
  poultry: "poultry-free",
  gelatin: "gelatin-free",
  honey: "honey-free",
  alcohol: "alcohol-free",
};

export function freeName(kind: "tag" | "custom", item: string): string | null {
  return kind === "tag" ? (FREE_NAMES[item as FoodTag] ?? null) : null;
}

export function capitalize(text: string): string {
  return text.charAt(0).toUpperCase() + text.slice(1);
}

// Same normalization the server uses for custom labels.
export function normalizeLabel(text: string): string {
  return text.trim().toLowerCase();
}

// If free text names a built-in tag ("Tree nuts", "peanut", "eggs"), returns
// that tag. Matching a tag instead of saving free text matters: the server
// only matches tags against tags and custom text against custom text.
export function tagFromText(text: string): FoodTag | null {
  const t = normalizeLabel(text).replace(/\s+/g, " ");
  if (t === "") return null;
  for (const tag of ALL_FOOD_TAGS) {
    const names = [
      tag,
      tag.replace(/_/g, " "),
      FOOD_TAG_LABELS[tag].toLowerCase(),
    ];
    for (const name of names) {
      if (t === name || `${t}s` === name) return tag;
    }
  }
  return null;
}

// "peanuts" → "Peanuts", "mushrooms" → "Mushrooms".
export function itemLabel(kind: "tag" | "custom", item: string): string {
  if (kind === "tag") return FOOD_TAG_LABELS[item as FoodTag] ?? item;
  return capitalize(item);
}

// "a", "a and b", "a, b and c".
export function joinList(items: string[]): string {
  if (items.length <= 1) return items.join("");
  return `${items.slice(0, -1).join(", ")} and ${items[items.length - 1]}`;
}
