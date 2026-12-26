import { readFile } from 'node:fs/promises';

const repository = process.env.GITHUB_REPOSITORY;
const token = process.env.GITHUB_TOKEN;
if (repository !== 'Sanithu-99/oilmart' || !token) throw new Error('Publisher requires the intended repository and workflow token');
const branch = 'market-price-data';
async function api(path, method = 'GET', body) {
  const response = await fetch(`https://api.github.com/repos/${repository}/${path}`, {
    method, headers: { Authorization: `Bearer ${token}`, Accept: 'application/vnd.github+json', 'X-GitHub-Api-Version': '2022-11-28', 'Content-Type': 'application/json' },
    ...(body ? { body: JSON.stringify(body) } : {}), signal: AbortSignal.timeout(20000),
  });
  if (response.status === 404 && method === 'GET') return null;
  if (!response.ok) throw new Error(`Price database publish failed: HTTP ${response.status}`);
  return response.json();
}
const tree = [];
for (const path of ['prices.json', 'comparisons.json', 'observations.json', 'baselines.json', 'status.json']) {
  const content = await readFile(`tmp/market-collected/${path}`, 'utf8');
  JSON.parse(content);
  tree.push({ path, mode: '100644', type: 'blob', content });
}
// This branch stores public market data only; it must never create an app deployment.
tree.push({ path: 'vercel.json', mode: '100644', type: 'blob', content: JSON.stringify({ git: { deploymentEnabled: false } }) + '\n' });
const existing = await api(`git/ref/heads/${branch}`);
const snapshot = await api('git/trees', 'POST', { tree });
const commit = await api('git/commits', 'POST', { message: 'Refresh collected Sri Lankan retailer prices', tree: snapshot.sha, parents: existing ? [existing.object.sha] : [] });
if (existing) await api(`git/refs/heads/${branch}`, 'PATCH', { sha: commit.sha, force: false });
else await api('git/refs', 'POST', { ref: `refs/heads/${branch}`, sha: commit.sha });
console.log(`Published market-price snapshot ${commit.sha}`);
const status = JSON.parse(await readFile('tmp/market-collected/status.json', 'utf8'));
if (!status.observedSources) throw new Error('All sources failed. Empty feed published so comparisons remain hidden.');
