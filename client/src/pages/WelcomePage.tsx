import { Navigate, useNavigate, useParams } from "react-router";
import { RestrictionsPage } from "../dietary";
import { useMe, useReloadMe } from "../hooks/useMe";

// Right after joining: ask about allergies once, then go to the event.
// Skipped when the survey is already filled in (e.g. done at sign-up).
export function WelcomePage() {
  const { eventId } = useParams();
  const navigate = useNavigate();
  const me = useMe();
  const reloadMe = useReloadMe();
  const eventPath = `/events/${eventId}`;
  const toEvent = () => navigate(eventPath, { replace: true });

  if (me.restrictionsSetAt) return <Navigate to={eventPath} replace />;

  return (
    <div className="narrow">
      <RestrictionsPage
        saveLabel="Save and continue"
        emptySaveLabel="No restrictions, continue"
        onSaved={() => void reloadMe().then(toEvent)}
        onSkip={toEvent}
      />
    </div>
  );
}
