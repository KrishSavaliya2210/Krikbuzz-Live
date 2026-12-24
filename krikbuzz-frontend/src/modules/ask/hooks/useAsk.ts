import { useMutation } from "@tanstack/react-query";
import { askMatch } from "../services/ask.service";

export const useAsk = (matchId: string) => useMutation({ mutationFn: (question: string) => askMatch(matchId, question) });
