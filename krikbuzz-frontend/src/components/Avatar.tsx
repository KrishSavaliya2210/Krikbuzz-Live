const COLOURS = ["#0b7a4b", "#3949ab", "#c2410c", "#7c3aed", "#0e7490", "#be185d", "#4d7c0f", "#b45309"];

// A round badge with the first letter of a name. The colour is always the same for the same name.
export function Avatar({ name, size = 36 }: { name: string; size?: number }) {
  let hash = 0;
  for (const char of name) hash = (hash * 31 + char.charCodeAt(0)) >>> 0;
  return (
    <span className="avatar" style={{ background: COLOURS[hash % COLOURS.length], width: size, height: size, fontSize: size * 0.45 }} aria-hidden="true">
      {name.trim().charAt(0).toUpperCase() || "?"}
    </span>
  );
}
