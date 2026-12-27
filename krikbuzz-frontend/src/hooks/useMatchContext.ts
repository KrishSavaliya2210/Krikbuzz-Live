import { useOutletContext } from "react-router-dom";
import type { MatchDetails } from "../modules/match/types/match.types";

export type MatchContext = { match: MatchDetails; openLogin: () => void };

// What every page gets from the layout: the live match data and a way to open the login box.
export const useMatchContext = () => useOutletContext<MatchContext>();
