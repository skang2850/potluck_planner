import { useCallback, useState } from "react";
import { Link, useLocation, useNavigate, useParams } from "react-router";
import type { CategoryDetail, ClaimDetail } from "@potluck/shared";
import {
  cancelEvent,
  deleteClaim,
  getDietarySummary,
  getEvent,
  updateClaim,
} from "../api";
import { Button } from "../components/Button";
import { ErrorText } from "../components/ErrorText";
import { EventAvoidBanner } from "../dietary";
import { CategoryColumn } from "../event/CategoryColumn";
import { CategoryDrawer } from "../event/CategoryDrawer";
import { ClaimDrawer } from "../event/ClaimDrawer";
import { DishCard } from "../event/DishCard";
import { EditEventDrawer } from "../event/EditEventDrawer";
import { InviteBox } from "../event/InviteBox";
import { useLoad } from "../hooks/useLoad";
import { useMe } from "../hooks/useMe";
import { useSubmit } from "../hooks/useSubmit";
import { PollsPanel } from "../social";
import { usePolling } from "../social/usePolling";
import { formatWhen } from "../utils/dates";

// The key gives each event a fresh page, so going from one event to another
// (e.g. through the notification bell) never shows the old one's data.
export function EventPage() {
  const { eventId } = useParams();
  return <EventBoard key={eventId} eventId={Number(eventId)} />;
}

// Which side panel is open, if any.
type OpenDrawer =
  | { kind: "claim"; category: CategoryDetail; claim?: ClaimDetail }
  | { kind: "category"; category?: CategoryDetail }
  | { kind: "event" }
  | null;

function EventBoard({ eventId }: { eventId: number }) {
  const me = useMe();
  const navigate = useNavigate();
  const location = useLocation();
  const notice = (location.state as { notice?: string } | null)?.notice;

  const { data, error, reload } = useLoad(
    useCallback(
      () => Promise.all([getEvent(eventId), getDietarySummary(eventId)]),
      [eventId],
    ),
  );
  usePolling(() => void reload(), 30_000); // pick up other people's changes
  const action = useSubmit();
  const [drawer, setDrawer] = useState<OpenDrawer>(null);

  if (!data) {
    if (!error) return <p className="muted">Loading event…</p>;
    return (
      <div className="stack">
        <h1>Can't open this event</h1>
        <ErrorText>
          {error === "Not found"
            ? "It doesn't exist, or you haven't joined it yet."
            : error}
        </ErrorText>
        <Link to="/">Back to my events</Link>
      </div>
    );
  }

  const [event, dietary] = data;
  const cancelled = event.cancelledAt !== null; // cancelled events are read-only
  const isHost = event.myRole === "host";
  const canManage = isHost && !cancelled;

  const claims = event.categories.flatMap((c) => c.claims);

  const nameOf = (userId: number) =>
    event.members.find((m) => m.userId === userId)?.name ?? "Guest";
  const conflictsOf = (claimId: number) =>
    dietary.dishes.find((d) => d.claimId === claimId)?.conflicts ?? [];

  const closeDrawer = () => setDrawer(null);
  const handleSaved = () => {
    setDrawer(null);
    void reload();
  };

  function removeDish(claim: ClaimDetail) {
    if (!window.confirm(`Remove ${claim.dishName}?`)) return;
    void action.run(async () => {
      await deleteClaim(claim.id);
      await reload();
    });
  }

  function handleCancelEvent() {
    if (!window.confirm(`Cancel ${event.name}? This can't be undone.`)) return;
    void action.run(async () => {
      await cancelEvent(event.id);
      navigate("/");
    });
  }

  return (
    <div className="stack centered">
      <header className="page-head">
        <div>
          <h1>{event.name}</h1>
          <p>
            {formatWhen(event.startTime)}
            {event.location && ` · ${event.location}`}
          </p>
          {event.description && <p className="muted">{event.description}</p>}
          <p className="muted">
            {event.members.length} going:{" "}
            {event.members
              .map((m) => (m.role === "host" ? `${m.name} (host)` : m.name))
              .join(", ")}
          </p>
        </div>
        {!cancelled && <InviteBox code={event.inviteCode} />}
      </header>

      {canManage && (
        <div className="row">
          <Button
            variant="secondary"
            onClick={() => setDrawer({ kind: "event" })}
          >
            Edit event
          </Button>
          <Button
            variant="secondary"
            onClick={() => setDrawer({ kind: "category" })}
          >
            + Add category
          </Button>
          <Button
            variant="danger"
            disabled={action.busy}
            onClick={handleCancelEvent}
          >
            Cancel event
          </Button>
        </div>
      )}

      {cancelled && <ErrorText>This event was cancelled.</ErrorText>}
      <ErrorText>{notice ?? null}</ErrorText>
      <ErrorText>{action.error ?? error}</ErrorText>
      <EventAvoidBanner avoid={dietary.avoid} />

      <div className="board-split">
        <section className="stack board-box">
          <h2>Menu</h2>
          {event.categories.length === 0 && (
            <p className="muted">No categories yet.</p>
          )}
          <div className="columns">
            {event.categories.map((category) => (
              <CategoryColumn
                key={category.id}
                category={category}
                nothingForMe={dietary.dietGaps.some(
                  (gap) => gap.categoryId === category.id,
                )}
                onClaim={
                  cancelled
                    ? undefined
                    : () => setDrawer({ kind: "claim", category })
                }
                onEdit={
                  canManage
                    ? () => setDrawer({ kind: "category", category })
                    : undefined
                }
              >
                {category.claims.map((claim) => (
                  <DishCard
                    key={claim.id}
                    claim={claim}
                    ownerName={nameOf(claim.userId)}
                    isMine={claim.userId === me.id}
                    conflicts={conflictsOf(claim.id)}
                    canEdit={!cancelled && (isHost || claim.userId === me.id)}
                    onEdit={() => setDrawer({ kind: "claim", category, claim })}
                    onRemove={() => removeDish(claim)}
                  />
                ))}
              </CategoryColumn>
            ))}
          </div>
        </section>

        <div className="board-box">
          <PollsPanel
            eventId={event.id}
            myClaims={cancelled ? [] : claims.filter((c) => c.userId === me.id)}
            onUseWinner={
              cancelled
                ? undefined
                : (poll, label) =>
                    void action.run(async () => {
                      await updateClaim(poll.claimId, { dishName: label });
                      await reload();
                    })
            }
          />
        </div>
      </div>

      {drawer?.kind === "claim" && (
        <ClaimDrawer
          category={drawer.category}
          claim={drawer.claim}
          avoid={dietary.avoid}
          onClose={closeDrawer}
          onSaved={handleSaved}
        />
      )}
      {drawer?.kind === "category" && (
        <CategoryDrawer
          eventId={event.id}
          category={drawer.category}
          onClose={closeDrawer}
          onSaved={handleSaved}
        />
      )}
      {drawer?.kind === "event" && (
        <EditEventDrawer
          event={event}
          onClose={closeDrawer}
          onSaved={handleSaved}
        />
      )}
    </div>
  );
}
