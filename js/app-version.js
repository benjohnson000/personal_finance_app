// Settings: the most recent commit on GitHub, so you can tell which version of Ledgerly is live.
import { $, escapeHtml } from './utils.js';
import { isScreenVisible } from './navigation.js';
import { onRender } from './render.js';

const repository = 'benjohnson000/personal_finance_app';
const branch = 'main';
// Fetched once per page load, the first time Settings is shown (reload to check again).
let latestCommit = null;

async function fetchLatestCommit() {
  const response = await fetch(`https://api.github.com/repos/${repository}/commits/${branch}`, { headers: { Accept: 'application/vnd.github+json' } });
  if (!response.ok) throw new Error(`GitHub responded ${response.status}`);
  const commit = await response.json();
  return { sha: commit.sha, url: commit.html_url, date: new Date(commit.commit.committer.date) };
}

function showCommit(commit) {
  const date = commit.date.toLocaleDateString('en-CA', { month: 'short', day: 'numeric', year: 'numeric' });
  $('#app-version').innerHTML = `<a href="${escapeHtml(commit.url)}" target="_blank" rel="noopener"><code>${escapeHtml(commit.sha.slice(0, 7))}</code></a> · ${escapeHtml(date)}`;
}

function renderAppVersion() {
  if (!isScreenVisible('settings') || latestCommit) return;
  latestCommit = fetchLatestCommit();
  latestCommit.then(showCommit).catch(error => {
    console.error(error);
    $('#app-version').textContent = "Couldn't check the latest version right now.";
  });
}

export function initAppVersion() {
  onRender(renderAppVersion);
}
