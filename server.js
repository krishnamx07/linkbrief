import express from 'express';
import { fileURLToPath } from 'node:url';
import { scrape, parseUrl, PageError } from './lib/scrape.js';
import { summarize } from './lib/ai.js';

const app = express();
app.disable('x-powered-by');
app.use(express.static(fileURLToPath(new URL('./public/', import.meta.url))));

app.post('/api/summarize', express.json({ limit: '4kb' }), async (req, res) => {
  res.set('Cache-Control', 'no-store');
  try {
    const url = parseUrl(req.body?.url);
    if (!process.env.GROQ_API_KEY) {
      return res.status(503).json({ error: 'Summarization is unavailable until the server has a Groq API key.' });
    }
    const page = await scrape(url);
    const summary = await summarize(page);
    res.json({ title: page.title, source: page.source, summary });
  } catch (error) {
    const known = error instanceof PageError;
    res.status(known ? error.status : 502).json({
      error: known ? error.message : 'Something went wrong while summarizing this page.'
    });
  }
});

app.use((error, req, res, next) => {
  if (res.headersSent) return next(error);
  if (error.status === 413) return res.status(413).json({ error: 'The request is too large.' });
  if (error.status === 400) return res.status(400).json({ error: 'Send a valid JSON body with a URL.' });
  res.status(500).json({ error: 'The server could not process the request.' });
});

export default app;
