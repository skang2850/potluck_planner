import { useState, type FormEvent } from "react";
import { Link, useNavigate } from "react-router";
import type { EventSummary } from "@potluck/shared";
import { getMyEvents } from "../api";
import { Button } from "../components/Button";
import { ErrorText } from "../components/ErrorText";
import { MetaIcon } from "../components/MetaIcon";
import { TypingText } from "../components/TypingText";
import { useLoad } from "../hooks/useLoad";
import { useMe } from "../hooks/useMe";
import { formatWhen } from "../utils/dates";
import { parseInviteCode } from "../utils/invites";

// Dashboard: create an event, join one with a code, and my events.
export function HomePage() {
  const me = useMe();
  const { data: events, error } = useLoad(getMyEvents);

  return (
    <div className="centered">
      <header className="hero">
        <h1>
          <TypingText text={`Hi, ${me.name}`} />
        </h1>

        <div className="home-actions">
          <JoinWithCode />
          <Link to="/events/new" className="btn primary">
            Create event
          </Link>
        </div>
      </header>

      <ErrorText>{error}</ErrorText>
      {!events && !error && <p className="muted">Loading your events…</p>}
      {events && (
        <div className="home-boxes">
          <EventList
            title="Hosting"
            kind="host"
            empty="You're not hosting any events."
            events={events.filter((ev) => ev.myRole === "host")}
          />
          <EventList
            title="Joined"
            kind="guest"
            empty="You haven't joined any events. Ask a host for their invite code."
            events={events.filter((ev) => ev.myRole !== "host")}
          />
        </div>
      )}
    </div>
  );
}

function JoinWithCode() {
  const navigate = useNavigate();
  const [text, setText] = useState("");
  const code = parseInviteCode(text);

  function handleSubmit(e: FormEvent) {
    e.preventDefault();
    // The invite page shows the event and has the actual Join button.
    if (code) navigate(`/invite/${encodeURIComponent(code)}`);
  }

  return (
    <form className="join-form" onSubmit={handleSubmit}>
      <input
        aria-label="Invite code or link"
        placeholder="Invite code or link"
        value={text}
        onChange={(e) => setText(e.target.value)}
      />
      <Button type="submit" variant="secondary" disabled={!code}>
        Join now
      </Button>
    </form>
  );
}

// One box: a heading with a count, then a row per event with a calendar
// badge for the date.
function EventList({
  title,
  kind,
  empty,
  events,
}: {
  title: string;
  kind: "host" | "guest"; // colors the date squares
  empty: string;
  events: EventSummary[];
}) {
  return (
    <section className={`home-box is-${kind}`}>
      <div className="home-box-head">
        <h2>{title}</h2>
        <span className="count">{events.length}</span>
      </div>
      {events.length === 0 ? (
        <p className="muted">{empty}</p>
      ) : (
        <ul className="event-rows">
          {events.map((ev) => {
            const d = new Date(ev.startTime);
            return (
              <li key={ev.id}>
                <Link to={`/events/${ev.id}`} className="event-row">
                  <span className="date-badge" aria-hidden="true">
                    <span>{d.toLocaleString("en-US", { month: "short" })}</span>
                    <b>{d.getDate()}</b>
                  </span>
                  <span className="event-row-text">
                    <span className="muted meta">
                      <MetaIcon name="calendar" />
                      <span>{formatWhen(ev.startTime)}</span>
                    </span>
                    <b>
                      {ev.name}
                      {ev.cancelledAt && <span className="tag">Cancelled</span>}
                    </b>
                    {ev.location && (
                      <span className="muted meta">
                        <MetaIcon name="pin" />
                        <span>{ev.location}</span>
                      </span>
                    )}
                  </span>
                </Link>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}
