// Lightweight HTTP client wrapping native fetch (Node 18+) for the Proposal IQ API.
// Adds: Bearer auth, JSON encoding, error handling, debug logging.
const { getConfig } = require('./config');
const { error } = require('./output');

function debug(...args) {
  if (process.env.PROPOSALIQ_DEBUG === '1' || process.argv.includes('--debug')) {
    console.error('[debug]', ...args);
  }
}

async function request(method, pathOrUrl, options = {}) {
  const cfg = getConfig();
  const isAbsolute = /^https?:\/\//i.test(pathOrUrl);
  const url = isAbsolute ? pathOrUrl : cfg.host.replace(/\/+$/, '') + pathOrUrl;
  const headers = {
    Accept: 'application/json',
    ...(options.headers || {}),
  };
  if (cfg.token) headers['Authorization'] = `Bearer ${cfg.token}`;
  let body = options.body;
  if (body && typeof body !== 'string' && !(body instanceof Buffer)) {
    headers['Content-Type'] = headers['Content-Type'] || 'application/json';
    body = JSON.stringify(body);
  }
  debug(method, url, headers, body);
  const resp = await fetch(url, { method, headers, body });
  return resp;
}

async function jsonRequest(method, pathOrUrl, options = {}) {
  const resp = await request(method, pathOrUrl, options);
  let data;
  try {
    data = await resp.json();
  } catch (e) {
    data = null;
  }
  if (!resp.ok) {
    const msg = data?.error || data?.message || resp.statusText;
    if (resp.status === 401) {
      error(
        'Unauthorized. Run `proposaliq login` to set up an API token,\n  or check that your token has not been revoked.'
      );
      process.exit(1);
    }
    error(`HTTP ${resp.status}: ${msg}`);
    if (data) debug(JSON.stringify(data, null, 2));
    process.exit(1);
  }
  return data;
}

async function bufferRequest(method, pathOrUrl, options = {}) {
  const resp = await request(method, pathOrUrl, options);
  if (!resp.ok) {
    let data = null;
    try {
      data = await resp.json();
    } catch (e) {}
    const msg = data?.error || resp.statusText;
    if (resp.status === 401) {
      error(
        'Unauthorized. Run `proposaliq login` to set up an API token,\n  or check that your token has not been revoked.'
      );
      process.exit(1);
    }
    error(`HTTP ${resp.status}: ${msg}`);
    process.exit(1);
  }
  const arr = await resp.arrayBuffer();
  return Buffer.from(arr);
}

async function streamRequest(method, pathOrUrl, options = {}) {
  const resp = await request(method, pathOrUrl, options);
  if (!resp.ok) {
    let data = null;
    try {
      data = await resp.json();
    } catch (e) {}
    const msg = data?.error || resp.statusText;
    if (resp.status === 401) {
      error(
        'Unauthorized. Run `proposaliq login` to set up an API token,\n  or check that your token has not been revoked.'
      );
      process.exit(1);
    }
    error(`HTTP ${resp.status}: ${msg}`);
    process.exit(1);
  }
  return resp;
}

function requireAuth() {
  const cfg = getConfig();
  if (!cfg.token) {
    error('No API token configured. Run `proposaliq login` first.');
    process.exit(1);
  }
  return cfg;
}

module.exports = {
  request,
  jsonRequest,
  bufferRequest,
  streamRequest,
  requireAuth,
};
