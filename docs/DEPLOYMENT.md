# Deploying to Cloudflare

The site is one Worker with a Durable Object. Both work on the free Workers plan, within its daily limits.

## Connect the GitHub repository

1. Open the [Cloudflare dashboard](https://dash.cloudflare.com), then **Workers & Pages** and **Create**.
2. Choose **Import a repository**, allow Cloudflare to see this repository, and select it.
3. Use these settings:

   | Setting | Value |
   | --- | --- |
   | Project name | `great-goose-rescue` (must match `name` in `wrangler.jsonc`) |
   | Production branch | the branch you want live |
   | Build command | `npm run build` |
   | Deploy command | `npx wrangler deploy` |
   | Root directory | `/` |

4. Save and deploy. The site answers "not configured yet" until the secrets exist. That is deliberate: it never runs unprotected.
5. In the Worker, open **Settings**, then **Variables and Secrets**. Add `PASSCODE` and `SESSION_SECRET`, both with type **Secret**. See [CONFIGURATION.md](CONFIGURATION.md).
6. Open the `workers.dev` address and log in.

Every push to the production branch now builds and deploys by itself. Secrets are kept between deployments.

## Or deploy from your computer

```bash
npm install
```

```bash
npx wrangler login
```

```bash
npm run deploy
```

```bash
npx wrangler secret put PASSCODE
```

```bash
npx wrangler secret put SESSION_SECRET
```

## Use your own domain

The domain must be on your Cloudflare account.

- In the dashboard: the Worker, **Settings**, **Domains & Routes**, **Add**, **Custom domain**.
- Or in `wrangler.jsonc`: uncomment `routes`, put your domain in, and deploy. This also survives later deployments.

Nothing in the code depends on the address. Cookies, invite links and WebSockets all follow the domain in use. Everyone has to log in once more on the new domain.

## What the configuration sets up

- `assets.run_worker_first: true` sends every request through the Worker, so no game file can be opened without a session.
- `durable_objects` and `migrations` create the `GameRoom` class. Do not edit the `v1` migration after the first deployment; add a new one.
- `ratelimits` slows down passcode guessing to 12 tries a minute per address, at each Cloudflare location.
- WebSockets need no setting on Workers.

## Check a deployment

```bash
BASE_URL=https://your-site.example TEST_PASSCODE=your-passcode npm run test:integration
```

Then open the site on two devices on different networks and create a room.

## If something goes wrong

| Symptom | Cause |
| --- | --- |
| "This site is not configured yet" | A secret is missing. Add both, for the production Worker |
| Everyone was logged out | `PASSCODE` or `SESSION_SECRET` changed. This is how you log everyone out |
| A room disappeared | Rooms are deleted seven days after the last player leaves |
| The build cannot find a Worker with that name | The project name in Cloudflare differs from `name` in `wrangler.jsonc` |
