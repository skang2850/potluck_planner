import { useState, type FormEvent } from "react";
import type { EventDetail } from "@potluck/shared";
import { updateEvent } from "../api";
import { Button } from "../components/Button";
import { Drawer } from "../components/Drawer";
import { ErrorText } from "../components/ErrorText";
import { useSubmit } from "../hooks/useSubmit";
import { toLocalInput } from "../utils/dates";
import { EventFields } from "./EventFields";
import type { EventDraft } from "./eventDraft";

type Props = {
  event: EventDetail;
  onClose: () => void;
  onSaved: () => void;
  onCancelEvent: () => void; // asks to confirm, then cancels for everyone
};

export function EditEventDrawer({
  event,
  onClose,
  onSaved,
  onCancelEvent,
}: Props) {
  const { busy, error, run } = useSubmit();
  const [draft, setDraft] = useState<EventDraft>({
    name: event.name,
    description: event.description ?? "",
    location: event.location ?? "",
    start: toLocalInput(event.startTime),
  });

  function handleSubmit(e: FormEvent) {
    e.preventDefault();
    void run(async () => {
      await updateEvent(event.id, {
        name: draft.name.trim(),
        description: draft.description.trim() || null, // null clears it
        location: draft.location.trim() || null,
        startTime: new Date(draft.start).toISOString(),
      });
      onSaved();
    });
  }

  return (
    <Drawer title="Edit event" onClose={onClose}>
      <form className="drawer-body stack soft-form" onSubmit={handleSubmit}>
        <EventFields value={draft} onChange={setDraft} />
        <ErrorText>{error}</ErrorText>
        <div className="row end">
          {/* Out of the way on the left, apart from Save. */}
          <Button
            variant="link"
            className="cancel-event"
            disabled={busy}
            onClick={onCancelEvent}
          >
            Cancel event
          </Button>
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
