# Staff AI Engineer Academy — V2

A private multi-user extension of the original 90-day standalone HTML. The original curriculum and seven tabs remain intact. New authenticated views add AI/LLD topics, 12 reference architecture outlines, 15 labs, portfolio, notes, mastery and spaced recall.

## Design decisions
- Flask + SQLite, server-rendered bootstrap and vanilla JavaScript; no database service required.
- Account creation is admin-only using the CLI. Passwords are hashed; session cookies are HttpOnly, Secure by default and SameSite=Lax. CSRF protection, throttled sign-in attempts, and per-user state queries.
- State includes checkmarks, flags, notes, attempts and review dates. Optimistic version checks detect same-account concurrent edits; they do not merge automatically. Separate users have separate rows.
- Notes auto-save while typing. Use Save now and check Saved before leaving. JSON export/import is private to the account. Original standalone browser data does not transfer automatically; export it via the old browser's console if you need migration.
- Content is embedded in HTML/JS and can be read without accessing third-party links after the page is loaded. This is not a full offline PWA: fresh login and persistent saves require connectivity. Export unsaved data if disconnected.
- The repo is public: never commit passwords, .env, backups, user notes or employer-confidential material.
- Extra modules are a starter reference library, not exhaustive solutions. Use them in place of existing blocks, not as extra mandatory daily work. A future iteration can expand full diagrams, scored mocks, adaptive workload, and the capstone.

## Deploy on an existing Lightsail Linux instance

Assumptions: Git, Docker Engine and Docker Compose plugin installed; existing reverse proxy; HTTPS domain or subdomain pointing to your Lightsail static IP. Do not replace your existing proxy config or expose port 8090 publicly. Check memory, disk and unused ports before deploying.

1. SSH into the instance via Lightsail console or SSH. Run:
```bash
git clone --branch staff-ai-prep-v2 --single-branch https://github.com/rishi9504/Data-Structure-and-Algorithms.git staff-ai-academy
cd staff-ai-academy/staff-ai-prep
umask 077
printf 'SECRET_KEY=%s\nCOOKIE_SECURE=1\n' "$(openssl rand -hex 32)" > .env
docker compose up -d --build
docker compose ps
curl -f http://127.0.0.1:8090/healthz
```
If .env already exists, DO NOT regenerate it. Rotating the secret invalidates sessions. Keep it backed up securely. Run commands as the operator with Docker access.

2. Create both accounts. Choose unique usernames and strong passwords (12–256 characters); passwords are prompted and are not checked into the repository.
```bash
docker compose exec prep flask --app app add-user rishi
docker compose exec prep flask --app app add-user friend
```
To change a password: docker compose exec prep flask --app app reset-password USERNAME. Existing signed sessions remain valid until expiry; rotate the secret if sessions must be revoked.

3. Set DNS A record for a subdomain, e.g. prep.YOUR_DOMAIN, to the existing Lightsail static IPv4. Open 80/443 in Lightsail networking firewall. Restrict SSH appropriately, and do not open 8090. Use the existing proxy; for Caddy append a new site block to its config:
```caddyfile
prep.YOUR_DOMAIN {
    reverse_proxy 127.0.0.1:8090
}
```
Replace YOUR_DOMAIN. For a host-installed Caddy validate and reload:
```bash
sudo caddy validate --config /etc/caddy/Caddyfile
sudo systemctl reload caddy
```
Caddy can provision TLS once the hostname resolves and ports are reachable. If using Nginx instead, add a separate server block for the new hostname with proxy_pass http://127.0.0.1:8090; set Host, X-Forwarded-Proto and X-Forwarded-For; obtain a certificate using your existing certbot setup. Ensure exactly one trusted proxy overwrites forwarded headers; app listens only on loopback. If existing proxy is containerized, connect services on a private Docker network instead; localhost inside another container is not the host. Never run Caddy and Nginx on the same host ports.

4. Visit https://prep.YOUR_DOMAIN and verify both accounts. Sign in as one user, save a note, log in as the other (private window), verify note not visible, return to first account on a second device, and verify the note appears. Test two tabs of the same account: conflicting changes must show a conflict, not overwrite.

## Test before public exposure
```bash
docker compose exec prep python -m unittest -v test_app
```
The test uses its own temporary DB and test secret, not production data. It covers authentication, account isolation, CSRF, optimistic version conflicts, escaping and logout. This is not a substitute for end-to-end browser testing.

## Update and backup
```bash
git pull --ff-only origin staff-ai-prep-v2
docker compose up -d --build
docker compose logs --tail=100 prep
```
Never use docker compose down -v unless intentionally deleting the database. Back up the live SQLite database using SQLite's backup API (not a raw copy of a live WAL database):
```bash
umask 077
docker compose exec -T prep python -c 'import sqlite3; a=sqlite3.connect("/data/prep.db"); b=sqlite3.connect("/tmp/prep-backup.db"); a.backup(b); b.close(); a.close()'
docker compose cp prep:/tmp/prep-backup.db "./prep-backup-$(date +%F).db"
docker compose exec -T prep rm -f /tmp/prep-backup.db
chmod 600 prep-backup-*.db
```
Store backups securely off-instance and test restoration. Backups contain personal notes and password hashes; never upload them to GitHub. For a restore, stop app first and replace the DB in the persistent volume with the backup using appropriate ownership; also remove stale WAL/SHM files from the stopped volume.

## Import existing V1 data (optional)
Open the original HTML in its original browser, open DevTools console and run:
```js
const old = localStorage.getItem("staff-prep-90-v1");
if(old){const a=document.createElement("a");a.href=URL.createObjectURL(new Blob([old],{type:"application/json"}));a.download="staff-prep-v1.json";a.click();}
```
Sign into YOUR account in V2 and use Import JSON. It replaces that account's state after confirmation. Legacy flags/notes remain in the original Revision Sheet; new personal notes use the new mastery store. Delete the local export after verifying the migration.

## Revision workflow
1. Read and attempt independently; add personal notes/code to any study item.
2. Select mastery level 0–4. Rate recall: Forgot (1 day), Hard (3), Good (7), Easy (7 or 21 depending on prior independent recall).
3. Due Reviews selects items based on actual attempt date. Repeated LeetCode problems share the slug ID.
4. Use Mastery to identify weak items and My Notes for searchable notes.
5. Keep 150 minutes/day: 55 DSA, 45 design, 35 AI/LLD or lab, 15 behavioral. Rotate supplemental material instead of adding every module to the workload. Consolidate one day per week.
