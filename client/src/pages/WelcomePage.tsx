import { useNavigate, useParams } from "react-router";
import { RestrictionsPage } from "../dietary";

// Right after joining: ask about allergies once, then go to the event.
export function WelcomePage() {
  const { eventId } = useParams();
  const navigate = useNavigate();
  const toEvent = () => navigate(`/events/${eventId}`, { replace: true });

  return (
    <div className="narrow">
      <RestrictionsPage
        saveLabel="Save and continue"
        onSaved={toEvent}
        onSkip={toEvent}
      />
    </div>
  );
}
