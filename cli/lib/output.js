// Pretty terminal output utilities. ANSI colors only when stdout is a TTY.
const useColor = process.stdout.isTTY && !process.env.NO_COLOR;
const c = (code, str) => (useColor ? `\x1b[${code}m${str}\x1b[0m` : str);
const dim = (s) => c('2', s);
const bold = (s) => c('1', s);
const red = (s) => c('31', s);
const green = (s) => c('32', s);
const yellow = (s) => c('33', s);
const blue = (s) => c('34', s);
const cyan = (s) => c('36', s);
const gray = (s) => c('90', s);

function error(msg) {
  console.error(red('✗ ') + msg);
}

function success(msg) {
  console.log(green('✓ ') + msg);
}

function info(msg) {
  console.log(blue('ℹ ') + msg);
}

function warn(msg) {
  console.error(yellow('! ') + msg);
}

function printJson(data) {
  console.log(JSON.stringify(data, null, 2));
}

function truncate(s, max = 60) {
  if (!s) return '';
  s = String(s).replace(/\s+/g, ' ').trim();
  if (s.length <= max) return s;
  return s.substring(0, max - 1) + '…';
}

// Render a list of objects as a simple aligned table.
function printTable(rows, columns) {
  if (!rows || rows.length === 0) {
    console.log(dim('  (no results)'));
    return;
  }
  const widths = columns.map((col) => {
    const headerW = col.label.length;
    const dataW = rows.reduce((m, r) => {
      const v = col.value(r) ?? '';
      return Math.max(m, String(v).length);
    }, 0);
    return Math.min(Math.max(headerW, dataW), col.maxWidth || 60);
  });
  const header = columns.map((col, i) => bold(col.label.padEnd(widths[i]))).join('  ');
  console.log(header);
  console.log(gray(widths.map((w) => '─'.repeat(w)).join('  ')));
  for (const row of rows) {
    const line = columns
      .map((col, i) => {
        let v = col.value(row);
        if (v === null || v === undefined) v = '';
        v = truncate(String(v), widths[i]);
        return col.formatter ? col.formatter(v, row) : v.padEnd(widths[i]);
      })
      .join('  ');
    console.log(line);
  }
}

function formatStatus(status) {
  if (!status) return '';
  const s = String(status);
  if (s === 'completed') return green(s);
  if (s === 'in_progress') return yellow(s);
  if (s === 'draft' || s === 'not_started') return gray(s);
  return s;
}

function formatDate(iso) {
  if (!iso) return '';
  try {
    return new Date(iso).toISOString().substring(0, 10);
  } catch {
    return String(iso);
  }
}

module.exports = {
  error,
  success,
  info,
  warn,
  printJson,
  printTable,
  truncate,
  formatStatus,
  formatDate,
  bold,
  dim,
  cyan,
  gray,
  yellow,
  green,
  red,
  blue,
};
