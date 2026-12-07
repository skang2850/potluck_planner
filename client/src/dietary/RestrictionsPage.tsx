// "Any allergies or diets?" (Figma, Flow 2): the signed-in user's avoid-list,
// used in every event they join. Loads with GET /api/me/restrictions and saves
// the whole list with PUT.
//
// After signing up or joining (onboarding):
//   <RestrictionsPage saveLabel="Save and continue" emptySaveLabel="No restrictions, continue"
//     onSaved={next} onSkip={next} />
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
  setCustomSeverity,
  setTagSeverity,
  togglePreset,
  toggleTag,
  type DietPreset,
  type Restrictions,
} from "./restrictions";
import { Chip } from "./Chip";
import { FoodTile } from "../components/FoodTile";
import { FoodChip } from "../components/FoodChip";
import "./dietary.css";

type Props = {
  // Defaults to the real endpoints. Pass a stable object (not one created
  // during render), or the page reloads on every render.
  api?: RestrictionsApi;
  title?: string;
  saveLabel?: string;
  // Button text while the list is empty, so "I have none" is an obvious answer.
  emptySaveLabel?: string;
  // Called after a successful save. With onSaved given, Save works even with
  // nothing changed: every save marks the survey as filled in on the server.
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
  emptySaveLabel,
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

  const severityOf = (kind: Entry["kind"], item: string) =>
    (kind === "tag"
      ? draft.tags.find((t) => t.tag === item)
      : draft.custom.find((c) => c.label === item)
    )?.severity;
  // Flip a picked food between "only me" and "whole event" (the ⚠ badge).
  const toggleWholeEvent = (kind: Entry["kind"], item: string) => {
    const severity = severityOf(kind, item);
    if (!severity) return;
    const next = severity === "whole_event" ? "only_me" : "whole_event";
    setSeverity({ kind, item, severity } as Entry, next);
  };
  // Tapping a food steps through: off → only me → whole event → off.
  // Typed-in foods are removed with their ×, so they only switch between
  // only me and whole event.
  const cycleFood = (kind: Entry["kind"], item: string) => {
    const severity = severityOf(kind, item);
    if (kind === "tag" && !severity) {
      edit(toggleTag(draft, item as FoodTag, "only_me"));
    } else if (kind === "tag" && severity === "whole_event") {
      edit(toggleTag(draft, item as FoodTag));
    } else {
      toggleWholeEvent(kind, item);
    }
  };
  const isWholeEvent = (kind: Entry["kind"], item: string) =>
    severityOf(kind, item) === "whole_event";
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
        <p className="dt-help food-hint">
          Tap once if you can't eat it. Tap again to ask everyone to avoid it{" "}
          <span className="food-hint-badge" aria-hidden="true">
            ⚠
          </span>
          . A third tap clears it.
        </p>
        <div className="food-tiles">
          {ALLERGY_TAGS.map((tag) => (
            <FoodTile
              key={tag}
              tag={tag}
              label={FOOD_TAG_LABELS[tag]}
              pressed={hasTag(draft, tag)}
              wholeEvent={isWholeEvent("tag", tag)}
              title={FOOD_TAG_HINTS[tag]}
              onClick={() => cycleFood("tag", tag)}
              onToggleWholeEvent={() => toggleWholeEvent("tag", tag)}
            />
          ))}
        </div>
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
            <FoodChip
              key={tag}
              label={FOOD_TAG_LABELS[tag]}
              pressed={hasTag(draft, tag)}
              wholeEvent={isWholeEvent("tag", tag)}
              title={FOOD_TAG_HINTS[tag]}
              onClick={() => cycleFood("tag", tag)}
              onToggleWholeEvent={() => toggleWholeEvent("tag", tag)}
            />
          ))}
          {[...draft.custom]
            .sort((a, b) => a.label.localeCompare(b.label))
            .map((c) => (
              <FoodChip
                key={c.label}
                label={itemLabel("custom", c.label)}
                pressed
                wholeEvent={c.severity === "whole_event"}
                onRemove={() => edit(removeCustom(draft, c.label))}
                onClick={() => cycleFood("custom", c.label)}
                onToggleWholeEvent={() => toggleWholeEvent("custom", c.label)}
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
          {saving
            ? "Saving…"
            : emptySaveLabel &&
                draft.tags.length === 0 &&
                draft.custom.length === 0
              ? emptySaveLabel
              : saveLabel}
        </button>
      </div>
    </section>
  );
}
