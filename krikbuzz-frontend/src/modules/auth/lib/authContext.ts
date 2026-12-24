import { createContext } from "react";
import type { User } from "../types/auth.types";

export type AuthState = { user: User | null; logout: () => void };
export const AuthContext = createContext<AuthState>({ user: null, logout: () => {} });
