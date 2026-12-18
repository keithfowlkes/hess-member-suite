type CohortMember = { cohorts?: string[] | null };

export function getBoardDirectoryCohorts(members: CohortMember[]): string[] {
  return [...new Set(members.flatMap((member) => member.cohorts ?? []))].sort((a, b) => a.localeCompare(b));
}

export function filterBoardDirectoryByCohort<T extends CohortMember>(members: T[], cohort: string): T[] {
  return cohort ? members.filter((member) => member.cohorts?.includes(cohort)) : members;
}