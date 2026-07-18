const { getConfig } = require('../config');
const { jsonRequest } = require('../api');
const output = require('../output');

module.exports = async function whoami() {
  const cfg = getConfig();
  console.log(output.bold('Configuration'));
  console.log('  Host:  ' + cfg.host);
  console.log('  Token: ' + (cfg.token ? cfg.token.substring(0, 8) + '...' + cfg.token.slice(-4) : output.gray('(not set)')));
  if (!cfg.token) {
    output.warn('No token. Run `proposaliq login`.');
    process.exit(1);
  }
  console.log('');
  console.log(output.bold('Active tokens for this account:'));
  const data = await jsonRequest('GET', '/api/auth/tokens');
  for (const t of data.tokens || []) {
    console.log('  - ' + t.name + ' ' + output.gray(`(${t.prefix}, last used ${t.lastUsedAt || 'never'})`));
  }
};
