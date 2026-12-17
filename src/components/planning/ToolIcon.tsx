import type { planningTools } from "@/lib/navigation";

export type ToolRoute = (typeof planningTools)[number]["href"] | "/profile";

export const toolStyles = {
  "/semester-planner": { color: "bg-course-sea", hint: "home.semesterHint", path: "M4 5h16v15H4zM8 3v4M16 3v4M4 10h16M8 14h3M8 17h6" },
  "/weekly-planner": { color: "bg-course-sage", hint: "home.weeklyHint", path: "M4 5h16v15H4zM4 10h16M9 10v10M14 10v10M4 15h16" },
  "/generator": { color: "bg-course-lilac", hint: "home.generatorHint", path: "M4 6h16M4 12h16M4 18h16M8 3v6M16 9v6M10 15v6" },
  "/curriculum": { color: "bg-course-wheat", hint: "home.curriculumHint", path: "M12 3v6M5 15v6M19 15v6M5 15V9h14v6M9 3h6M2 21h6M16 21h6" },
  "/graduation-calculator": { color: "bg-course-peach", hint: "home.calculatorHint", path: "M6 3h12v18H6zM9 7h6M9 11h1M14 11h1M9 15h1M14 15h1" },
  "/semesters": { color: "bg-course-rose", hint: "home.semestersHint", path: "M4 4h16v16H4zM4 9h16M8 2v4M16 2v4M8 13h3M8 17h7" },
  "/graduation-plan": { color: "bg-course-turquoise", hint: "home.graduationHint", path: "M3 7l9-4 9 4-9 4zM6 9v5q6 5 12 0V9M21 7v9" },
  "/profile": { color: "bg-course-indigo", hint: "profile.overview", path: "M16 8a4 4 0 1 1-8 0 4 4 0 1 1 8 0ZM4 21a8 7 0 0 1 16 0" },
} satisfies Record<ToolRoute, { color: string; hint: string; path: string }>;

export default function ToolIcon({ route }: { route: ToolRoute }) {
  return (
    <svg viewBox="0 0 24 24" className="size-6" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d={toolStyles[route].path} />
    </svg>
  );
}
