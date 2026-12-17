import { renderToStaticMarkup } from "react-dom/server";
import { expect, it, vi } from "vitest";
import WorkspaceShell from "@/components/planning/WorkspaceShell";
import { toolStyles } from "@/components/planning/ToolIcon";
import { translate } from "@/lib/i18n";
import { planningTools } from "@/lib/navigation";

const state = vi.hoisted(() => ({ language: "tr" as "tr" | "en" }));
vi.mock("@/lib/i18n/client", () => ({
  useLanguage: () => ({ t: (key: string) => translate(state.language, key) }),
}));

it.each(["tr", "en"] as const)("renders localized workspace headings and dashboard hints in %s", language => {
  state.language = language;
  for (const { href, label } of [...planningTools, { href: "/profile", label: "profile.title" }] as const) {
    const title = translate(language, label);
    const { color, hint } = toolStyles[href];
    const html = renderToStaticMarkup(
      <WorkspaceShell route={href} title={title}><button>Test</button></WorkspaceShell>,
    );
    expect(html.match(/<h1\b/g)).toHaveLength(1);
    expect(html).toContain('id="main-content"');
    expect(html).toContain(title);
    expect(html).toContain(color);
    expect(html).toContain(translate(language, hint));
    expect(html).not.toContain(hint);
    expect(html).toContain("<button>Test</button>");
  }
});
