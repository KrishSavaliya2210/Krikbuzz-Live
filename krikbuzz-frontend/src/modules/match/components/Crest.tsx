import { initials } from "../lib/scorecard";

// A simple shield with the team's initials. `tone` picks the team colour (0 = first team, 1 = second).
export function Crest({ name, tone, size = 48 }: { name: string; tone: 0 | 1; size?: number }) {
  return (
    <svg className={`crest tone-${tone}`} width={size} height={size * 1.2} viewBox="0 0 100 120" role="img" aria-label={`${name} crest`}>
      <path d="M50 4 94 20v46c0 27-19 43-44 52C25 109 6 93 6 66V20Z" className="crest-edge" />
      <path d="M50 13 85 26v40c0 21-15 35-35 43-20-8-35-22-35-43V26Z" className="crest-face" />
      <text x="50" y="72" textAnchor="middle" className="crest-text">
        {initials(name)}
      </text>
    </svg>
  );
}
