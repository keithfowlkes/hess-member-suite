export interface BoardOfDirectorsAccess {
  canViewPage: boolean;
  canViewCohorts: boolean;
  canViewRevenue: boolean;
}

export function getBoardOfDirectorsAccess(roles: string[]): BoardOfDirectorsAccess {
  const isAdmin = roles.includes('admin');
  const isCohortLeader = roles.includes('cohort_leader');
  const isBoardMember = roles.includes('board_member');
  const canViewCohorts = isAdmin || isCohortLeader;
  const canViewRevenue = isAdmin || isBoardMember;

  return {
    canViewPage: canViewCohorts || canViewRevenue,
    canViewCohorts,
    canViewRevenue,
  };
}
