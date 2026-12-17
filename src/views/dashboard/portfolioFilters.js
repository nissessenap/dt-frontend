// The URL query uses the same names as the API, so a filtered dashboard
// link reads like the request it makes, and like the project list's links.

const toList = (value) => [
  ...new Set(
    [value]
      .flat()
      .filter((v) => typeof v === 'string')
      .map((v) => v.trim())
      .filter(Boolean),
  ),
];

export function filtersFromQuery(query) {
  return {
    tags: toList(query?.tags_all),
    teams: toList(query?.teams_any),
    onlyLatest: query?.is_latest === 'true',
  };
}

// Returns only the filters that are set, so no filters gives an empty object.
export function filterParams({ tags, teams, onlyLatest }) {
  const params = {};
  if (tags?.length) params.tags_all = [...tags];
  if (teams?.length) params.teams_any = [...teams];
  if (onlyLatest) params.is_latest = 'true';
  return params;
}

const camelCase = (key) =>
  key.replace(/_([a-z])/g, (_, letter) => letter.toUpperCase());

// Maps daily items of GET /api/v2/metrics/portfolio to the shape of
// /api/v1/metrics/portfolio/{days}/days that the dashboard charts read.
export function toV1PortfolioMetrics(items) {
  return (items ?? []).map(({ date, ...counts }) => ({
    ...Object.fromEntries(
      Object.entries(counts).map(([key, value]) => [camelCase(key), value]),
    ),
    firstOccurrence: date,
    lastOccurrence: date,
  }));
}
