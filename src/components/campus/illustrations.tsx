import type { SVGProps } from "react";

const shared = {
  fill: "none",
  xmlns: "http://www.w3.org/2000/svg",
} as const;

export function EmptyIllustration(props: SVGProps<SVGSVGElement>) {
  return (
    <svg
      viewBox="0 0 320 200"
      role="img"
      aria-label="An empty room waiting to be filled"
      {...shared}
      {...props}
    >
      <rect
        x="34"
        y="52"
        width="252"
        height="126"
        rx="16"
        stroke="currentColor"
        strokeOpacity="0.22"
      />
      <rect x="58" y="78" width="118" height="10" rx="5" fill="var(--primary)" fillOpacity="0.22" />
      <rect x="58" y="98" width="82" height="8" rx="4" fill="currentColor" fillOpacity="0.16" />
      <rect
        x="58"
        y="120"
        width="152"
        height="40"
        rx="10"
        stroke="var(--primary)"
        strokeOpacity="0.45"
        strokeDasharray="6 6"
      />
      <circle cx="238" cy="96" r="24" stroke="var(--primary)" strokeOpacity="0.55" />
      <path
        d="M232 96l5 5 9-10"
        stroke="var(--success)"
        strokeWidth="2.4"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <circle cx="86" cy="44" r="4" fill="var(--accent)" fillOpacity="0.85" />
      <circle cx="280" cy="132" r="5" fill="var(--primary)" fillOpacity="0.35" />
    </svg>
  );
}

export function NotFoundIllustration(props: SVGProps<SVGSVGElement>) {
  return (
    <svg viewBox="0 0 360 220" role="img" aria-label="A map with a lost pin" {...shared} {...props}>
      <path
        d="M42 88C74 54 118 46 158 66c36 18 70 16 104-6 22-15 46-8 56 16 12 28-6 56-34 66-38 14-58 44-104 42-46-2-68-24-96-44-18-13-26-30-42-52Z"
        stroke="currentColor"
        strokeOpacity="0.2"
      />
      <path
        d="M60 140c30-16 56-14 80 2s52 18 78 2 44-8 58 8"
        stroke="currentColor"
        strokeOpacity="0.18"
        strokeDasharray="5 7"
      />
      <path
        d="M180 58c-19 0-34 15-34 34 0 25 34 54 34 54s34-29 34-54c0-19-15-34-34-34Z"
        fill="var(--primary)"
        fillOpacity="0.12"
        stroke="var(--primary)"
        strokeWidth="2"
      />
      <circle cx="180" cy="92" r="11" fill="var(--primary)" fillOpacity="0.85" />
      <text
        x="136"
        y="196"
        fill="currentColor"
        fillOpacity="0.45"
        fontFamily="var(--font-sans)"
        fontSize="24"
        fontWeight="500"
        letterSpacing="2"
      >
        404
      </text>
      <circle cx="298" cy="60" r="4" fill="var(--accent)" fillOpacity="0.85" />
      <circle cx="62" cy="48" r="3" fill="var(--primary)" fillOpacity="0.45" />
    </svg>
  );
}

export function NoResultsIllustration(props: SVGProps<SVGSVGElement>) {
  return (
    <svg
      viewBox="0 0 300 180"
      role="img"
      aria-label="A magnifying glass over a small house"
      {...shared}
      {...props}
    >
      <path
        d="M96 96l34-26 34 26v40H96z"
        stroke="currentColor"
        strokeOpacity="0.4"
        strokeWidth="1.6"
      />
      <path d="M112 136v-22h18v22" stroke="currentColor" strokeOpacity="0.4" strokeWidth="1.6" />
      <circle cx="188" cy="86" r="34" stroke="var(--primary)" strokeWidth="2.5" />
      <path d="M213 111l24 24" stroke="var(--primary)" strokeWidth="5" strokeLinecap="round" />
      <path
        d="M176 86h24M188 74v24"
        stroke="var(--accent)"
        strokeOpacity="0.9"
        strokeWidth="2"
        strokeLinecap="round"
      />
    </svg>
  );
}

export function RoommateIllustration(props: SVGProps<SVGSVGElement>) {
  return (
    <svg
      viewBox="0 0 320 200"
      role="img"
      aria-label="Two students connecting"
      {...shared}
      {...props}
    >
      <circle cx="112" cy="82" r="24" stroke="var(--primary)" strokeWidth="2" />
      <path
        d="M76 148c0-22 16-38 36-38s36 16 36 38"
        stroke="currentColor"
        strokeOpacity="0.35"
        strokeWidth="2"
      />
      <circle
        cx="212"
        cy="82"
        r="24"
        stroke="var(--primary)"
        strokeWidth="2"
        strokeDasharray="4 5"
      />
      <path
        d="M176 148c0-22 16-38 36-38s36 16 36 38"
        stroke="currentColor"
        strokeOpacity="0.35"
        strokeWidth="2"
        strokeDasharray="4 5"
      />
      <path d="M146 88h28" stroke="var(--accent)" strokeWidth="2.4" strokeLinecap="round" />
      <circle cx="160" cy="88" r="5" fill="var(--accent)" />
      <circle cx="64" cy="52" r="4" fill="var(--primary)" fillOpacity="0.35" />
      <circle cx="264" cy="52" r="3" fill="var(--accent)" fillOpacity="0.7" />
    </svg>
  );
}
