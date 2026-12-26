import { useOutletContext } from "react-router";
import type { User } from "../types";

// What <Layout> hands to every signed-in page.
export type MeContext = {
  me: User;
  reloadMe: () => Promise<void>; // after changing something on the user
};

// The signed-in database user. Only works in pages rendered inside <Layout>.
export const useMe = () => useOutletContext<MeContext>().me;

// Re-fetches the user, e.g. after the allergy survey is saved so the
// "fill in your allergies" reminder goes away.
export const useReloadMe = () => useOutletContext<MeContext>().reloadMe;
