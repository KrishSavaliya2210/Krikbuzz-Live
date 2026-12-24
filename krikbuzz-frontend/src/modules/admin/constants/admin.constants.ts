import type { SimAction } from "../types/admin.types";

export const SIM_ACTIONS: { action: SimAction; label: string; help: string }[] = [
  { action: "ball", label: "Next ball", help: "Bowl one ball now (works while paused)" },
  { action: "pause", label: "Pause", help: "Stop the automatic balls" },
  { action: "resume", label: "Resume", help: "Start the automatic balls again" },
  { action: "reset", label: "New match", help: "Start a fresh match from ball 1 of innings 1" },
];
