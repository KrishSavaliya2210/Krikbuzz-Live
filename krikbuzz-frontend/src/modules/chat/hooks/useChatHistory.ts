import { useQuery } from "@tanstack/react-query";
import { chatKey } from "../constants/chat.constants";
import { getChatHistory } from "../services/chat.service";

export const useChatHistory = (matchId: string) => useQuery({ queryKey: chatKey(matchId), queryFn: () => getChatHistory(matchId) });
