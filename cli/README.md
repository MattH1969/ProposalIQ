# Proposal IQ CLI

A command-line interface for the [Proposal IQ](https://proposaliq.abacusai.app) platform. Manage your RFP projects, requirements, content library, and AI-driven response generation — all from your terminal.

No external dependencies. Pure Node.js (≥18). Drop in and run.

## Installation

### Option 1: Local install (recommended)

1. Download `proposaliq-cli.tgz` from your Proposal IQ instance → **CLI** tab.
2. Extract:
   ```bash
   tar -xzf proposaliq-cli.tgz
   cd proposaliq-cli
   ```
3. Make the binary executable and link globally:
   ```bash
   chmod +x bin/proposaliq.js
   npm install -g .
   ```
   (Or run directly without installing: `./bin/proposaliq.js <command>`)

### Option 2: Run without installing

From the extracted directory:
```bash
node bin/proposaliq.js <command>
```

## Setup

First, create an API token in the web app:

1. Open https://proposaliq.abacusai.app and log in.
2. Go to **CLI** → **Manage API Tokens**.
3. Click **Generate Token** and copy it (you'll only see it once).

Then configure the CLI:
```bash
proposaliq login
# Paste your token when prompted
```

Your token is stored securely at `~/.proposaliq/config.json` (mode 600).

You can also set it via environment variables:
```bash
export PROPOSALIQ_TOKEN=piq_xxx
export PROPOSALIQ_HOST=https://proposaliq.abacusai.app   # optional, defaults to this
```

## Commands

### Account
```bash
proposaliq login                       # interactively configure token + host
proposaliq logout                      # remove stored credentials
proposaliq whoami                      # show current user / config
```

### Projects
```bash
proposaliq projects list               # list all your projects
proposaliq projects list --status in_progress
proposaliq projects list --search Acme
proposaliq projects show <id>          # full project details
proposaliq projects create --name "Q1 RFP" --client "Acme Corp" --description "..."
proposaliq projects update <id> --status completed
proposaliq projects delete <id>
```

### Requirements
```bash
proposaliq requirements list <project-id>
proposaliq requirements list <project-id> --status not_started --priority high
proposaliq requirements show <requirement-id>
```

### Responses
```bash
proposaliq response generate <requirement-id> --tone formal
proposaliq response save <requirement-id> --content "..." --tone technical
```

### Content Library
```bash
proposaliq library list
proposaliq library list --category Security
proposaliq library show <id>
proposaliq library create --title "…" --content "…" --category Security --tags "compliance,iso"
proposaliq library delete <id>
```

### Chat (NLP)
```bash
proposaliq chat                                # interactive REPL
proposaliq chat "Summarize my open requirements"
proposaliq chat "Find content library items about security"
```

### Export
```bash
proposaliq export <project-id> --format pdf -o proposal.pdf
proposaliq export <project-id> --format docx -o proposal.doc
```

### Output formats

All list/show commands support `--json` for machine-readable output:
```bash
proposaliq projects list --json | jq '.[] | .name'
```

## Examples

```bash
# Find open security requirements across all projects
proposaliq projects list --json | jq -r '.[].id' | \
  xargs -I {} proposaliq requirements list {} --status not_started --json

# Batch-generate drafts for an entire project
for id in $(proposaliq requirements list <project> --status not_started --json | jq -r '.requirements[].id'); do
  proposaliq response generate $id --tone formal
done

# Quick chat
proposaliq chat "Which projects have deadlines in the next 14 days?"
```

## Configuration file

`~/.proposaliq/config.json`:
```json
{
  "host": "https://proposaliq.abacusai.app",
  "token": "piq_xxx"
}
```

## Troubleshooting

- **401 Unauthorized**: Your token is missing, invalid, or revoked. Run `proposaliq login` again.
- **ECONNREFUSED / network error**: Check that `PROPOSALIQ_HOST` (or your config) points to a reachable URL.
- Run any command with `--debug` to see HTTP details.

## License

MIT
