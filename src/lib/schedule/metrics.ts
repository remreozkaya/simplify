import { timeToMinutes } from "@/lib/schedule/time";
import type { MeetingTime } from "@/lib/schedule/conflicts";
import type { ScheduleMetrics } from "@/lib/schedule/types";

export function normalizeGapMinutes(gapMinutes: number): number {
  return Math.floor(Math.max(0, gapMinutes) / 30) * 30;
}

export function calculateScheduleMetrics(
  meetings: readonly MeetingTime[],
): ScheduleMetrics {
  if (meetings.length === 0) {
    return {
      campusDays: 0,
      totalGapMinutes: 0,
      earliestStartMinutes: 0,
      latestEndMinutes: 0,
    };
  }

  const meetingsByDay = new Map<string, { start: number; end: number }[]>();
  let earliestStartMinutes = Infinity;
  let latestEndMinutes = 0;
  for (const meeting of meetings) {
    const start = timeToMinutes(meeting.startTime);
    const end = timeToMinutes(meeting.endTime);
    earliestStartMinutes = Math.min(earliestStartMinutes, start);
    latestEndMinutes = Math.max(latestEndMinutes, end);
    const current = meetingsByDay.get(meeting.day);
    if (current) current.push({ start, end });
    else meetingsByDay.set(meeting.day, [{ start, end }]);
  }

  let totalGapMinutes = 0;
  for (const day of meetingsByDay.values()) {
    day.sort((a, b) => a.start - b.start);
    let latestEnd = day[0].end;
    for (let i = 1; i < day.length; i++) {
      totalGapMinutes += normalizeGapMinutes(day[i].start - latestEnd);
      latestEnd = Math.max(latestEnd, day[i].end);
    }
  }

  return { campusDays: meetingsByDay.size, totalGapMinutes, earliestStartMinutes, latestEndMinutes };
}
