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
  onSaved: () => void;
};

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
  const [contains, setContains] = useState<ContainsValue>(
    claim
      ? { contains: claim.contains, containsCustom: claim.containsCustom }
      : EMPTY_CONTAINS,
  );

  // Foods the whole event avoids block saving, as in the Figma. To only warn,
  // drop `blocked` from the submit button.
  const blocked = hasEventConflict(draftConflicts(contains, avoid));

  function handleSubmit(e: FormEvent) {
    e.preventDefault();
    const body = {
      dishName: dishName.trim(),
      notes: notes.trim() || null,
      ...contains,
    };
    void run(async () => {
      if (claim) await updateClaim(claim.id, body);
      else await createClaim(category.id, body);
      onSaved();
    });
  }

  return (
    <Drawer
      title={claim ? "Edit dish" : "Claim a dish"}
      subtitle={category.name}
      onClose={onClose}
    >
      <form className="drawer-body stack" onSubmit={handleSubmit}>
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
            {busy ? "Saving…" : claim ? "Save" : "Claim dish"}
          </Button>
        </div>
      </form>
    </Drawer>
  );
}
