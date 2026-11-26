-- Rules:
--   1. An active event always has at least one host.
--   2. A cancelled event may be left without a host.
--   3. If the last host's account is deleted, the event is deleted too
--      (active or cancelled).
--   4. A cancelled event accepts no new members, no new or edited claims,
--      and no new or changed votes.


-- ---------------------------------------------------------------------------
-- Rules 1-3: hosts
-- ---------------------------------------------------------------------------

CREATE FUNCTION enforce_event_hosts() RETURNS trigger AS $$
DECLARE
  eid integer;
  ev  events%ROWTYPE;
BEGIN
  -- IF, not CASE or AND: PL/pgSQL plans a whole expression at once, so
  -- OLD.event_id / OLD.user_id must sit in branches that only run on
  -- event_members rows.
  IF TG_TABLE_NAME = 'events' THEN
    eid := NEW.id;
  ELSE
    eid := OLD.event_id;
  END IF;

  -- Lock the event so concurrent host changes on it run one at a time.
  SELECT * INTO ev FROM events WHERE id = eid FOR UPDATE;
  IF NOT FOUND THEN
    RETURN NULL;  -- event already deleted; nothing to protect
  END IF;

  IF EXISTS (SELECT 1 FROM event_members WHERE event_id = eid AND role = 'host') THEN
    RETURN NULL;
  END IF;

  -- No hosts left. If that's because the last host's account was deleted,
  -- the event goes with it. (Checking OLD.role matters: a guest deleting
  -- their account must not delete a cancelled event that was already hostless.)
  IF TG_TABLE_NAME = 'event_members' AND TG_OP = 'DELETE' THEN
    IF OLD.role = 'host' AND NOT EXISTS (SELECT 1 FROM users WHERE id = OLD.user_id) THEN
      DELETE FROM events WHERE id = eid;
      RETURN NULL;
    END IF;
  END IF;

  -- A cancelled event may stay hostless.
  IF ev.cancelled_at IS NOT NULL THEN
    RETURN NULL;
  END IF;

  RAISE EXCEPTION 'event % would have no host', eid;
END
$$ LANGUAGE plpgsql;

-- Checked at commit, so an event and its host can be inserted in one
-- transaction, and hosting can be handed off in either order.
-- UPDATE OF cancelled_at: un-cancelling a hostless event must fail.
CREATE CONSTRAINT TRIGGER events_need_host
  AFTER INSERT OR UPDATE OF cancelled_at ON events
  DEFERRABLE INITIALLY DEFERRED
  FOR EACH ROW EXECUTE FUNCTION enforce_event_hosts();

CREATE CONSTRAINT TRIGGER members_keep_host
  AFTER UPDATE OR DELETE ON event_members
  DEFERRABLE INITIALLY DEFERRED
  FOR EACH ROW EXECUTE FUNCTION enforce_event_hosts();


-- ---------------------------------------------------------------------------
-- Rule 4: cancelled events are frozen
-- ---------------------------------------------------------------------------

CREATE FUNCTION reject_if_event_cancelled() RETURNS trigger AS $$
DECLARE
  eid       integer;
  cancelled timestamptz;
BEGIN
  IF TG_TABLE_NAME = 'votes' THEN
    SELECT c.event_id INTO eid
    FROM polls p JOIN claims c ON c.id = p.claim_id
    WHERE p.id = NEW.poll_id;
  ELSE
    eid := NEW.event_id;  -- claims, event_members
  END IF;

  -- FOR SHARE blocks a concurrent cancellation until this write commits,
  -- and makes this write wait for (and then see) one already in progress.
  SELECT cancelled_at INTO cancelled FROM events WHERE id = eid FOR SHARE;
  IF cancelled IS NOT NULL THEN
    RAISE EXCEPTION 'event % is cancelled', eid;
  END IF;

  RETURN NEW;
END
$$ LANGUAGE plpgsql;

CREATE TRIGGER no_joins_when_cancelled
  BEFORE INSERT ON event_members
  FOR EACH ROW EXECUTE FUNCTION reject_if_event_cancelled();

CREATE TRIGGER no_claims_when_cancelled
  BEFORE INSERT OR UPDATE ON claims
  FOR EACH ROW EXECUTE FUNCTION reject_if_event_cancelled();

CREATE TRIGGER no_votes_when_cancelled
  BEFORE INSERT OR UPDATE ON votes
  FOR EACH ROW EXECUTE FUNCTION reject_if_event_cancelled();