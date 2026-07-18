const fs = require('fs');
const path = require('path');
const { bufferRequest, requireAuth } = require('../api');
const output = require('../output');

module.exports = async function exportCommand(args, parseArgs) {
  const { positional, flags } = parseArgs(args);
  const projectId = positional[0];
  if (!projectId) {
    output.error('Usage: proposaliq export <project-id> --format pdf|docx [-o <path>]');
    process.exit(1);
  }
  requireAuth();
  const format = (flags.format || 'pdf').toLowerCase();
  if (!['pdf', 'docx'].includes(format)) {
    output.error('Format must be pdf or docx');
    process.exit(1);
  }
  const outputPath = flags.o || flags.output || `proposal-${projectId}.${format === 'pdf' ? 'pdf' : 'doc'}`;
  output.info(`Generating ${format.toUpperCase()} export… (this can take 10-30 seconds)`);
  const buffer = await bufferRequest('POST', '/api/export', {
    body: { projectId, format },
  });
  fs.writeFileSync(outputPath, buffer);
  output.success(`Exported to ${path.resolve(outputPath)} (${(buffer.length / 1024).toFixed(1)} KB).`);
};
