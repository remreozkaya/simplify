import type { ProgramRestriction } from "@/lib/program-restrictions/eligibility";

export const days = [
  "Monday",
  "Tuesday",
  "Wednesday",
  "Thursday",
  "Friday",
  "Saturday",
  "Sunday",
] as const;

export type Day = (typeof days)[number];

export function isDay(value: unknown): value is Day {
  return typeof value === "string" && days.some(day => day === value);
}

export type CourseBlock = {
  majorRestriction?: string;
  programRestriction?: ProgramRestriction;
  semester?: string;
  id: string;
  selectionId?: string;
  code: string;
  title: string;
  crn?: string;
  day: Day;
  startTime: string;
  endTime: string;
  building?: string;
  room?: string;
  instructor?: string;
  teachingMethod?: string;
  capacity?: number;
  enrolled?: number;
};

export type CourseMeetingOption = {
  id: string;
  day: Day;
  startTime: string;
  endTime: string;
  building?: string;
  room?: string;
};

export type CourseSectionOption = {
  majorRestriction?: string;
  programRestriction?: ProgramRestriction;
  semester?: string;
  id: string;
  crn: string;
  instructor?: string;
  teachingMethod?: string;
  capacity?: number;
  enrolled?: number;
  meetings: CourseMeetingOption[];
};

export type CourseOption = {
  id: string;
  code: string;
  title: string;
  localCredits?: number | null;
  sections: CourseSectionOption[];
};

export type FacultyOption = {
  semester?: string;
  fetchedAt?: string;
  facultyCode: string;
  courses: CourseOption[];
};

export type CourseSelection = {
  id: string;
  facultyCode: string;
  courseId: string;
  sectionId: string;
  courseBlockIds: string[];
};

export type WeeklyProgram = {
  id: string;
  name: string;
  courseBlocks: CourseBlock[];
  courseSelections: CourseSelection[];
  updatedAt: string;
};
