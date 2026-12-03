// "Any allergies or diets?" (Figma, Flow 2): the signed-in user's avoid-list,
// used in every event they join. Loads with GET /api/me/restrictions and saves
// the whole list with PUT.
//
// After joining (onboarding):
//   <RestrictionsPage saveLabel="Save and continue" onSaved={goToBoard} onSkip={goToBoard} />
// On the Profile page:
//   <RestrictionsPage title="Allergies and diets" />
//
// The Figma's Mild / Severe control isn't here: the database stores only
// whether the whole event must avoid a food (only_me / whole_event).
import { useEffect, useId, useState, type FormEvent } from "react";
import {
  PutRestrictionsBody,
  type FoodTag,
  type RestrictionSeverity,
} from "@potluck/shared";
import { errorMessage, restrictionsApi, type RestrictionsApi } from "./api";
import {
  ALLERGY_TAGS,
  FOOD_TAG_HINTS,
  FOOD_TAG_LABELS,
  OTHER_FOOD_TAGS,
  freeName,
  itemLabel,
  joinList,
} from "./foodTags";
import {
  DIET_PRESETS,
  EMPTY_RESTRICTIONS,
  addCustom,
  coveringPresets,
  hasTag,
  isPresetSelected,
  removeCustom,
  sameRestrictions,
  selectedPresets,
  setCustomSeverity,
  setTagSeverity,
  togglePreset,
  toggleTag,
  type DietPreset,
  type Restrictions,
} from "./restrictions";
import { Chip, RemovableChip } from "./Chip";
import "./dietary.css";

type Props = {
  // Defaults to the real endpoints. Pass a stable object (not one created
  // during render), or the page reloads on every render.
  api?: RestrictionsApi;
  title?: string;
  saveLabel?: string;
  // Called after a successful save, or on Save with nothing changed.
  onSaved?: (saved: Restrictions) => void;
  // Shows "Skip for now" when given.
  onSkip?: () => void;
};

type LoadState =
  | { status: "loading" }
  | { status: "error"; message: string }
  | { status: "ready"; saved: Restrictions };

type Notice = { kind: "ok" | "error"; text: string };

// One food the user avoids, with its whole-event switch.
type Entry =
  | { kind: "tag"; item: FoodTag; severity: RestrictionSeverity }
  | { kind: "custom"; item: string; severity: RestrictionSeverity };

const SUBTITLE =
  "Other guests see this when they pick a dish, so the menu stays safe for you. Your name is never shown.";

export function RestrictionsPage({
  api = restrictionsApi,
  title = "Any allergies or diets?",
  saveLabel = "Save",
  onSaved,
  onSkip,
}: Props) {
  const [load, setLoad] = useState<LoadState>({ status: "loading" });
  const [attempt, setAttempt] = useState(0);
  const [draft, setDraft] = useState<Restrictions>(EMPTY_RESTRICTIONS);
  const [saving, setSaving] = useState(false);
  const [notice, setNotice] = useState<Notice | null>(null);
  const [presetHint, setPresetHint] = useState<string | null>(null);
  const [customText, setCustomText] = useState("");
  const [customNote, setCustomNote] = useState<Notice | null>(null);
  const id = useId();

  useEffect(() => {
    let cancelled = false;
    api.load().then(
      (saved) => {
        if (cancelled) return;
        setLoad({ status: "ready", saved });
        setDraft(saved);
      },
      (err: unknown) => {
        if (!cancelled)
          setLoad({ status: "error", message: errorMessage(err) });
      },
    );
    return () => {
      cancelled = true;
    };
  }, [api, attempt]);

  const dirty = load.status === "ready" && !sameRestrictions(load.saved, draft);

  // Warn before leaving the page with unsaved changes.
  useEffect(() => {
    if (!dirty) return;
    const onBeforeUnload = (e: BeforeUnloadEvent) => e.preventDefault();
    window.addEventListener("beforeunload", onBeforeUnload);
    return () => window.removeEventListener("beforeunload", onBeforeUnload);
  }, [dirty]);

  if (load.status !== "ready") {
    return (
      <section
        className="dt dt-card dt-restrictions"
        aria-busy={load.status === "loading"}
      >
        <h2 className="dt-title">{title}</h2>
        {load.status === "loading" ? (
          <p className="dt-sub">Loading…</p>
        ) : (
          <>
            <div className="dt-alert red" role="alert">
              <div>
                <b className="dt-alert-title">Couldn't load your list.</b>
                <p>{load.message}</p>
              </div>
            </div>
            <button
              type="button"
              className="dt-btn secondary"
              onClick={() => {
                setLoad({ status: "loading" });
                setAttempt((n) => n + 1);
              }}
            >
              Try again
            </button>
          </>
        )}
      </section>
    );
  }

  const saved = load.saved;

  function edit(next: Restrictions) {
    setDraft(next);
    setNotice(null);
    setPresetHint(null);
  }

  function onPresetClick(preset: DietPreset) {
    const next = togglePreset(draft, preset);
    if (next === draft) {
      const by = coveringPresets(draft, preset).map((p) => p.label);
      setPresetHint(
        `${joinList(by)} already avoids everything ${preset.label} does.`,
      );
      return;
    }
    edit(next);
  }

  function setSeverity(entry: Entry, severity: RestrictionSeverity) {
    edit(
      entry.kind === "tag"
        ? setTagSeverity(draft, entry.item, severity)
        : setCustomSeverity(draft, entry.item, severity),
    );
  }

  function onAddCustom(e: FormEvent) {
    e.preventDefault();
    const result = addCustom(draft, customText);
    if (!result.ok) {
      setCustomNote({ kind: "error", text: result.error });
      return;
    }
    edit(result.value);
    setCustomText("");
    setCustomNote(
      result.addedAs === "tag"
        ? {
            kind: "ok",
            text: `${itemLabel("tag", result.item)} has its own chip, so it was turned on there.`,
          }
        : null,
    );
  }

  async function onSave() {
    if (!dirty) {
      onSaved?.(saved);
      return;
    }
    const parsed = PutRestrictionsBody.safeParse(draft);
    if (!parsed.success) {
      setNotice({
        kind: "error",
        text:
          parsed.error.issues[0]?.message ??
          "Something on the list isn't valid.",
      });
      return;
    }
    setSaving(true);
    setNotice(null);
    try {
      const result = await api.save(parsed.data);
      setLoad({ status: "ready", saved: result });
      setDraft(result);
      setCustomNote(null);
      setNotice({
        kind: "ok",
        text: "Saved. This applies to every event you're in.",
      });
      onSaved?.(result);
    } catch (err) {
      setNotice({ kind: "error", text: `Not saved. ${errorMessage(err)}` });
    } finally {
      setSaving(false);
    }
  }

  function onDiscard() {
    setDraft(saved);
    setNotice(null);
    setPresetHint(null);
    setCustomNote(null);
  }

  const selected = selectedPresets(draft);
  const dietOf = (tag: FoodTag) =>
    selected.find((p) => p.tags.includes(tag))?.label;
  const entryFor = (tag: FoodTag): Entry | null => {
    const t = draft.tags.find((x) => x.tag === tag);
    return t ? { kind: "tag", item: tag, severity: t.severity } : null;
  };

  // A box with the whole-event switch for every selected allergy, and for
  // other foods and custom items the user picked themselves. Foods a diet
  // turned on don't get one unless already whole_event: a vegetarian list
  // would otherwise show seven boxes.
  const allergyEntries = ALLERGY_TAGS.map(entryFor).filter(
    (e): e is Entry => e !== null,
  );
  const otherEntries: Entry[] = [
    ...OTHER_FOOD_TAGS.map(entryFor).filter(
      (e): e is Entry =>
        e !== null &&
        (!dietOf(e.item as FoodTag) || e.severity === "whole_event"),
    ),
    ...[...draft.custom]
      .sort((a, b) => a.label.localeCompare(b.label))
      .map((c): Entry => ({
        kind: "custom",
        item: c.label,
        severity: c.severity,
      })),
  ];
  const notes = DIET_PRESETS.filter(
    (p) => p.note && isPresetSelected(draft, p),
  ).map((p) => p.note!);

  return (
    <section
      className="dt dt-card dt-restrictions"
      aria-labelledby={`${id}-title`}
    >
      <h2 id={`${id}-title`} className="dt-title">
        {title}
      </h2>
      <p className="dt-sub">{SUBTITLE}</p>

      <fieldset className="dt-fieldset" disabled={saving}>
        <legend className="dt-label">Allergies</legend>
        <div className="dt-chipset">
          {ALLERGY_TAGS.map((tag) => (
            <Chip
              key={tag}
              pressed={hasTag(draft, tag)}
              title={FOOD_TAG_HINTS[tag]}
              onClick={() => edit(toggleTag(draft, tag))}
            >
              {FOOD_TAG_LABELS[tag]}
            </Chip>
          ))}
        </div>
        {allergyEntries.map((entry) => (
          <WholeEventBox
            key={entry.item}
            entry={entry}
            diet={dietOf(entry.item as FoodTag)}
            disabled={saving}
            onChange={(severity) => setSeverity(entry, severity)}
          />
        ))}
      </fieldset>

      <fieldset className="dt-fieldset" disabled={saving}>
        <legend className="dt-label">Diets</legend>
        <div className="dt-chipset">
          {DIET_PRESETS.map((preset) => (
            <Chip
              key={preset.id}
              tone="green"
              pressed={isPresetSelected(draft, preset)}
              title={`Avoids ${preset.tags.map((t) => FOOD_TAG_LABELS[t].toLowerCase()).join(", ")}`}
              onClick={() => onPresetClick(preset)}
            >
              {preset.label}
            </Chip>
          ))}
        </div>
        {presetHint && (
          <p className="dt-help" role="status">
            {presetHint}
          </p>
        )}
        {notes.map((note) => (
          <p key={note} className="dt-help">
            {note}
          </p>
        ))}
      </fieldset>

      <fieldset className="dt-fieldset" disabled={saving}>
        <legend className="dt-label">Other foods</legend>
        <div className="dt-chipset">
          {OTHER_FOOD_TAGS.map((tag) => (
            <Chip
              key={tag}
              pressed={hasTag(draft, tag)}
              title={FOOD_TAG_HINTS[tag]}
              onClick={() => edit(toggleTag(draft, tag))}
            >
              {FOOD_TAG_LABELS[tag]}
            </Chip>
          ))}
          {[...draft.custom]
            .sort((a, b) => a.label.localeCompare(b.label))
            .map((c) => (
              <RemovableChip
                key={c.label}
                label={itemLabel("custom", c.label)}
                onRemove={() => edit(removeCustom(draft, c.label))}
              />
            ))}
        </div>
      </fieldset>
      <form className="dt-add" onSubmit={onAddCustom}>
        <input
          aria-label="Add another food"
          value={customText}
          onChange={(e) => {
            setCustomText(e.target.value);
            setCustomNote(null);
          }}
          placeholder="Add another food, e.g. mushrooms"
          maxLength={60}
          disabled={saving}
          aria-describedby={customNote ? `${id}-note` : undefined}
        />
        <button type="submit" className="dt-btn secondary sm" disabled={saving}>
          Add
        </button>
      </form>
      {customNote && (
        <p
          id={`${id}-note`}
          className={customNote.kind === "error" ? "dt-err" : "dt-help"}
        >
          {customNote.text}
        </p>
      )}
      {otherEntries.map((entry) => (
        <WholeEventBox
          key={`${entry.kind}:${entry.item}`}
          entry={entry}
          disabled={saving}
          onChange={(severity) => setSeverity(entry, severity)}
        />
      ))}

      {notice?.kind === "error" && (
        <div className="dt-alert red" role="alert">
          <p>{notice.text}</p>
        </div>
      )}
      <div className="dt-footer">
        <span className="dt-status" role="status">
          {saving
            ? "Saving…"
            : notice?.kind === "ok"
              ? notice.text
              : dirty
                ? "Unsaved changes"
                : ""}
        </span>
        {onSkip ? (
          <button
            type="button"
            className="dt-btn ghost"
            disabled={saving}
            onClick={onSkip}
          >
            Skip for now
          </button>
        ) : (
          dirty && (
            <button
              type="button"
              className="dt-btn ghost"
              disabled={saving}
              onClick={onDiscard}
            >
              Discard changes
            </button>
          )
        )}
        <button
          type="button"
          className="dt-btn primary"
          disabled={saving || (!dirty && !onSaved)}
          onClick={onSave}
        >
          {saving ? "Saving…" : saveLabel}
        </button>
      </div>
    </section>
  );
}

// Figma's per-allergy box: the food on the left, "Make the whole event
// peanut-free" and its switch on the right. `diet` names the selected diet
// that turned the food on, if any (a vegetarian list lights Fish too).
function WholeEventBox({
  entry,
  diet,
  disabled,
  onChange,
}: {
  entry: Entry;
  diet?: string;
  disabled: boolean;
  onChange: (severity: RestrictionSeverity) => void;
}) {
  const id = useId();
  const label = itemLabel(entry.kind, entry.item);
  const free = freeName(entry.kind, entry.item);
  const on = entry.severity === "whole_event";
  return (
    <div className={`dt-box${on ? " is-on" : ""}`}>
      <div className="dt-box-main">
        <div className="dt-box-title">{label}</div>
        <div className="dt-box-sub">
          {on
            ? "Guests are asked not to bring it."
            : diet
              ? `Part of ${diet}. Only flagged for you.`
              : "Only flagged for you."}
        </div>
      </div>
      <label className="dt-box-switch" htmlFor={id}>
        <span className="dt-box-switch-text">
          <b>
            {free
              ? `Make the whole event ${free}`
              : `Keep ${label.toLowerCase()} off the whole menu`}
          </b>
          <small>For allergies triggered by airborne exposure</small>
        </span>
        <span className="dt-switch">
          <input
            id={id}
            type="checkbox"
            role="switch"
            checked={on}
            disabled={disabled}
            onChange={(e) =>
              onChange(e.target.checked ? "whole_event" : "only_me")
            }
          />
          <span className="dt-track" aria-hidden="true" />
        </span>
      </label>
    </div>
  );
}
