import { RestrictionsPage } from "../dietary";
import { useMe, useReloadMe } from "../hooks/useMe";

export function ProfilePage() {
  const me = useMe();
  const reloadMe = useReloadMe();

  return (
    <div className="narrow stack profile">
      <div className="card">
        <h1>{me.name}</h1>
        <p className="muted">{me.email}</p>
      </div>
      <RestrictionsPage
        title="Allergies and diets"
        onSaved={() => void reloadMe()}
      />
    </div>
  );
}
