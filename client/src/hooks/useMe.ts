import { useOutletContext } from "react-router";
import type { User } from "../types";

// The signed-in database user. Only works in pages rendered inside <Layout>.
export const useMe = () => useOutletContext<User>();
