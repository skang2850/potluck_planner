import { useCallback, useEffect, useState } from "react";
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
import { PollsPanel, pollsApi } from "../social";
import { Drawer } from "../components/Drawer";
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
  | { kind: "polls" }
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
  // Only to count open polls for the badge on the polls button; the panel
  // loads its own copy. A failure here just hides the badge.
  const { data: polls, reload: reloadPolls } = useLoad(
    useCallback(() => pollsApi.list(eventId), [eventId]),
  );
  usePolling(() => {
    // pick up other people's changes
    void reload();
    void reloadPolls();
  }, 30_000);
  const action = useSubmit();
  const [drawer, setDrawer] = useState<OpenDrawer>(null);
  // A dish just claimed with "Let the group decide": its poll form is open.
  const [pollFor, setPollFor] = useState<number>();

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
  const openPolls = polls?.filter((p) => !p.closed).length ?? 0;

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

      <section className="stack board-box menu-box">
        <h2>Menu</h2>
        <PollButton
          openPolls={openPolls}
          onClick={() => setDrawer({ kind: "polls" })}
        />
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
                  reach={dietaryOf(claim.id)?.reach}
                  canEdit={!cancelled && (isHost || claim.userId === me.id)}
                  onEdit={() => setDrawer({ kind: "claim", category, claim })}
                  onRemove={() => removeDish(claim)}
                />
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

      {drawer?.kind === "polls" && (
        <Drawer
          title="Polls"
          subtitle="Help each other decide what to bring."
          onClose={() => {
            setDrawer(null);
            setPollFor(undefined);
            void reloadPolls(); // new votes or polls change the badge
          }}
        >
          <div className="drawer-body polls-drawer">
            <PollsPanel
              eventId={event.id}
              myClaims={
                cancelled ? [] : claims.filter((c) => c.userId === me.id)
              }
              startFor={cancelled ? undefined : pollFor}
              onStartDone={() => setPollFor(undefined)}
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
        </Drawer>
      )}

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
              // After the reload, so the new dish is in the poll form's list.
              if (!askGroup) return;
              setPollFor(saved.id);
              setDrawer({ kind: "polls" });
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

// Round button in the Menu box's corner that opens the polls. Its hint,
// "Not sure what to bring?", pops up above it 3 seconds after the page
// loads and stays 5 seconds; mouse users also see it on hover. The orange
// number counts open polls.
function PollButton({
  openPolls,
  onClick,
}: {
  openPolls: number;
  onClick: () => void;
}) {
  const [showTip, setShowTip] = useState(false);
  useEffect(() => {
    const show = window.setTimeout(() => setShowTip(true), 3000);
    const hide = window.setTimeout(() => setShowTip(false), 8000);
    return () => {
      window.clearTimeout(show);
      window.clearTimeout(hide);
    };
  }, []);

  return (
    <button
      type="button"
      className={`poll-btn${showTip ? " show-tip" : ""}`}
      aria-label={openPolls > 0 ? `Polls, ${openPolls} open` : "Polls"}
      data-tip="Not sure what to bring? Ask the group"
      onClick={onClick}
    >
      <MetaIcon name="poll" size={22} />
      {openPolls > 0 && (
        <span className="poll-count" aria-hidden="true">
          {openPolls}
        </span>
      )}
    </button>
  );
}
