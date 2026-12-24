import { useMutation } from "@tanstack/react-query";
import { simulate } from "../services/admin.service";
import type { SimAction } from "../types/admin.types";

export const useSimulate = (matchId: string) => useMutation({ mutationFn: (action: SimAction) => simulate(matchId, action) });
