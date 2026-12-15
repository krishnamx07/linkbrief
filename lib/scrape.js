import { Resolver } from 'node:dns/promises';
import http from 'node:http';
import https from 'node:https';
import { isIP } from 'node:net';
import { loadBuffer } from 'cheerio';
import ipaddr from 'ipaddr.js';

const MAX_BYTES = 1_500_000;
const MAX_TEXT = 12_000;
const redirects = new Set([301, 302, 303, 307, 308]);

export class PageError extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
  }
}

export function parseUrl(value, base) {
  let url;
  try {
    if (typeof value !== 'string' || !value.trim() || value.length > 2048) throw new Error();
    url = new URL(value.trim(), base);
  } catch {
    throw new PageError(400, 'Enter a valid webpage URL beginning with https:// or http://.');
  }
  if (!['https:', 'http:'].includes(url.protocol) || url.username || url.password || url.port) {
    throw new PageError(400, 'Use a public HTTP or HTTPS URL on its standard port.');
  }
  const hostname = url.hostname.replace(/\.$/, '');
  if (hostname.startsWith('[') || (!isIP(hostname) && !hostname.includes('.'))) {
    throw new PageError(400, 'Use a public webpage with an IPv4 address.');
  }
  url.hash = '';
  return url;
}

async function resolvePublicAddress(hostname, signal) {
  const resolver = new Resolver({ timeout: 2500, tries: 1 });
  signal.throwIfAborted();
  const cancel = () => resolver.cancel();
  signal.addEventListener('abort', cancel, { once: true });
  let addresses;
  try {
    addresses = isIP(hostname) ? [hostname] : await resolver.resolve4(hostname);
  } finally {
    signal.removeEventListener('abort', cancel);
  }
  if (!addresses.length || addresses.some((address) => ipaddr.parse(address).range() !== 'unicast')) {
    throw new PageError(400, 'Only public webpages can be summarized.');
  }
  return addresses[0];
}

async function fetchPage(url, signal) {
  const address = await resolvePublicAddress(url.hostname, signal);
  const transport = url.protocol === 'https:' ? https : http;
  return new Promise((resolve, reject) => {
    const request = transport.get(url, {
      signal,
      agent: false,
      autoSelectFamily: false,
      lookup: (_host, _options, callback) => callback(null, address, 4),
      headers: { Accept: 'text/html,application/xhtml+xml', 'Accept-Encoding': 'identity', 'User-Agent': 'Linkbrief/1.0' }
    }, async (response) => {
      try {
        if (redirects.has(response.statusCode) && response.headers.location) {
          return resolve({ redirect: response.headers.location });
        }
        if (response.statusCode < 200 || response.statusCode >= 300) {
          throw new PageError(422, 'The website refused the request or the page is unavailable.');
        }
        const contentType = response.headers['content-type'] ?? '';
        if (!/^(text\/html|application\/xhtml\+xml)(?:\s*;|$)/i.test(contentType)) {
          throw new PageError(422, 'This link does not point to an HTML webpage.');
        }
        if (Number(response.headers['content-length']) > MAX_BYTES) {
          throw new PageError(422, 'The webpage is too large to process.');
        }
        let size = 0;
        const chunks = [];
        for await (const chunk of response) {
          size += chunk.length;
          if (size > MAX_BYTES) throw new PageError(422, 'The webpage is too large to process.');
          chunks.push(chunk);
        }
        resolve({ html: Buffer.concat(chunks), contentType });
      } catch (error) {
        reject(error);
      } finally {
        response.destroy();
      }
    });
    request.on('error', reject);
  });
}

export function extractText(html, source, contentType = '') {
  const charset = /charset\s*=\s*["']?([\w-]+)/i.exec(contentType)?.[1];
  const $ = loadBuffer(html, { encoding: { transportLayerEncodingLabel: charset } });
  $('script, style, noscript, template, nav, footer, aside, form, iframe, svg, [hidden], [aria-hidden=true], [role=navigation], [role=banner], [role=contentinfo]').remove();
  const title = ($('h1').first().text().trim() || $('title').first().text().trim() || new URL(source).hostname).slice(0, 180);
  $('br').replaceWith(' ');
  $('p, li, h1, h2, h3, h4, blockquote, div, td, section').append(' ');
  const normalize = (value) => value.replace(/\s+/gu, ' ').trim();
  const article = $('article, main, [role=main]').toArray()
    .map((element) => normalize($(element).text()))
    .reduce((longest, text) => text.length > longest.length ? text : longest, '');
  const text = article.length >= 40 ? article : normalize($('body').text());
  if (text.length < 40) throw new PageError(422, 'There is too little readable text on this page.');
  return { title, source, text: text.slice(0, MAX_TEXT) };
}

export async function scrape(input) {
  const signal = AbortSignal.timeout(10_000);
  let url = input;
  try {
    for (let hop = 0; hop <= 4; hop++) {
      const page = await fetchPage(url, signal);
      if (page.html) return extractText(page.html, url.href, page.contentType);
      url = parseUrl(page.redirect, url);
    }
  } catch (error) {
    if (error instanceof PageError) throw error;
    if (signal.aborted) throw new PageError(504, 'The webpage took too long to respond.');
    throw new PageError(422, 'The webpage could not be reached.');
  }
  throw new PageError(422, 'The webpage redirected too many times.');
}
