import { useContext } from "react";
import { AuthContext } from "../lib/authContext";

// The logged-in user (or null) and a logout function.
export const useAuth = () => useContext(AuthContext);
