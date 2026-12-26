// What the event form holds while typing. `start` is the local
// "YYYY-MM-DDTHH:mm" from <input type="datetime-local">.
export type EventDraft = {
  name: string;
  description: string;
  location: string;
  start: string;
};

export const EMPTY_EVENT: EventDraft = {
  name: "",
  description: "",
  location: "",
  start: "",
};
