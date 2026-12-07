import { Link, useLocation } from "react-router";
import { AlertIcon } from "./Chip";
import "./dietary.css";

// Shown on the event page until the user has saved the allergy survey once
// (saving "no restrictions" counts). Opens the survey, then comes back here.
export function SurveyReminder() {
  const { pathname } = useLocation();
  return (
    <div className="dt dt-alert amber" role="note">
      <AlertIcon tone="amber" />
      <p>
        <b className="dt-alert-title">Any allergies or diets?</b> You haven't
        told us yet, so dishes can't be checked for you.{" "}
        <Link to="/setup" state={{ from: pathname }}>
          Add them
        </Link>
      </p>
    </div>
  );
}
