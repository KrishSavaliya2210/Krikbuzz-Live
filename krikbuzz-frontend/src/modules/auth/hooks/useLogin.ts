import { useMutation, useQueryClient } from "@tanstack/react-query";
import { saveToken } from "../../../lib/token";
import { ME_KEY } from "../constants/auth.constants";
import { login } from "../services/auth.service";

export const useLogin = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: login,
    onSuccess: ({ token, user }) => {
      saveToken(token);
      queryClient.setQueryData(ME_KEY, user);
      queryClient.invalidateQueries({ queryKey: ["predictions"] });
    },
  });
};
