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
import { ErrorText } from "../components/ErrorText";
import { MetaIcon } from "../components/MetaIcon";
import { EventAvoidBanner, SurveyReminder } from "../dietary";
import { CategoryColumn } from "../event/CategoryColumn";
import { CategoryDrawer } from "../event/CategoryDrawer";
import { ClaimDrawer } from "../event/ClaimDrawer";
import { DishCard } from "../event/DishCard";
import { EditEventDrawer } from "../event/EditEventDrawer";
import { InviteBox } from "../event/InviteBox";
import { useLoad } from "../hooks/useLoad";
import { useMe } from "../hooks/useMe";
import { useSubmit } from "../hooks/useSubmit";
import { DishPolls, PollsNotice, usePolls, type PollDetail } from "../social";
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
  // Shown under each dish in the menu; refreshes itself.
  const polls = usePolls(eventId);
  usePolling(() => void reload(), 30_000); // pick up other people's changes
  const action = useSubmit();
  const [drawer, setDrawer] = useState<OpenDrawer>(null);
  // The dish whose "Ask the group" form is open, e.g. one just claimed with
  // "Let the group decide". Its category opens to show it.
  const [askingFor, setAskingFor] = useState<number>();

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

  const openPollsIn = (category: CategoryDetail) =>
    (polls.polls ?? []).filter(
      (p) => !p.closed && category.claims.some((c) => c.id === p.claimId),
    ).length;
  const bringWinner = cancelled
    ? undefined
    : (poll: PollDetail, label: string) =>
        void action.run(async () => {
          await updateClaim(poll.claimId, { dishName: label });
          await Promise.all([reload(), polls.load()]);
        });

  const nameOf = (userId: number) =>
    event.members.find((m) => m.userId === userId)?.name ?? "Guest";
  const dietaryOf = (claimId: number) =>
    dietary.dishes.find((d) => d.claimId === claimId);
  const conflictsOf = (claimId: number) => dietaryOf(claimId)?.conflicts ?? [];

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
      <header className="page-head hero">
        <div>
          {/* The name with a pencil to edit the event (hosts); the invite
              code goes right under it. */}
          <div className="title-row">
            <h1>{event.name}</h1>
            {canManage && (
              <button
                type="button"
                className="icon-btn"
                aria-label="Edit event"
                title="Edit event"
                onClick={() => setDrawer({ kind: "event" })}
              >
                <MetaIcon name="pencil" size={20} />
              </button>
            )}
          </div>
          {!cancelled && <InviteBox code={event.inviteCode} />}
          <p className="event-meta">
            <span>
              <MetaIcon name="calendar" />
              {formatWhen(event.startTime)}
            </span>
            {event.location && (
              <span>
                <MetaIcon name="pin" />
                {event.location}
              </span>
            )}
          </p>
          <p className="event-meta muted">
            <span title={`${event.members.length} going`}>
              <MetaIcon name="people" />
              <span className="sr-only">{event.members.length} going: </span>
              {event.members
                .map((m) => (m.role === "host" ? `${m.name} (host)` : m.name))
                .join(", ")}
            </span>
          </p>
          {event.description && <p className="muted">{event.description}</p>}
        </div>
      </header>

      {cancelled && <ErrorText>This event was cancelled.</ErrorText>}
      <ErrorText>{notice ?? null}</ErrorText>
      <ErrorText>{action.error ?? error}</ErrorText>
      {!me.restrictionsSetAt && <SurveyReminder />}
      <EventAvoidBanner avoid={dietary.avoid} />
      <PollsNotice state={polls} />

      <section className="stack board-box menu-box">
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
              openPolls={openPollsIn(category)}
              forceOpen={category.claims.some((c) => c.id === askingFor)}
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
                  reach={dietaryOf(claim.id)?.reach}
                  canEdit={!cancelled && (isHost || claim.userId === me.id)}
                  onEdit={() => setDrawer({ kind: "claim", category, claim })}
                  onRemove={() => removeDish(claim)}
                >
                  <DishPolls
                    claim={claim}
                    state={polls}
                    canStart={!cancelled && claim.userId === me.id}
                    asking={askingFor === claim.id}
                    onAsk={(open) => setAskingFor(open ? claim.id : undefined)}
                    onUseWinner={bringWinner}
                  />
                </DishCard>
              ))}
            </CategoryColumn>
          ))}
        </div>
        {canManage && (
          <button
            type="button"
            className="add-row"
            onClick={() => setDrawer({ kind: "category" })}
          >
            + Add category
          </button>
        )}
      </section>

      {drawer?.kind === "claim" && (
        <ClaimDrawer
          eventId={event.id}
          category={drawer.category}
          claim={drawer.claim}
          avoid={dietary.avoid}
          customTags={dietary.customTags}
          onClose={closeDrawer}
          onSaved={(saved, askGroup) => {
            setDrawer(null);
            void reload().then(() => {
              // After the reload, so the new dish is on the menu to open.
              if (askGroup) setAskingFor(saved.id);
            });
          }}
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
          onCancelEvent={handleCancelEvent}
        />
      )}
    </div>
  );
}
