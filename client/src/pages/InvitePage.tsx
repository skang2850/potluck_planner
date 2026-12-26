import { useCallback } from "react";
import { Link, useNavigate, useParams } from "react-router";
import { getInvite, joinEvent } from "../api";
import { useAuth } from "../auth/context";
import { Button } from "../components/Button";
import { CenteredPage } from "../components/CenteredPage";
import { ErrorText } from "../components/ErrorText";
import { useLoad } from "../hooks/useLoad";
import { useSubmit } from "../hooks/useSubmit";
import { formatWhen } from "../utils/dates";

// Where an invite link lands. Public: signed-out people see the event first,
// then log in or sign up and come back here to join.
export function InvitePage() {
  const { code = "" } = useParams();
  const { firebaseUser, loading } = useAuth();

  return (
    <CenteredPage>
      {/* Wait for Firebase, so the request says who we are if we're signed in. */}
      {loading ? (
        <p className="muted">Loading…</p>
      ) : (
        <Invite key={code} code={code} signedIn={firebaseUser !== null} />
      )}
    </CenteredPage>
  );
}

function Invite({ code, signedIn }: { code: string; signedIn: boolean }) {
  const navigate = useNavigate();
  const { data: invite, error } = useLoad(
    useCallback(() => getInvite(code), [code]),
  );
  const join = useSubmit();

  if (error) {
    return (
      <>
        <h1>Can't open this invite</h1>
        <ErrorText>
          {error === "Not found"
            ? `No event has the code "${code}". Check it with your host.`
            : error}
        </ErrorText>
        <Link to="/" className="back-link">
          Go to my events
        </Link>
      </>
    );
  }
  if (!invite) return <p className="muted">Loading…</p>;

  const from = `/invite/${encodeURIComponent(code)}`;

  return (
    <>
      <p className="muted">{invite.hostNames.join(" and ")} invited you to</p>
      <h1>{invite.name}</h1>
      <p>{formatWhen(invite.startTime)}</p>
      {invite.description && <p>{invite.description}</p>}
      <p className="muted">{invite.memberCount} going</p>

      {invite.myRole ? (
        <Link to={`/events/${invite.id}`} className="btn primary">
          You're in. Open event
        </Link>
      ) : invite.cancelledAt ? (
        <ErrorText>This event was cancelled.</ErrorText>
      ) : signedIn ? (
        <>
          <Button
            disabled={join.busy}
            onClick={() =>
              void join.run(async () => {
                const event = await joinEvent(code);
                navigate(`/events/${event.id}/welcome`, { replace: true });
              })
            }
          >
            {join.busy ? "Joining…" : "Join event"}
          </Button>
          <ErrorText>{join.error}</ErrorText>
        </>
      ) : (
        <div className="row">
          <Link to="/signup" state={{ from }} className="btn primary">
            Sign up to join
          </Link>
          <Link to="/login" state={{ from }} className="btn secondary">
            Log in
          </Link>
        </div>
      )}
    </>
  );
}
