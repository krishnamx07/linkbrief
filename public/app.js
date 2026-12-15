const form = document.querySelector('#summarize');
const input = document.querySelector('#url');
const submit = document.querySelector('#submit');
const submitLabel = document.querySelector('#submit-label');
const status = document.querySelector('#status');
const error = document.querySelector('#error');
const result = document.querySelector('#result');
const source = document.querySelector('#source');
const summary = document.querySelector('#summary');
const copy = document.querySelector('#copy');
const copyLabel = document.querySelector('#copy-label');
const copyStatus = document.querySelector('#copy-status');
const sample = document.querySelector('#sample');

sample.addEventListener('click', () => {
  input.value = 'https://example.com/';
  input.focus();
});

copy.addEventListener('click', async () => {
  try {
    await navigator.clipboard.writeText(summary.textContent);
    copyLabel.textContent = 'Copied';
    copyStatus.textContent = 'Summary copied to clipboard.';
  } catch {
    copyStatus.textContent = 'Could not copy automatically. Select the summary text to copy it.';
    copyStatus.classList.remove('sr-only');
  }
});

form.addEventListener('submit', async (event) => {
  event.preventDefault();
  if (submit.disabled) return;

  submit.disabled = true;
  sample.disabled = true;
  input.readOnly = true;
  submitLabel.textContent = 'Summarizing…';
  status.textContent = 'Reading the webpage and writing your summary…';
  error.hidden = true;
  result.hidden = true;

  try {
    const response = await fetch('/api/summarize', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ url: input.value.trim() }),
      signal: AbortSignal.timeout(35_000)
    });
    const data = await response.json().catch(() => null);
    if (!response.ok || !data?.summary) {
      throw new Error(data?.error || 'The server could not return a summary. Try again.');
    }
    document.querySelector('#result-heading').textContent = data.title;
    summary.textContent = data.summary;
    source.href = data.source;
    copyLabel.textContent = 'Copy summary';
    copyStatus.textContent = '';
    copyStatus.classList.add('sr-only');
    result.hidden = false;
    status.textContent = 'Summary ready.';
    if (summary.getBoundingClientRect().bottom > window.innerHeight) {
      result.scrollIntoView({ block: 'nearest' });
    }
  } catch (failure) {
    status.textContent = '';
    error.textContent = failure.name === 'TimeoutError' ? 'This request timed out. Try again.' : failure.message;
    error.hidden = false;
  } finally {
    submit.disabled = false;
    sample.disabled = false;
    input.readOnly = false;
    submitLabel.textContent = 'Summarize';
  }
});
