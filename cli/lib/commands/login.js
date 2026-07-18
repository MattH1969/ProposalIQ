const { question } = require('../prompt');
const { setConfig, getConfig, DEFAULT_HOST } = require('../config');
const { request } = require('../api');
const output = require('../output');

module.exports = async function login() {
  const current = getConfig();
  console.log('Configure Proposal IQ CLI');
  console.log('');
  const hostInput = await question(`Host [${current.host || DEFAULT_HOST}]: `);
  const host = (hostInput.trim() || current.host || DEFAULT_HOST).replace(/\/+$/, '');
  const token = (await question('API token (piq_...): ')).trim();
  if (!token) {
    output.error('A token is required.');
    process.exit(1);
  }
  if (!token.startsWith('piq_')) {
    output.warn('Tokens normally start with "piq_". Continuing anyway.');
  }
  setConfig({ host, token });
  // Verify the token
  const verifyResp = await request('GET', '/api/auth/tokens', { headers: {} }).catch(() => null);
  if (verifyResp && verifyResp.ok) {
    output.success('Logged in successfully.');
  } else {
    output.warn(
      'Saved config, but could not verify the token. Run `proposaliq whoami` to debug.'
    );
  }
};
