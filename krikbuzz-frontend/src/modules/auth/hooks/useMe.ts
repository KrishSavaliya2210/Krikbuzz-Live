import { useQuery } from "@tanstack/react-query";
import { clearToken, getToken } from "../../../lib/token";
import { ME_KEY } from "../constants/auth.constants";
import { getMe } from "../services/auth.service";

// Who am I? Only asked when there is a saved token.
export const useMe = () =>
  useQuery({
    queryKey: ME_KEY,
    queryFn: () =>
      getMe().catch((error) => {
        clearToken(); // the token is old or invalid
        throw error;
      }),
    enabled: !!getToken(),
    retry: false,
    staleTime: Infinity,
  });
