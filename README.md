# Tutor dashboard

A German-language dashboard for one tutor and a few students: lesson logs, topic ratings, help requests with photos, exam dates and payment status. Students open a private link and enter a PIN. The tutor signs in with a passkey.

Built as a Cloudflare Worker (Hono API, D1, R2) with a React app.

**It currently runs locally only.** It has not been deployed.

## Run it

```sh
pnpm install
pnpm dev        # creates .dev.vars, applies migrations, serves http://localhost:5173
pnpm db:seed    # optional: three invented students
```

The setup code for the first passkey is the `SETUP_CODE` line in `.dev.vars`.

## Check it

```sh
pnpm typecheck
pnpm lint
pnpm test
pnpm test:e2e
```

## License

[GNU Affero General Public License v3.0](LICENSE) (`AGPL-3.0-only`).
