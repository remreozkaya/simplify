import type { planningTools } from "@/lib/navigation";

type Tool = (typeof planningTools)[number]["href"];
const ink = "var(--ink)";
const paper = "var(--paper)";
const accent = "currentColor";
const gold = "#f6b94e";

const scenes = {
  "/semester-planner": (
    <g>
      <g transform="rotate(-6 56 44)">
        <rect x="20" y="14" width="68" height="58" rx="7" fill={paper} />
        <path d="M20 31V21Q20 14 27 14H81Q88 14 88 21V31Z" fill={accent} />
        <path d="M35 10v10m38-10v10" strokeWidth="5" />
        <path d="M32 43l3 3 6-7m-9 18 3 3 6-7" stroke={accent} strokeWidth="4" />
        <path d="M49 43h24M49 57h17" />
      </g>
      <path fill={gold} d="M90 40Q92 56 107 58Q92 60 90 76Q88 60 73 58Q88 56 90 40Z" />
      <path fill={accent} d="M98 20l3 7 7 3-7 3-3 7-3-7-7-3 7-3Z" />
    </g>
  ),
  "/weekly-planner": (
    <g>
      <rect x="13" y="15" width="94" height="61" rx="6" fill={paper} />
      <path d="M13 29h94M32 29v47m19-47v47m18-47v47m19-47v47M13 52h94" strokeOpacity=".35" strokeWidth="1.5" />
      {[23,42,60,79,98].map(x => <path key={x} d={`M${x-3} 22h6`} />)}
      <g stroke="none" fill={accent}>
        <rect x="17" y="33" width="12" height="16" rx="3" />
        <rect x="36" y="45" width="12" height="25" rx="3" fill={gold} />
        <rect x="54" y="33" width="12" height="26" rx="3" />
        <rect x="73" y="55" width="12" height="16" rx="3" />
        <rect x="91" y="33" width="12" height="16" rx="3" fill={gold} />
      </g>
    </g>
  ),
  "/generator": (
    <g>
      {[17,37,57].map((y,i) => <g key={y}>
        <rect x="9" y={y} width="30" height="13" rx="4" fill={i === 1 ? gold : paper} />
        <path d={`M16 ${y+6.5}h15`} />
      </g>)}
      <path d="M45 24c10 0 4 20 17 20M45 64c10 0 4-20 17-20M45 44h17m-6-6 6 6-6 6" stroke={accent} strokeWidth="4" />
      <rect x="70" y="19" width="40" height="50" rx="5" fill={paper} />
      <path d="M70 31h40M80 15v8m20-8v8" />
      <path d="M79 41h10m4 10h8M79 60h14" stroke={accent} strokeWidth="6" />
    </g>
  ),
  "/curriculum": (
    <g>
      <path d="M60 27v12M24 53V39h72v14M60 39v14" />
      <rect x="43" y="9" width="34" height="19" rx="5" fill={accent} />
      <path d="M53 18h14" stroke={paper} />
      {[24,60,96].map(x => <g key={x}>
        <rect x={x-14} y="51" width="28" height="23" rx="5" fill={x === 60 ? gold : paper} />
        <path d={`M${x-6} 59h12m-12 7h7`} strokeWidth="2" />
      </g>)}
    </g>
  ),
  "/graduation-calculator": (
    <g>
      <g transform="rotate(-8 45 44)">
        <rect x="21" y="9" width="49" height="69" rx="7" fill={paper} />
        <rect x="28" y="17" width="35" height="16" rx="3" fill={accent} />
        <path d="M34 24h4m5 0h4m5 0h4" stroke={paper} />
        {[43,55,67].map(y => <path key={y} d={`M32 ${y}h3m9 0h3m9 0h3`} strokeWidth="5" />)}
      </g>
      <circle cx="86" cy="52" r="20" fill={gold} />
      <path d="M77 61l18-18" />
      <circle cx="79" cy="45" r="3" fill={ink} />
      <circle cx="93" cy="59" r="3" fill={ink} />
    </g>
  ),
  "/semesters": (
    <g>
      {[0,1,2].map(i => <g key={i} transform={`translate(${i*8} ${i*10})`}>
        <path d="M16 17q0-6 6-6h18l7 7h38q6 0 6 6v26q0 6-6 6H22q-6 0-6-6Z" fill={[gold,paper,accent][i]} />
      </g>)}
      <rect x="46" y="48" width="30" height="17" rx="3" fill={paper} />
      <path d="M53 56h16" />
    </g>
  ),
  "/graduation-plan": (
    <g>
      <path d="M13 73V60h21V48h20V36h20v37Z" fill={paper} />
      <path d="M13 44q17-13 21-25m-12 4 13-6 3 13" stroke={accent} strokeWidth="4" />
      <path d="M57 26v19q20 13 40 0V26" fill={accent} />
      <path d="M43 24 77 10l34 14-34 14Z" fill={accent} />
      <path d="M106 27v20" />
      <path d="M102 55l4-12 4 12Z" fill={gold} />
      <path d="M57 66l7 7 17-18" stroke={accent} strokeWidth="5" />
    </g>
  ),
} satisfies Record<Tool, React.ReactNode>;

const colors: Record<Tool, string> = {
  "/semester-planner": "text-blue-500 dark:text-blue-400",
  "/weekly-planner": "text-teal-600 dark:text-teal-400",
  "/generator": "text-violet-500 dark:text-violet-400",
  "/curriculum": "text-sky-600 dark:text-sky-400",
  "/graduation-calculator": "text-rose-500 dark:text-rose-400",
  "/semesters": "text-orange-500 dark:text-orange-400",
  "/graduation-plan": "text-indigo-500 dark:text-indigo-400",
};

export default function ToolIllustration({ href, className }: { href: Tool; className: string }) {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 120 88"
      className={`${className} ${colors[href]} [--ink:#25324a] [--paper:#fff] dark:[--ink:#e4eaff] dark:[--paper:#283349]`}
      stroke={ink}
      strokeWidth="2.6"
      strokeLinecap="round"
      strokeLinejoin="round"
      fill="none"
    >
      <rect width="120" height="88" rx="15" fill={accent} fillOpacity=".1" stroke="none" />
      {scenes[href]}
    </svg>
  );
}
