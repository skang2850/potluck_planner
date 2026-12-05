import { useState, type FormEvent } from "react";
import type { CategoryDetail } from "@potluck/shared";
import { createCategory, deleteCategory, updateCategory } from "../api";
import { Button } from "../components/Button";
import { Drawer } from "../components/Drawer";
import { ErrorText } from "../components/ErrorText";
import { Field } from "../components/Field";
import { Stepper } from "../components/Stepper";
import { useSubmit } from "../hooks/useSubmit";

type Props = {
  eventId: number;
  category?: CategoryDetail; // leave out to add a new one
  onClose: () => void;
  onSaved: () => void;
};

// Host only: add, edit or delete a category.
export function CategoryDrawer({ eventId, category, onClose, onSaved }: Props) {
  const { busy, error, run } = useSubmit();
  const [name, setName] = useState(category?.name ?? "");
  const [target, setTarget] = useState(String(category?.targetCount ?? 1));

  function handleSubmit(e: FormEvent) {
    e.preventDefault();
    const body = { name: name.trim(), targetCount: Number(target) };
    void run(async () => {
      if (category) await updateCategory(category.id, body);
      else await createCategory(eventId, body);
      onSaved();
    });
  }

  function handleDelete(cat: CategoryDetail) {
    const message =
      cat.filledCount > 0
        ? `Delete ${cat.name}? The dishes in it (${cat.filledCount}) will be deleted too.`
        : `Delete ${cat.name}?`;
    if (!window.confirm(message)) return;
    void run(async () => {
      await deleteCategory(cat.id);
      onSaved();
    });
  }

  return (
    <Drawer
      title={category ? "Edit category" : "Add category"}
      onClose={onClose}
    >
      <form className="drawer-body stack soft-ring" onSubmit={handleSubmit}>
        <Field
          label="Name"
          value={name}
          onChange={(e) => setName(e.target.value)}
          placeholder="e.g. Desserts"
          required
          pattern=".*\S.*"
        />
        <div className="field">
          <span aria-hidden="true">Dishes needed</span>
          <Stepper
            value={target}
            onChange={setTarget}
            label="Dishes needed"
            name={name.trim() ? `dishes for ${name.trim()}` : "dishes"}
          />
        </div>
        <ErrorText>{error}</ErrorText>
        <div className="row end">
          {category && (
            <Button
              variant="danger"
              className="push-left"
              disabled={busy}
              onClick={() => handleDelete(category)}
            >
              Delete
            </Button>
          )}
          <Button variant="secondary" onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit" disabled={busy}>
            {busy ? "Saving…" : "Save"}
          </Button>
        </div>
      </form>
    </Drawer>
  );
}
