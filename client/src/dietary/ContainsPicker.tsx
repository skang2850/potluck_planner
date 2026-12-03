// "Contains" row of the Claim a dish drawer (Figma, Flow 2): which foods a
// dish has. Controlled: the claim form owns the value and sends it as the
// claim's `contains` and `containsCustom`.
//
//   <ContainsPicker value={contains} onChange={setContains} />
//   <DishConflictWarning value={contains} avoid={avoid} />
//
// The Figma's "Dietary labels" row (Vegetarian / Vegan / Gluten-free on a
// dish) isn't here: claims have no column for labels yet.
import { useId, useState, type KeyboardEvent } from "react";
import {
  CONTAINS_ORDER,
  FOOD_TAG_HINTS,
  FOOD_TAG_LABELS,
  itemLabel,
} from "./foodTags";
import {
  addContainsCustom,
  removeContainsCustom,
  toggleContainsTag,
  type ContainsValue,
} from "./conflicts";
import { Chip, RemovableChip } from "./Chip";
import "./dietary.css";

type Props = {
  value: ContainsValue;
  onChange: (value: ContainsValue) => void;
  disabled?: boolean;
};

export function ContainsPicker({ value, onChange, disabled = false }: Props) {
  const [text, setText] = useState("");
  const [note, setNote] = useState<{ error: boolean; text: string } | null>(
    null,
  );
  const id = useId();

  // No <form> here: the picker sits inside the claim form, and forms can't nest.
  function add() {
    const result = addContainsCustom(value, text);
    if (!result.ok) {
      setNote({ error: true, text: result.error });
      return;
    }
    onChange(result.value);
    setText("");
    setNote(
      result.addedAs === "tag"
        ? {
            error: false,
            text: `${itemLabel("tag", result.item)} has its own chip, so it was ticked there.`,
          }
        : null,
    );
  }

  function onKeyDown(e: KeyboardEvent<HTMLInputElement>) {
    // Enter adds the ingredient instead of submitting the claim form.
    if (e.key === "Enter") {
      e.preventDefault();
      add();
    }
  }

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
        {value.containsCustom.map((label) => (
          <RemovableChip
            key={label}
            label={itemLabel("custom", label)}
            onRemove={() => onChange(removeContainsCustom(value, label))}
          />
        ))}
      </div>
      <div className="dt-add">
        <input
          aria-label="Add another ingredient"
          value={text}
          onChange={(e) => {
            setText(e.target.value);
            setNote(null);
          }}
          onKeyDown={onKeyDown}
          placeholder="Add another ingredient, e.g. mushrooms"
          maxLength={60}
          aria-describedby={note ? `${id}-note` : undefined}
        />
        <button type="button" className="dt-btn secondary sm" onClick={add}>
          Add
        </button>
      </div>
      {note && (
        <p id={`${id}-note`} className={note.error ? "dt-err" : "dt-help"}>
          {note.text}
        </p>
      )}
    </fieldset>
  );
}
