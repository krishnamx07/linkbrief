const form = document.querySelector('#summarize');
const input = document.querySelector('#url');
const submit = document.querySelector('#submit');
const status = document.querySelector('#status');
const error = document.querySelector('#error');
const result = document.querySelector('#result');
const source = document.querySelector('#source');

document.querySelector('#sample').addEventListener('click', () => {
  input.value = 'https://example.com/';
  input.focus();
});

form.addEventListener('submit', async (event) => {
  event.preventDefault();
  if (submit.disabled) return;

  submit.disabled = true;
  submit.textContent = 'Loading…';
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
    document.querySelector('#summary').textContent = data.summary;
    source.href = data.source;
    result.hidden = false;
    status.textContent = 'Summary ready.';
  } catch (failure) {
    status.textContent = '';
    error.textContent = failure.name === 'TimeoutError' ? 'This request timed out. Try again.' : failure.message;
    error.hidden = false;
  } finally {
    submit.disabled = false;
    submit.innerHTML = 'Summarize <span aria-hidden="true">↗</span>';
  }
});
