# Linkbrief

Linkbrief takes a public webpage URL, extracts readable HTML text, and generates a short AI summary using Groq's free tier. The browser frontend and Express API run on the same origin.

[Open the Vercel deployment](https://linkbrief-mauve.vercel.app/).

## Run locally

1. Install [Node.js 24](https://nodejs.org/) and open a terminal in the repository root.
2. Run `npm ci` to install the dependencies.
3. Get a key in [GroqCloud → API Keys](https://console.groq.com/keys) using a Free-plan account.
4. Create `.env` **in the repository root**, next to `package.json`. Copy `.env.example` and replace the empty value with your key.

   ```dotenv
   GROQ_API_KEY=your_groq_api_key
   ```

5. Run `npm start`. It starts both the frontend and the API. Open [http://127.0.0.1:3000](http://127.0.0.1:3000), paste a public URL, and select **Summarize**. The example button fills in https://example.com/.

## API

Send `POST /api/summarize` with `Content-Type: application/json` and a body such as `{"url":"https://example.com/"}`. A successful response contains `title`, `source`, and `summary`. Error responses contain an `error` message.

## Deploy on Vercel

1. Import the repository as a new project with the **Express** preset and the repository root as the root directory.
2. Add `GROQ_API_KEY` under **Settings → Environment Variables** for **Production**. Use a Groq Free-plan key. The local `.env` is ignored by Git.
3. Deploy or redeploy, then use the production URL to submit the example webpage.

## Supported pages

Linkbrief reads the HTML response directly. It supports publicly reachable IPv4 sites over HTTP or HTTPS on standard ports and follows up to four redirects. Sites that require sign-in, block automated requests, or render their text with JavaScript may fail. The scraper reads up to 1.5 MB of HTML and sends up to 12,000 characters of extracted text to Groq. The default model is `openai/gpt-oss-20b` served by Groq. An optional `GROQ_MODEL` value overrides it. [Groq free-tier limits](https://console.groq.com/docs/rate-limits)
