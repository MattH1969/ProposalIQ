// Configuration helper for the Proposal IQ CLI. Stores credentials at
// ~/.proposaliq/config.json with mode 600. Environment variables override
// the file:
//   PROPOSALIQ_TOKEN  - API token (piq_*)
//   PROPOSALIQ_HOST   - base URL (default: https://proposaliq.abacusai.app)
const os = require('os');
const path = require('path');
const fs = require('fs');

const CONFIG_DIR = path.join(os.homedir(), '.proposaliq');
const CONFIG_FILE = path.join(CONFIG_DIR, 'config.json');
const DEFAULT_HOST = 'https://proposaliq.abacusai.app';

function readConfigFile() {
  try {
    const raw = fs.readFileSync(CONFIG_FILE, 'utf8');
    return JSON.parse(raw);
  } catch (e) {
    return {};
  }
}

function writeConfigFile(cfg) {
  if (!fs.existsSync(CONFIG_DIR)) fs.mkdirSync(CONFIG_DIR, { recursive: true, mode: 0o700 });
  fs.writeFileSync(CONFIG_FILE, JSON.stringify(cfg, null, 2), { mode: 0o600 });
}

function getConfig() {
  const file = readConfigFile();
  return {
    host: process.env.PROPOSALIQ_HOST || file.host || DEFAULT_HOST,
    token: process.env.PROPOSALIQ_TOKEN || file.token || null,
    _fromFile: file,
  };
}

function setConfig(updates) {
  const file = readConfigFile();
  const merged = { ...file, ...updates };
  writeConfigFile(merged);
  return merged;
}

function clearConfig() {
  try {
    fs.unlinkSync(CONFIG_FILE);
  } catch (e) {}
}

module.exports = {
  CONFIG_DIR,
  CONFIG_FILE,
  DEFAULT_HOST,
  getConfig,
  setConfig,
  clearConfig,
};
