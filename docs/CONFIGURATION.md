# Configuration

## Secrets

None of these values belong in this repository, in `wrangler.jsonc` or in a chat message. Set them as Cloudflare **secrets**, not plain variables.

| Name | Required | What it is |
| --- | --- | --- |
| `PASSCODE` | yes | The word players type on the password screen |
| `SESSION_SECRET` | yes | A long random value that signs session cookies. Players never see it |
| `ADMIN_PASSCODE` | no | The second password that turns on admin mode. Without it, admin mode does not exist |

Make a session secret with:

```bash
openssl rand -base64 48
```

If `PASSCODE` or `SESSION_SECRET` is missing the site refuses every request instead of running unprotected. Changing either one logs everyone out. Changing `ADMIN_PASSCODE` logs out admins only.

For local development the same names go in `.dev.vars`, which Git ignores. `.dev.vars.example` is the template.

## Bindings, set in `wrangler.jsonc`

| Name | Type | Purpose |
| --- | --- | --- |
| `ASSETS` | Static assets | The built frontend in `dist/` |
| `ROOMS` | Durable Object `GameRoom` | One game room each |
| `LOGIN_LIMIT` | Rate limit | Slows down passcode guessing |

## Security notes

- The passcode is checked only in the Worker. The browser never receives it, and it is not in the built files.
- The session cookie is signed, lasts seven days, and is `HttpOnly`, `Secure` and `SameSite=Lax`.
- `Lax` rather than `Strict` so that opening an invite link from a chat app does not ask for the passcode again.
- Every route needs a session except the password screen and its art in `/login/`. That includes the JavaScript, room creation and WebSockets.
- Players can only send button presses. Positions, damage, health and scores are decided by the server.
- Admin powers are part of the signed session and are checked by the server on every use. Editing the page or sending hand-made messages does not unlock them.
- A short passcode keeps out strangers, not a determined attacker. For stronger protection, use a longer one.

## Tests

| Name | Purpose |
| --- | --- |
| `BASE_URL` | Run the integration tests against a deployed site instead of a local one |
| `TEST_PASSCODE` | The passcode of that site |
| `TEST_ADMIN_PASSCODE` | Its admin password, to include the admin tests |
