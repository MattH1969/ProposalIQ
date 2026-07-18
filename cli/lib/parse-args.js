// Tiny argument parser. We avoid external deps to keep the CLI a single,
// dependency-free package that runs on any Node 18+.
//
//   parseArgs(argv) returns { positional: [...], flags: { foo: 'bar', json: true } }
// Recognized syntaxes:
//   --flag           => flags.flag = true
//   --flag=value     => flags.flag = value
//   --flag value     => flags.flag = value (if value doesn't start with --)
//   -x value         => flags.x = value
//   <other>          => positional.push(...)
function parseArgs(argv) {
  const positional = [];
  const flags = {};
  let i = 0;
  while (i < argv.length) {
    const a = argv[i];
    if (a.startsWith('--')) {
      const eq = a.indexOf('=');
      if (eq >= 0) {
        flags[a.substring(2, eq)] = a.substring(eq + 1);
        i++;
      } else {
        const name = a.substring(2);
        const next = argv[i + 1];
        if (next === undefined || next.startsWith('-')) {
          flags[name] = true;
          i++;
        } else {
          flags[name] = next;
          i += 2;
        }
      }
    } else if (a.startsWith('-') && a.length > 1) {
      const name = a.substring(1);
      const next = argv[i + 1];
      if (next === undefined || next.startsWith('-')) {
        flags[name] = true;
        i++;
      } else {
        flags[name] = next;
        i += 2;
      }
    } else {
      positional.push(a);
      i++;
    }
  }
  return { positional, flags };
}

module.exports = { parseArgs };
