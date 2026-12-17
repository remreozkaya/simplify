import type { ReactNode } from "react";

export default function PageShell({
  title,
  children,
  description,
  header,
  home = false,
  reading = false,
}: {
  title: string;
  children: ReactNode;
  description?: string;
  header?: ReactNode;
  home?: boolean;
  reading?: boolean;
}) {
  return (
    <main
      id="main-content"
      tabIndex={-1}
      className="page-shell min-w-0 flex-1 bg-background px-4 py-5 sm:py-8 sm:px-6 lg:px-8"
    >
      <div className={`mx-auto ${reading ? "max-w-[1100px]" : home ? "max-w-[1200px]" : "max-w-[1440px]"}`}>
        {header ?? <header className="mb-5 sm:mb-6">
          <h1 className="ui-title">
            {title}
          </h1>
          {description ? <p className="mt-2 max-w-3xl text-sm leading-6 text-muted">{description}</p> : null}
        </header>}
        {children}
      </div>
    </main>
  );
}
