import { describe, expect, it } from 'vitest';
import {
  filterParams,
  filtersFromQuery,
  toV1PortfolioMetrics,
} from './portfolioFilters';

describe('filtersFromQuery', () => {
  it.each([
    [{}, { tags: [], teams: [], onlyLatest: false }],
    [undefined, { tags: [], teams: [], onlyLatest: false }],
    [
      { tags_all: 'a', teams_any: 'x', is_latest: 'true' },
      { tags: ['a'], teams: ['x'], onlyLatest: true },
    ],
    [
      { tags_all: ['a', 'b'], teams_any: ['x', 'y'] },
      { tags: ['a', 'b'], teams: ['x', 'y'], onlyLatest: false },
    ],
    // vue-router yields null for a key without a value, e.g. ?tags_all
    [
      { tags_all: null, teams_any: [null, 'x'] },
      { tags: [], teams: ['x'], onlyLatest: false },
    ],
    [
      { tags_all: [' a ', '', '  ', 'a'] },
      { tags: ['a'], teams: [], onlyLatest: false },
    ],
    [{ is_latest: 'false' }, { tags: [], teams: [], onlyLatest: false }],
    [{ is_latest: 'TRUE' }, { tags: [], teams: [], onlyLatest: false }],
    [{ is_latest: ['true'] }, { tags: [], teams: [], onlyLatest: false }],
    // The project list's legacy ?tag= is not a dashboard filter.
    [{ tag: 'a' }, { tags: [], teams: [], onlyLatest: false }],
  ])('%j -> %j', (query, expected) => {
    expect(filtersFromQuery(query)).toEqual(expected);
  });
});

describe('filterParams', () => {
  it('is empty without filters', () => {
    expect(filterParams({ tags: [], teams: null, onlyLatest: false })).toEqual(
      {},
    );
  });

  it('sets every filter', () => {
    expect(
      filterParams({ tags: ['a', 'b'], teams: ['x'], onlyLatest: true }),
    ).toEqual({ tags_all: ['a', 'b'], teams_any: ['x'], is_latest: 'true' });
  });

  it('round-trips through the URL query', () => {
    const filters = { tags: ['a', 'b'], teams: ['x'], onlyLatest: true };
    expect(filtersFromQuery(filterParams(filters))).toEqual(filters);
  });

  it('copies arrays so later edits do not leak into the query', () => {
    const tags = ['a'];
    const params = filterParams({ tags, teams: [], onlyLatest: false });
    tags.push('b');
    expect(params.tags_all).toEqual(['a']);
  });
});

describe('toV1PortfolioMetrics', () => {
  it('maps items to the v1 shape the charts read', () => {
    expect(
      toV1PortfolioMetrics([
        {
          date: 1765929600000,
          projects: 2,
          vulnerable_projects: 1,
          inherited_risk_score: 12.5,
          policy_violations_security_total: 3,
          findings_unaudited: 4,
        },
      ]),
    ).toEqual([
      {
        firstOccurrence: 1765929600000,
        lastOccurrence: 1765929600000,
        projects: 2,
        vulnerableProjects: 1,
        inheritedRiskScore: 12.5,
        policyViolationsSecurityTotal: 3,
        findingsUnaudited: 4,
      },
    ]);
  });

  it('keeps the order of the items', () => {
    const dates = toV1PortfolioMetrics([
      { date: 1 },
      { date: 2 },
      { date: 3 },
    ]).map((m) => m.firstOccurrence);
    expect(dates).toEqual([1, 2, 3]);
  });

  it.each([[[]], [undefined], [null]])('maps %j to no metrics', (items) => {
    expect(toV1PortfolioMetrics(items)).toEqual([]);
  });
});
