import { useQueryClient } from "@tanstack/react-query";
import type { ReactNode } from "react";
import { clearToken } from "../../../lib/token";
import { ME_KEY } from "../constants/auth.constants";
import { useMe } from "../hooks/useMe";
import { AuthContext } from "../lib/authContext";

// Gives every screen the logged-in user (or null).
export function AuthProvider({ children }: { children: ReactNode }) {
  const queryClient = useQueryClient();
  const { data } = useMe();

  function logout() {
    clearToken();
    queryClient.setQueryData(ME_KEY, null);
    queryClient.removeQueries({ queryKey: ["predictions"] });
  }

  return <AuthContext.Provider value={{ user: data ?? null, logout }}>{children}</AuthContext.Provider>;
}
