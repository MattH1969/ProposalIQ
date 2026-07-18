const { clearConfig } = require('../config');
const output = require('../output');

module.exports = async function logout() {
  clearConfig();
  output.success('Logged out. Stored credentials removed.');
};
