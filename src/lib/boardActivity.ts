export const BOARD_TABS = ['cohorts', 'revenue', 'contracts'] as const;

export type BoardTab = (typeof BOARD_TABS)[number];

export interface BoardTabActivity {
  latestActivityAt: string | null;
  lastViewedAt: string | null;
  hasUpdates: boolean;
}

export type BoardActivitySummary = Record<BoardTab, BoardTabActivity>;

const emptyTabActivity = (): BoardTabActivity => ({
  latestActivityAt: null,
  lastViewedAt: null,
  hasUpdates: false,
});

export const EMPTY_BOARD_ACTIVITY: BoardActivitySummary = {
  cohorts: emptyTabActivity(),
  revenue: emptyTabActivity(),
  contracts: emptyTabActivity(),
};

const nullableString = (value: unknown) => typeof value === 'string' ? value : null;

function parseTabActivity(value: unknown): BoardTabActivity {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return emptyTabActivity();
  const record = value as Record<string, unknown>;
  return {
    latestActivityAt: nullableString(record.latest_activity_at),
    lastViewedAt: nullableString(record.last_viewed_at),
    hasUpdates: record.has_updates === true,
  };
}

export function parseBoardActivitySummary(value: unknown): BoardActivitySummary {
  const record = value && typeof value === 'object' && !Array.isArray(value)
    ? value as Record<string, unknown>
    : {};
  return {
    cohorts: parseTabActivity(record.cohorts),
    revenue: parseTabActivity(record.revenue),
    contracts: parseTabActivity(record.contracts),
  };
}

export function getUpdatedBoardTabs(summary: BoardActivitySummary): BoardTab[] {
  return BOARD_TABS.filter((tab) => summary[tab].hasUpdates);
}
