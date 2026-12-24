import { useMutation } from "@tanstack/react-query";
import { sendChatMessage } from "../services/chat.service";

// The new message comes back to everyone (including the sender) over the WebSocket, so nothing to update here.
export const useSendChat = (matchId: string) => useMutation({ mutationFn: (text: string) => sendChatMessage(matchId, text) });
