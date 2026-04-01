const runButton = document.getElementById('runAutofill');
const statusEl = document.getElementById('status');
const detailsEl = document.getElementById('details');
const openOptionsButton = document.getElementById('openOptions');

const fields = {
  filled: document.getElementById('filledCount'),
  skipped: document.getElementById('skippedCount'),
  unknown: document.getElementById('unknownCount'),
  errors: document.getElementById('errorCount')
};

openOptionsButton.addEventListener('click', () => chrome.runtime.openOptionsPage());
runButton.addEventListener('click', runAutofill);

document.addEventListener('DOMContentLoaded', loadState);

async function loadState() {
  const state = await chrome.runtime.sendMessage({ type: 'GET_STATE' });
  renderSummary(state?.lastRun || null);
}

async function runAutofill() {
  setBusy(true, 'Running autofill...');
  const response = await chrome.runtime.sendMessage({ type: 'RUN_AUTOFILL' });

  if (!response?.ok) {
    setBusy(false, response?.error || 'Autofill failed.');
    return;
  }

  renderSummary(response.summary);
  setBusy(false, 'Done.');
}

function renderSummary(summary) {
  if (!summary) {
    detailsEl.textContent = 'No run yet.';
    for (const el of Object.values(fields)) el.textContent = '0';
    return;
  }

  fields.filled.textContent = String(summary.filled?.length || 0);
  fields.skipped.textContent = String(summary.skipped?.length || 0);
  fields.unknown.textContent = String(summary.unknown?.length || 0);
  fields.errors.textContent = String(summary.errors?.length || 0);

  detailsEl.textContent = JSON.stringify({
    pageTitle: summary.pageTitle,
    url: summary.url,
    totalFields: summary.totalFields,
    unknown: summary.unknown?.slice(0, 8),
    errors: summary.errors?.slice(0, 8)
  }, null, 2);
}

function setBusy(isBusy, message) {
  runButton.disabled = isBusy;
  statusEl.textContent = message;
}
