export default function Bosphorus({ compact = false }: { compact?: boolean }) {
  return (
    <svg aria-hidden="true" viewBox="0 0 600 240" className={compact ? "pointer-events-none mt-auto w-full text-primary" : "pointer-events-none ml-auto w-full max-w-[540px] text-primary md:absolute md:right-0 md:bottom-0 md:w-[49%] md:max-w-none"}>
      <defs>
        <linearGradient id="shore">
          <stop stopColor="var(--selected)" />
          <stop offset=".42" stopColor="var(--selected)" stopOpacity="0" />
        </linearGradient>
      </defs>
      <circle cx="399" cy="95" r="54" fill="#F4AA79" />
      <circle cx="417" cy="80" r="49" fill="var(--selected)" className="hidden dark:block" />
      <g fill="none" stroke="currentColor" strokeWidth="2.3" strokeLinecap="round">
        <path d="M166 51q10-1 15 7 3-9 13-11m-62 30q7-1 11 5 3-7 10-8m56 10q7-1 11 5 3-7 10-8" />
      </g>
      <path fill="currentColor" opacity=".12" d="M0 172Q115 95 185 140T335 145Q430 95 483 130T600 104V240H0Z" />
      <path fill="currentColor" opacity=".23" d="M0 155Q110 130 196 161T376 162Q442 145 505 150L600 125V240H0Z" />
      <g fill="none" stroke="currentColor">
        <path strokeWidth="2" d="M45 159Q175 135 262 48Q367 188 486 24Q530 90 600 100" />
        <path strokeWidth="5" d="M35 161 600 116M258 43v140m9-140v140m213-165v150m12-150v150" />
        <path strokeWidth="3" d="M258 58h9m-9 17h9m-9 80h9m213-114h12m-12 22h12m-12 77h12" />
        <path d="M124 137V154M152 125V152M179 111V150M206 94V147M233 74V145M286 76V141M307 94V139M328 105V138M349 111V136M370 112V134M391 107V133M412 97V131M433 83V129M454 63V128M470 45V126M508 52V123M532 73V121M556 87V120M580 96V118" />
      </g>
      <path fill="currentColor" d="M0 161q64-24 148 0l58 15 110 11H0zm398 22 42-14 18-2v-10h9v7l14-3 36-5v-10h12v7l8-3 3-22 3 20 9-2v-11h11v8l12-3 3-31 4 27 18-10v63z" />
      <path fill="var(--selected)" d="M0 186h600v54H0z"/>
      <path fill="currentColor" opacity=".18" d="M0 185h600v55H0z"/>
      <g fill="none" stroke="currentColor" strokeLinecap="round" opacity=".5" strokeWidth="2">
        <path d="M67 194h128m18 0h17m-89 13h135m-165 12h44m17 0h24m222-23h116m-84 10h111m-150 18h53m15 0h30m22-9h52" />
      </g>
      <path fill="currentColor" d="M272 202h112l-16 11h-84zm16-4v-10h75v10zm11-14v-7h47v7zm17-10v-10h10v10z"/>
      <path stroke="var(--selected)" strokeWidth="4" strokeDasharray="5 4" d="M292 193h68"/>
      <path stroke="#F4AA79" strokeWidth="4" strokeLinecap="round" d="M303 220h65m-76 8h44m42-8h6"/>
      <path fill="url(#shore)" d="M0 0h600v240H0z" />
    </svg>
  );
}
