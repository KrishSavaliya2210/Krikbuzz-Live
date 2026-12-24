// The login token is kept in the browser so a refresh does not log the fan out.
const TOKEN_KEY = "krikbuzz_token";
export const getToken = () => localStorage.getItem(TOKEN_KEY);
export const saveToken = (token: string) => localStorage.setItem(TOKEN_KEY, token);
export const clearToken = () => localStorage.removeItem(TOKEN_KEY);
