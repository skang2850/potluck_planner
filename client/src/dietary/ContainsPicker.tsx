// "Contains" row of the Claim a dish drawer (Figma, Flow 2): which foods a
// dish has. Controlled: the claim form owns the value and sends it as the
// claim's `contains` and `containsCustom`.
//
//   <ContainsPicker value={contains} onChange={setContains} customTags={summary.customTags} />
//   <DishConflictWarning value={contains} avoid={avoid} />
//
// Only allergens someone in the event actually avoids are offered: the
// built-in tags, plus each custom label a guest listed (from the dietary
// summary). There's no free text here, so the dish owner isn't guessing.
// A full ingredient list goes in the claim's separate, read-only
// `ingredients` field instead.
//
// The Figma's "Dietary labels" row (Vegetarian / Vegan / Gluten-free on a
// dish) isn't here: claims have no column for labels yet.
import {
  CONTAINS_ORDER,
  FOOD_TAG_HINTS,
  FOOD_TAG_LABELS,
  itemLabel,
  normalizeLabel,
} from "./foodTags";
import {
  toggleContainsCustom,
  toggleContainsTag,
  type ContainsValue,
} from "./conflicts";
import { Chip } from "./Chip";
import "./dietary.css";

type Props = {
  value: ContainsValue;
  onChange: (value: ContainsValue) => void;
  // Custom restriction labels in this event (DietarySummary.customTags).
  customTags?: string[];
  disabled?: boolean;
};

export function ContainsPicker({
  value,
  onChange,
  customTags = [],
  disabled = false,
}: Props) {
  const ticked = new Set(value.containsCustom.map(normalizeLabel));
  // Keep labels the dish already has even if nobody lists them any more,
  // so they stay visible and can be unticked.
  const custom = [...new Set([...customTags, ...ticked])].sort();

  return (
    <fieldset className="dt dt-fieldset dt-picker" disabled={disabled}>
      <legend className="dt-label">Contains</legend>
      <div className="dt-chipset">
        {CONTAINS_ORDER.map((tag) => (
          <Chip
            key={tag}
            pressed={value.contains.includes(tag)}
            title={FOOD_TAG_HINTS[tag]}
            onClick={() => onChange(toggleContainsTag(value, tag))}
          >
            {FOOD_TAG_LABELS[tag]}
          </Chip>
        ))}
        {custom.map((label) => (
          <Chip
            key={`custom:${label}`}
            pressed={ticked.has(label)}
            title="A guest at this event avoids this"
            onClick={() => onChange(toggleContainsCustom(value, label))}
          >
            {itemLabel("custom", label)}
          </Chip>
        ))}
      </div>
      {custom.length > 0 && (
        <p className="dt-help">
          The last {custom.length === 1 ? "one is" : `${custom.length} are`}{" "}
          from guests' restrictions at this event.
        </p>
      )}
    </fieldset>
  );
}
