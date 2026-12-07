import { useLocation, useNavigate } from "react-router";
import { RestrictionsPage } from "../dietary";
import { useReloadMe } from "../hooks/useMe";

// The allergy survey on its own: opened right after sign-up (see Layout), and
// from the event page's "you haven't filled this in" reminder. Saving or
// skipping goes back to wherever the user was headed.
export function SetupPage() {
  const navigate = useNavigate();
  const location = useLocation();
  const reloadMe = useReloadMe();
  const from = (location.state as { from?: string } | null)?.from ?? "/";
  const next = () => navigate(from, { replace: true });

  return (
    <div className="narrow">
      <RestrictionsPage
        saveLabel="Save and continue"
        emptySaveLabel="No restrictions, continue"
        onSaved={() => void reloadMe().then(next)}
        onSkip={next}
      />
    </div>
  );
}
