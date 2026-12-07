import { useEffect, useState, type FormEvent } from "react";
import type {
  CategoryDetail,
  ClaimDetail,
  DishConflict,
  DishReach,
} from "@potluck/shared";
import { createClaim, getDishReach, updateClaim } from "../api";
import { Button } from "../components/Button";
import { Drawer } from "../components/Drawer";
import { ErrorText } from "../components/ErrorText";
import { Field, TextAreaField } from "../components/Field";
import {
  ContainsPicker,
  DishConflictWarning,
  EMPTY_CONTAINS,
  draftConflicts,
  hasEventConflict,
  type ContainsValue,
} from "../dietary";
import { useMe } from "../hooks/useMe";
import { useSubmit } from "../hooks/useSubmit";
import { DishReachLine } from "./DishReachLine";
import { pollDishName } from "./pollDish";

type Props = {
  eventId: number;
  category: CategoryDetail;
  claim?: ClaimDetail; // leave out to claim a new dish
  avoid: DishConflict[]; // from the dietary summary; names foods, never people
  customTags: string[]; // guests' custom restriction labels, from the dietary summary
  onClose: () => void;
  // askGroup: the guest picked "Let the group decide", so the page should
  // open a poll for the new dish next.
  onSaved: (saved: ClaimDetail, askGroup: boolean) => void;
};

// "potatoes, Garlic ,, garlic" → ["potatoes", "Garlic"]: trimmed, blanks
// and repeats (ignoring case) dropped, capped to what the server accepts.
function parseIngredients(text: string): string[] {
  const seen = new Set<string>();
  const out: string[] = [];
  for (const raw of text.split(",")) {
    const item = raw.trim().slice(0, 100);
    if (item === "" || seen.has(item.toLowerCase())) continue;
    seen.add(item.toLowerCase());
    out.push(item);
  }
  return out.slice(0, 50);
}

export function ClaimDrawer({
  eventId,
  category,
  claim,
  avoid,
  customTags,
  onClose,
  onSaved,
}: Props) {
  const me = useMe();
  const { busy, error, run } = useSubmit();
  const [dishName, setDishName] = useState(claim?.dishName ?? "");
  const [notes, setNotes] = useState(claim?.notes ?? "");
  // Typed as one comma-separated line; saved as a list. For reading only:
  // never checked against restrictions (that's what Contains is for).
  const [ingredients, setIngredients] = useState(
    claim?.ingredients.join(", ") ?? "",
  );
  // Only when claiming: save the spot now and let a poll choose the dish.
  const [askGroup, setAskGroup] = useState(false);
  const [contains, setContains] = useState<ContainsValue>(
    claim
      ? { contains: claim.contains, containsCustom: claim.containsCustom }
      : EMPTY_CONTAINS,
  );

  // Live "N of M guests can eat this" while ticking Contains. Asked of the
  // server (it knows everyone's restrictions; the browser doesn't), after a
  // short pause so quick clicks send one request.
  const [reach, setReach] = useState<DishReach | null>(null);
  useEffect(() => {
    if (askGroup) return;
    let stale = false;
    const timer = setTimeout(() => {
      getDishReach(eventId, contains)
        .then((r) => !stale && setReach(r))
        .catch(() => !stale && setReach(null)); // just a hint; skip on error
    }, 250);
    return () => {
      stale = true;
      clearTimeout(timer);
    };
  }, [eventId, contains, askGroup]);

  // Foods the whole event avoids block saving, as in the Figma. To only warn,
  // drop `blocked` from the submit button.
  // An undecided dish has no ingredients yet, so nothing to check.
  const blocked =
    !askGroup && hasEventConflict(draftConflicts(contains, avoid));

  function handleSubmit(e: FormEvent) {
    e.preventDefault();
    const body = {
      dishName: askGroup ? pollDishName(me.name) : dishName.trim(),
      notes: notes.trim() || null,
      ...(askGroup ? EMPTY_CONTAINS : contains),
      ingredients: askGroup ? [] : parseIngredients(ingredients),
    };
    void run(async () => {
      const saved = claim
        ? await updateClaim(claim.id, body)
        : await createClaim(category.id, body);
      onSaved(saved, askGroup);
    });
  }

  return (
    <Drawer
      title={claim ? "Edit dish" : "Claim a dish"}
      subtitle={category.name}
      onClose={onClose}
    >
      <form className="drawer-body stack soft-ring" onSubmit={handleSubmit}>
        {!claim && (
          <label className="check-row">
            <input
              type="checkbox"
              checked={askGroup}
              onChange={(e) => setAskGroup(e.target.checked)}
            />
            <span>
              <b>Not sure yet? Let the group decide</b>
              <span className="muted">
                Save your spot now, then start a poll and bring the winner.
              </span>
            </span>
          </label>
        )}
        {!askGroup && (
          <>
            <Field
              label="Dish name"
              value={dishName}
              onChange={(e) => setDishName(e.target.value)}
              placeholder="e.g. Garlic roasted potatoes"
              maxLength={100}
              required
              pattern=".*\S.*"
            />
            <ContainsPicker
              value={contains}
              onChange={setContains}
              customTags={customTags}
            />
            <DishConflictWarning value={contains} avoid={avoid} />
            {reach && <DishReachLine reach={reach} />}
            <Field
              label="Ingredients (optional)"
              value={ingredients}
              onChange={(e) => setIngredients(e.target.value)}
              placeholder="e.g. potatoes, garlic, olive oil, rosemary"
              maxLength={2000}
            />
          </>
        )}
        <TextAreaField
          label="Notes (optional)"
          value={notes}
          onChange={(e) => setNotes(e.target.value)}
          placeholder="e.g. Serves 8, needs an oven"
          maxLength={500}
        />
        <ErrorText>{error}</ErrorText>
        <div className="row end">
          <Button variant="secondary" onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit" disabled={busy || blocked}>
            {busy
              ? "Saving…"
              : claim
                ? "Save"
                : askGroup
                  ? "Save spot & start poll"
                  : "Claim dish"}
          </Button>
        </div>
      </form>
    </Drawer>
  );
}
