import { uniqueName } from '../api.mjs';
import { test, expect, login, addFilter, pickOption } from '../test.mjs';

const V1_METRICS = /^\/api\/v1\/metrics\/portfolio\/\d+\/days$/;
const V2_METRICS = '/api/v2/metrics/portfolio';

test('filter the dashboard by tag, team and latest version, and share it', async ({
  page,
  api,
}) => {
  const tag = uniqueName('e2e-dashboard-tag');
  const team = uniqueName('e2e-dashboard-team');
  const { uuid } = await api.send('PUT', '/v1/team', { name: team });
  await api.send('PUT', '/v1/project', {
    name: uniqueName('e2e-dashboard'),
    isLatest: true,
    tags: [{ name: tag }],
    accessTeams: [{ uuid }],
  });
  await login(page);
  await expect(heading(page)).toBeVisible();

  await filterBy(page, 'Tags', tag);
  await apply(page, { tags_all: [tag] });

  await filterBy(page, 'Teams', team);
  await apply(page, { tags_all: [tag], teams_any: [team] });

  let loaded = metricsLoaded(page, {
    tags_all: [tag],
    teams_any: [team],
    is_latest: ['true'],
  });
  await addFilter(page, 'Only latest');
  await loaded;
  await expect(page).toHaveURL(
    (url) =>
      url.searchParams.getAll('tags_all').join() === tag &&
      url.searchParams.getAll('teams_any').join() === team &&
      url.searchParams.get('is_latest') === 'true',
  );

  loaded = metricsLoaded(page, {
    tags_all: [tag],
    teams_any: [team],
    is_latest: ['true'],
  });
  await page.reload();
  await loaded;
  await expect(page.getByRole('button', { name: /^Tags/ })).toContainText(tag);
  await expect(page.getByRole('button', { name: /^Teams/ })).toContainText(
    team,
  );

  loaded = page.waitForResponse((res) =>
    V1_METRICS.test(new URL(res.url()).pathname),
  );
  await page.getByRole('button', { name: 'Clear all', exact: true }).click();
  await loaded;
  await expect(page).toHaveURL((url) => url.search === '');
});

test('show the metrics of the filtered projects', async ({ page }) => {
  await page.route(`**${V2_METRICS}?*`, (route) =>
    route.fulfill({
      json: {
        items: [
          day(Date.UTC(2026, 0, 1), { critical: 1, vulnerabilities: 1 }),
          day(Date.UTC(2026, 0, 2), {
            critical: 7,
            high: 3,
            vulnerabilities: 10,
            projects: 13,
            vulnerable_projects: 4,
          }),
        ],
      },
    }),
  );
  await login(page);
  const loaded = metricsLoaded(page, { tags_all: ['a', 'b'] });
  await page.goto('dashboard?tags_all=a&tags_all=b');
  await loaded;
  await expect(page.getByText('7 (70%)', { exact: true })).toBeVisible();
  await expect(page.getByText('3 (30%)', { exact: true })).toBeVisible();
  await expect(page.getByText('4 (30.8%)', { exact: true })).toBeVisible();
});

test('clear the charts when filtered metrics fail to load', async ({
  page,
  problems,
}) => {
  // The request with the latest version filter fails on purpose.
  problems.allow(/^GET \/api\/v2\/metrics\/portfolio\?.*is_latest=true.* 500$/);
  await page.route(`**${V2_METRICS}?*`, (route) =>
    new URL(route.request().url()).searchParams.has('is_latest')
      ? route.fulfill({ status: 500 })
      : route.fulfill({
          json: {
            items: [
              day(Date.UTC(2026, 0, 1), { critical: 7, vulnerabilities: 10 }),
            ],
          },
        }),
  );
  await login(page);
  let loaded = metricsLoaded(page, { teams_any: ['x'] });
  await page.goto('dashboard?teams_any=x');
  await loaded;
  const critical = page.getByText('7 (70%)', { exact: true });
  await expect(critical).toBeVisible();

  loaded = metricsLoaded(page, { teams_any: ['x'], is_latest: ['true'] });
  await addFilter(page, 'Only latest');
  await loaded;
  await expect(critical).toBeHidden();
  await expect(heading(page)).toBeVisible();
  await expect(page.getByRole('button', { name: /^Teams/ })).toContainText('x');

  loaded = page.waitForResponse((res) =>
    V1_METRICS.test(new URL(res.url()).pathname),
  );
  await page.getByRole('button', { name: 'Clear all', exact: true }).click();
  await loaded;
});

test('ignore empty and unknown filters in the URL', async ({ page }) => {
  const filtered = [];
  page.on('request', (req) => {
    if (new URL(req.url()).pathname === V2_METRICS) filtered.push(req.url());
  });
  await login(page);
  const loaded = page.waitForResponse((res) =>
    V1_METRICS.test(new URL(res.url()).pathname),
  );
  await page.goto('dashboard?tags_all=&teams_any=%20&is_latest=false');
  await loaded;
  await expect(heading(page)).toBeVisible();
  expect(filtered).toEqual([]);
});

function heading(page) {
  return page.getByRole('heading', { name: 'Portfolio Vulnerabilities' });
}

async function filterBy(page, label, option) {
  await addFilter(page, label);
  // The opening list sits where pickOption would click to open it.
  await expect(page.getByRole('option').first()).toBeInViewport({ ratio: 1 });
  await pickOption(page, label, option);
}

async function apply(page, params) {
  const loaded = metricsLoaded(page, params);
  await page.getByRole('button', { name: 'Apply', exact: true }).click();
  await loaded;
}

// Resolves once the dashboard loaded filtered metrics with exactly these filters.
function metricsLoaded(page, params) {
  return page.waitForResponse((res) => {
    const url = new URL(res.url());
    if (url.pathname !== V2_METRICS || !url.searchParams.get('days')) {
      return false;
    }
    const filters = ['tags_all', 'teams_any', 'is_latest'];
    return filters.every(
      (name) =>
        url.searchParams.getAll(name).join('\n') ===
        (params[name] ?? []).join('\n'),
    );
  });
}

function day(date, counts) {
  return {
    date,
    projects: 0,
    vulnerable_projects: 0,
    components: 0,
    vulnerable_components: 0,
    critical: 0,
    high: 0,
    medium: 0,
    low: 0,
    unassigned: 0,
    vulnerabilities: 0,
    kev: 0,
    suppressed: 0,
    inherited_risk_score: 0,
    findings_total: 0,
    findings_audited: 0,
    findings_unaudited: 0,
    policy_violations_fail: 0,
    policy_violations_warn: 0,
    policy_violations_info: 0,
    policy_violations_total: 0,
    policy_violations_audited: 0,
    policy_violations_unaudited: 0,
    policy_violations_security_total: 0,
    policy_violations_security_audited: 0,
    policy_violations_security_unaudited: 0,
    policy_violations_license_total: 0,
    policy_violations_license_audited: 0,
    policy_violations_license_unaudited: 0,
    policy_violations_operational_total: 0,
    policy_violations_operational_audited: 0,
    policy_violations_operational_unaudited: 0,
    ...counts,
  };
}
