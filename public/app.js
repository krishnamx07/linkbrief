const form = document.querySelector('#summarize');
const input = document.querySelector('#url');
const submit = document.querySelector('#submit');
const status = document.querySelector('#status');
const error = document.querySelector('#error');
const art = document.querySelector('#art');
const result = document.querySelector('#result');
const heading = document.querySelector('#result-heading');
const source = document.querySelector('#source');
const sourceHost = document.querySelector('#source-host');
const summary = document.querySelector('#summary');
const copy = document.querySelector('#copy');
const copyLabel = document.querySelector('#copy-label');
const copyStatus = document.querySelector('#copy-status');
const sample = document.querySelector('#sample');

sample.addEventListener('click', () => {
  input.value = 'https://example.com/';
  error.hidden = true;
  input.focus();
});

copy.addEventListener('click', async () => {
  try {
    await navigator.clipboard.writeText(summary.textContent);
    copyLabel.textContent = 'Copied';
    copyStatus.classList.add('sr-only');
    copyStatus.textContent = 'Summary copied to clipboard.';
  } catch {
    copyStatus.textContent = 'Could not copy automatically. Select the summary text to copy it.';
    copyStatus.classList.remove('sr-only');
  }
});

form.addEventListener('submit', async (event) => {
  event.preventDefault();
  if (submit.disabled) return;

  const submittedFromButton = document.activeElement === submit;
  submit.disabled = true;
  sample.disabled = true;
  input.readOnly = true;
  status.textContent = 'Reading the webpage and writing your summary…';
  error.hidden = true;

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
    const sourceUrl = new URL(data.source);
    heading.textContent = data.title;
    summary.textContent = data.summary;
    source.href = sourceUrl.href;
    sourceHost.textContent = sourceUrl.hostname;
    source.setAttribute('aria-label', `Open source page on ${sourceUrl.hostname}`);
    copyLabel.textContent = 'Copy summary';
    copyStatus.textContent = '';
    copyStatus.classList.add('sr-only');
    art.hidden = true;
    result.hidden = false;
    heading.focus();
  } catch (failure) {
    error.textContent = failure.name === 'TimeoutError' ? 'This request timed out. Try again.' : failure.message;
    error.hidden = false;
  } finally {
    submit.disabled = false;
    sample.disabled = false;
    input.readOnly = false;
    status.textContent = '';
    if (!error.hidden && submittedFromButton && document.activeElement === document.body) {
      submit.focus();
    }
  }
});
