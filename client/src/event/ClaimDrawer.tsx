import { useState, type FormEvent } from "react";
import type {
  CategoryDetail,
  ClaimDetail,
  DishConflict,
} from "@potluck/shared";
import { createClaim, updateClaim } from "../api";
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
import { useSubmit } from "../hooks/useSubmit";

type Props = {
  category: CategoryDetail;
  claim?: ClaimDetail; // leave out to claim a new dish
  avoid: DishConflict[]; // from the dietary summary; names foods, never people
  onClose: () => void;
  // askGroup: the guest picked "Let the group decide", so the page should
  // open a poll for the new dish next.
  onSaved: (saved: ClaimDetail, askGroup: boolean) => void;
};

// The name a dish gets until its poll picks the real one.
export const UNDECIDED = "Undecided";

export function ClaimDrawer({
  category,
  claim,
  avoid,
  onClose,
  onSaved,
}: Props) {
  const { busy, error, run } = useSubmit();
  const [dishName, setDishName] = useState(claim?.dishName ?? "");
  const [notes, setNotes] = useState(claim?.notes ?? "");
  // Only when claiming: save the spot now and let a poll choose the dish.
  const [askGroup, setAskGroup] = useState(false);
  const [contains, setContains] = useState<ContainsValue>(
    claim
      ? { contains: claim.contains, containsCustom: claim.containsCustom }
      : EMPTY_CONTAINS,
  );

  // Foods the whole event avoids block saving, as in the Figma. To only warn,
  // drop `blocked` from the submit button.
  // An undecided dish has no ingredients yet, so nothing to check.
  const blocked =
    !askGroup && hasEventConflict(draftConflicts(contains, avoid));

  function handleSubmit(e: FormEvent) {
    e.preventDefault();
    const body = {
      dishName: askGroup ? UNDECIDED : dishName.trim(),
      notes: notes.trim() || null,
      ...(askGroup ? EMPTY_CONTAINS : contains),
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
            <ContainsPicker value={contains} onChange={setContains} />
            <DishConflictWarning value={contains} avoid={avoid} />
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
