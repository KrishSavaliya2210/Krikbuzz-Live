import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";
import { config } from "../config.js";
import { HttpError } from "../lib/errors.js";
import { createUser, createUserIndexes, findUserByEmail, saveAdmin } from "./auth.dao.js";

// The service holds the business rules. It uses the dao for anything that needs the database.

// The token proves who the user is. It holds the user id, role and name.
function makeToken(id: string, role: string, name: string) {
  return jwt.sign({ id, role, name }, config.jwtSecret, { expiresIn: "7d" });
}

// Returns { id, role, name } if the token is valid, otherwise null.
export function readToken(token: string) {
  try {
    return jwt.verify(token, config.jwtSecret) as { id: string; role: string; name?: string };
  } catch {
    return null;
  }
}

// Everyone who signs up is a "fan". Admins are never created through signup.
export async function signup(email: string, name: string, password: string) {
  if (await findUserByEmail(email)) {
    throw new HttpError(409, "Email already registered");
  }

  const passwordHash = await bcrypt.hash(password, 10);
  const id = await createUser({ email, name, passwordHash, role: "fan", createdAt: new Date() });

  return { token: makeToken(id, "fan", name), user: { id, email, name, role: "fan" } };
}

export async function login(email: string, password: string) {
  const found = await findUserByEmail(email);

  // Same message for "no such email" and "wrong password", so nobody can find out which emails exist.
  if (!found || !(await bcrypt.compare(password, found.passwordHash))) {
    throw new HttpError(401, "Invalid email or password");
  }

  const id = found._id.toString();
  return { token: makeToken(id, found.role, found.name), user: { id, email, name: found.name, role: found.role } };
}

// Creates the admin account from the .env values. Runs on every start.
export async function seedAdmin(email: string, password: string) {
  if (!email || !password) return;
  await saveAdmin(email, await bcrypt.hash(password, 10));
}

// Runs once when the server starts: makes the indexes and the admin account.
export async function initAuth() {
  await createUserIndexes();
  await seedAdmin(config.adminEmail, config.adminPassword);
}
