# ProposalIQ — Self-Host Deployment Guide

This guide walks you through deploying **ProposalIQ** on your own server, served
from a subdomain of your domain (the examples below use
`https://proposaliq.vanguardcs.ca`).

ProposalIQ is a modern web application. Deploying it involves four things: a
**Node.js runtime**, a **PostgreSQL database**, an **S3-compatible bucket** for
file uploads, and an **Abacus.AI API key** that powers the AI features.

---

## 1. Prerequisites

Make sure the following are available on (or reachable from) your server:

| Requirement            | Notes                                                                 |
|------------------------|-----------------------------------------------------------------------|
| **Node.js 18.18+ or 20 LTS** | Required by the framework. Verify with `node -v`.               |
| **Yarn (v1 classic)**  | Package manager. Install with `npm install -g yarn`.                   |
| **PostgreSQL 13+**     | A database the app can connect to (local or managed, e.g. RDS).       |
| **AWS S3 bucket**      | Stores uploaded documents. Any S3-compatible store works.            |
| **Abacus.AI API key**  | Powers requirement extraction, chat, response generation, PDF export. |
| **A reverse proxy**    | nginx / Caddy / Apache to terminate SSL and forward to the app.       |

---

## 2. Unpack & install

```bash
# Unzip the package and enter the folder
unzip proposaliq-deploy.zip
cd proposaliq

# Install dependencies
yarn install
```

---

## 3. Configure environment variables

Copy the template and fill in your real values:

```bash
cp .env.example .env
nano .env      # or your editor of choice
```

Every variable is documented inline in `.env.example`. A quick reference:

| Variable                | Required | Purpose                                                        |
|-------------------------|:--------:|----------------------------------------------------------------|
| `DATABASE_URL`          | Yes      | PostgreSQL connection string.                                  |
| `NEXTAUTH_URL`          | Yes      | Public URL of the app, e.g. `https://proposaliq.vanguardcs.ca`. Must match the domain exactly (https, no trailing slash). |
| `NEXTAUTH_SECRET`       | Yes      | Session-signing secret. Generate with `openssl rand -base64 32`. |
| `AWS_BUCKET_NAME`       | Yes      | S3 bucket for uploads.                                          |
| `AWS_REGION`            | Yes      | S3 bucket region, e.g. `us-east-1`.                            |
| `AWS_FOLDER_PREFIX`     | No       | Optional key prefix inside the bucket.                          |
| `AWS_ACCESS_KEY_ID`     | Yes\*    | S3 access key (\*or use `AWS_PROFILE` / an IAM role instead).   |
| `AWS_SECRET_ACCESS_KEY` | Yes\*    | S3 secret key.                                                 |
| `ABACUSAI_API_KEY`      | Yes      | Powers all AI features + PDF export + password-reset emails.    |
| `NOTIF_ID_PASSWORD_RESET` | No     | Abacus notification ID for reset emails (blank = skip emails).  |
| `WEB_APP_ID`            | No       | Abacus app identifier (optional).                              |

### Generating `NEXTAUTH_SECRET`

```bash
openssl rand -base64 32
```

Paste the output as the value of `NEXTAUTH_SECRET`.

---

## 4. Set up the database

Create the database schema (run from the `proposaliq` folder):

```bash
yarn prisma generate      # generate the database client
yarn prisma db push       # create tables from the schema
```

(Optional) Seed a starter admin account and sample content library items:

```bash
yarn prisma db seed
```

The seed creates an admin login of `john@doe.com` / `johndoe123`.
**Change this password immediately after first login**, or edit
`scripts/seed.ts` before seeding to use your own credentials.

---

## 5. Build & run

```bash
yarn build
yarn start          # starts on port 3000 by default
```

To run on a different port:

```bash
PORT=3000 yarn start
```

Visit `http://localhost:3000` on the server to confirm it is running before
putting it behind your reverse proxy.

---

## 6. Run it as a managed service (recommended)

Keep the app alive across restarts using **pm2** or **systemd**.

### Option A — pm2

```bash
npm install -g pm2
cd /path/to/proposaliq
pm2 start "yarn start" --name proposaliq
pm2 save
pm2 startup      # follow the printed instructions to enable on boot
```

### Option B — systemd

Create `/etc/systemd/system/proposaliq.service`:

```ini
[Unit]
Description=ProposalIQ
After=network.target

[Service]
Type=simple
WorkingDirectory=/path/to/proposaliq
EnvironmentFile=/path/to/proposaliq/.env
ExecStart=/usr/bin/yarn start
Restart=always
User=www-data

[Install]
WantedBy=multi-user.target
```

Then:

```bash
sudo systemctl daemon-reload
sudo systemctl enable --now proposaliq
sudo systemctl status proposaliq
```

---

## 7. Reverse proxy + SSL (nginx example)

Point your `proposaliq.vanguardcs.ca` DNS **A record** at the server, then
configure nginx:

```nginx
server {
    listen 80;
    server_name proposaliq.vanguardcs.ca;
    # Redirect all HTTP to HTTPS
    return 301 https://$host$request_uri;
}

server {
    listen 443 ssl http2;
    server_name proposaliq.vanguardcs.ca;

    # TLS certificate (e.g. from Let's Encrypt / certbot)
    ssl_certificate     /etc/letsencrypt/live/proposaliq.vanguardcs.ca/fullchain.pem;
    ssl_certificate_key /etc/letsencrypt/live/proposaliq.vanguardcs.ca/privkey.pem;

    client_max_body_size 50M;   # allow document uploads

    location / {
        proxy_pass http://localhost:3000;
        proxy_http_version 1.1;
        proxy_set_header Upgrade $http_upgrade;
        proxy_set_header Connection 'upgrade';
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme;
        proxy_cache_bypass $http_upgrade;
    }
}
```

Get a free SSL certificate with certbot:

```bash
sudo certbot --nginx -d proposaliq.vanguardcs.ca
```

---

## 8. S3 bucket setup

Uploaded documents are stored in S3 and read back via presigned URLs. Ensure:

- The IAM user / role behind your credentials has `s3:PutObject`,
  `s3:GetObject`, and `s3:DeleteObject` on the bucket.
- If you serve any **public** files, add a bucket policy allowing public read on
  the `public/` prefix, or keep everything private (the app uses presigned URLs
  for private files by default).
- Add a **CORS** configuration to the bucket so browser uploads succeed:

```json
[
  {
    "AllowedHeaders": ["*"],
    "AllowedMethods": ["PUT", "GET", "POST", "DELETE", "HEAD"],
    "AllowedOrigins": ["https://proposaliq.vanguardcs.ca"],
    "ExposeHeaders": ["ETag"]
  }
]
```

---

## 9. Updating the app later

When you receive an updated package:

```bash
# back up your .env first!
cp .env /tmp/proposaliq.env.bak

# unzip the new version over the folder, restore .env, then:
yarn install
yarn prisma generate
yarn prisma db push
yarn build
pm2 restart proposaliq      # or: sudo systemctl restart proposaliq
```

---

## 10. Troubleshooting

**AI features return an error / "no remaining credits"**
The AI features (requirement extraction, chat, response generation, PDF export)
call Abacus.AI using `ABACUSAI_API_KEY`. If the key is invalid or has no
remaining credits, these features fail. Verify/replenish the key at
`https://apps.abacus.ai/chatllm/admin/api-keys`.

**Login redirects fail / "callback URL mismatch"**
`NEXTAUTH_URL` must exactly match the public URL you use in the browser,
including `https://` and with no trailing slash. Rebuild after changing it.

**Uploads fail in the browser**
Usually a missing S3 CORS rule (see section 8) or wrong bucket/region/credentials.
Check the browser console and server logs.

**Database connection errors**
Confirm `DATABASE_URL` is correct and the database accepts connections from the
server's IP. For managed databases you may need `?sslmode=require`.

**Password-reset emails are not sent**
These rely on the Abacus notification service via `NOTIF_ID_PASSWORD_RESET` and
`ABACUSAI_API_KEY`. If left blank, the reset flow still generates tokens but no
email is delivered.

---

## What's included in this package

- Full application source code (pages, API routes, components, libraries)
- Database schema and seed script (`prisma/`, `scripts/`)
- `package.json` + `yarn.lock` for reproducible installs
- `.env.example` — environment variable template (no secrets)
- This deployment guide

**Not included** (by design): `node_modules/` (run `yarn install`), build output,
and any real secrets/credentials.
