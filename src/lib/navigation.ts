export const planningTools = [
  {
    href: "/semester-planner",
    drawerOrder: 3,
    label: "navigation.semesterPlanner",
  },
  {
    href: "/weekly-planner",
    drawerOrder: 5,
    label: "navigation.weeklyPlanner",
  },
  {
    href: "/generator",
    drawerOrder: 4,
    label: "navigation.scheduleGenerator",
  },
  {
    href: "/curriculum",
    drawerOrder: 1,
    label: "navigation.curriculum",
  },
  {
    href: "/graduation-calculator",
    drawerOrder: 6,
    label: "navigation.graduationCalculator",
  },
  {
    href: "/semesters",
    drawerOrder: 2,
    label: "navigation.semesters",
  },
  {
    href: "/graduation-plan",
    drawerOrder: 7,
    label: "navigation.graduationPlan",
  },
] as const;

export const drawerTools = [...planningTools].sort((a, b) => a.drawerOrder - b.drawerOrder);
