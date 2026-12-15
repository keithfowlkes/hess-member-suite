export interface BoardOfDirectorsAccess {
  canViewPage: boolean;
  canViewCohorts: boolean;
  canViewRevenue: boolean;
  canViewContracts: boolean;
}

export function getBoardOfDirectorsAccess(roles: string[]): BoardOfDirectorsAccess {
  const isBoardMember = roles.includes('board_member');

  return {
    canViewPage: isBoardMember,
    canViewCohorts: isBoardMember,
    canViewRevenue: isBoardMember,
    canViewContracts: isBoardMember,
  };
}
