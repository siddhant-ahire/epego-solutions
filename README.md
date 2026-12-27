# ZEPEGO Solutions

Run from this directory with Node.js 24. Dependencies are already installed on this Mac. For a new machine run `npm ci`, then `npm start`. The launcher can find an installed Node 24 under nvm on this Mac. Use `nvm use 24` before `npm test`.

- Website at http://127.0.0.1:4179/
- Admin at http://127.0.0.1:4179/admin
- Local password is generated on first start in `data/admin-password.txt`. Keep it private. Use a password manager in production.
- In Edit website, change the fields and choose Publish changes. Reload the public page to see updates. The first two services are additional homepage slides. All services are visible by default. Enter Instagram as a username only. The primary number is also the documented WhatsApp number.
- Enquiries stores submissions without emailing anyone. Search, filter and update their status. Refresh for new submissions. Use Overview for 7, 30 or 90 calendar days in India time.
- The main lobby and first four service illustrations are generated. Other photos and the logo are from the supplied marketing materials. Confirm usage rights and contact details before launch.

## Hosting

Use a single Node process with a persistent disk, HTTPS reverse proxy and private origin. Never serve the project directory directly. Only public/ and generated media should be accessible. Set NODE_ENV=production, ADMIN_PASSWORD to a strong random secret of at least 14 characters, DATA_DIR to a persistent private directory and PORT as needed. Bind HOST to 0.0.0.0 only within an isolated hosting network if required. Keep regular protected backups of the SQLite database and media together. Stop the process before copying the entire data directory. Sessions expire in eight hours or on restart.

With Cloudflare, enable visitor location headers and set TRUST_CLOUDFLARE=1 only behind an origin restricted to Cloudflare with incoming geo and connecting IP headers overwritten by the trusted edge. Otherwise locations show Unknown and rate limits apply to the immediate peer. Configure edge rate limiting before public launch. Test with external traffic after deployment.

Analytics uses an anonymous local browser identifier, respects Do Not Track, and retains activity for up to 90 days plus a cleanup interval. Sources are referrer hostnames. Browser and device classification are approximate. Page load time includes the browser load event, not subsequent interactions. Contact clicks do not establish completed calls or messages. No IP is stored in SQLite. Enquiries persist until removed by the operator. Agree on retention and privacy wording with the client before public launch. Unused uploads remain on disk until manually cleaned.

## Backups and recovery

Open Admin → Backups → Download backup before a deployment. The compressed .zepego snapshot contains the published settings, all uploaded WebP files, enquiries with their statuses and stored analytics. Keep it off the server and protect it as private customer data. It is not encrypted. Passwords, sessions, source code, bundled static assets, local exports and hosting configuration are outside the snapshot.

To recover, run this same application with a fresh writable data directory, sign in using the deployment's current admin password and select the file in Backups. Check the preview, select full recovery or website only, and confirm. A full restore replaces enquiries and analytics, including changes after the backup. Download the current state first. Website only keeps those records. Unrelated files are not deleted. Previews expire after ten minutes. The upload limit is 512 MB compressed and 1 GB expanded, subject to host request limits, temporary disk and free volume space.

For the included Railway Dockerfile, keep a persistent volume mounted at /data. The default DATA_DIR is /data/zepego. Download your existing data before changing any mount or variable. Without a persistent volume, files can disappear during redeployment.
