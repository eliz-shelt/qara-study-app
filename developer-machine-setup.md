# Development machine setup

Steps to prepare a **new computer** for this repo through **`fixes.md` Phase B** (Supabase CLI, local RLS tests). Everything that can live in the repo stays in `.tools` and `node_modules`; see [`.cursor/rules/local-env.mdc`](.cursor/rules/local-env.mdc).

**Platform:** macOS with Apple Silicon or Intel. Colima is the chosen container runtime ([`docs/decisions/002-rls-test-harness.md`](docs/decisions/002-rls-test-harness.md)).

---

## What you install on the machine

| Install                     | Purpose                                                      |
| --------------------------- | ------------------------------------------------------------ |
| **Git**                     | Clone, commit, push                                          |
| **Colima** + **Docker CLI** | Local Supabase stack (`npm run db:start`, `npm run test:db`) |
| **Homebrew** (optional)     | Convenient way to install Colima and Docker on macOS         |

Do **not** install Node, npm, Expo, or the Supabase CLI globally. Use `.tools` and `npm ci` instead.

---

## 1. Clone the repository

```bash
git clone <your-remote-url> qara-study-app
cd qara-study-app
```

Use the same Git host as your team (for example GitHub). CI runs [`.github/workflows/check.yml`](.github/workflows/check.yml) on push and pull requests.

---

## 2. Install Colima and Docker CLI

```bash
brew install colima docker
```

Agents do not run this for you; it is the one allowed machine install outside `.tools`.

### Start Colima with working DNS

On a fresh Colima VM, DNS can break (Docker tries `[::1]:53` and image pulls fail). Start with explicit resolvers the first time and after any `colima delete`:

```bash
colima stop
colima start --dns 8.8.8.8 --dns 1.1.1.1 --dns <your-router-dns>
```

Find your router DNS on macOS with `scutil --dns` (often something like `192.168.1.1`). Colima saves `network.dns` in `~/.colima/default/colima.yaml`.

### Point the Docker CLI at Colima

After `colima start`, use the Colima Docker context:

```bash
docker context use colima
docker ps
```

You should see an empty table, not “cannot connect to docker.sock”.

If `docker ps` still fails, set this in `~/.zshrc` and open a new terminal:

```bash
export DOCKER_HOST="unix://${HOME}/.colima/default/docker.sock"
```

### Verify DNS inside the VM

```bash
docker pull alpine:latest
colima ssh -- cat /etc/resolv.conf
```

`/etc/resolv.conf` should be a real file or valid symlink with nameservers, not a dead link to systemd-resolved.

---

## 3. Project-local Node and dependencies

From the repo root:

```bash
.tools/setup-node.sh
source .tools/activate.sh
npm ci
```

- Node version comes from [`.node-version`](.node-version) (same as CI).
- Run `source .tools/activate.sh` in **every new shell** before `npm`, `npx`, or Expo commands.

Git hooks install automatically via the `prepare` script (`lefthook install`). Do not use `git commit --no-verify`.

---

## 4. Hosted Supabase project (`plan.md` 0.3)

1. Create **one** Supabase project (Free tier is fine).
2. In the dashboard, turn **email confirmation off** for development.
3. Copy **Project URL** and **anon (public) key** into `.env.local` (create the file; it is gitignored):

```bash
cp .env.example .env.local
# Edit .env.local — only these two belong in the client:
# EXPO_PUBLIC_SUPABASE_URL=
# EXPO_PUBLIC_SUPABASE_ANON_KEY=
```

Never put the service role key, database password, ESV key, or Resend key in the app or in git. See [`.cursor/rules/secrets.mdc`](.cursor/rules/secrets.mdc).

---

## 5. Link the Supabase CLI (`fixes.md` step 9)

With `.tools/activate.sh` sourced:

```bash
npx supabase login
npx supabase link --project-ref <your-project-ref>
```

Enter the **database password** in your terminal when prompted. Do not paste passwords or access tokens into chat or commit them.

Verify:

```bash
npx supabase --version
npm run db:types
npx supabase migration list
```

Local and remote migration lists should match.

---

## 6. Local database stack (RLS tests)

When Colima is running and Docker works:

```bash
source .tools/activate.sh
npm run db:start
```

First run downloads many container images; it can take several minutes.

After changing [`supabase/seed.sql`](supabase/seed.sql) (pgTAP and test helpers for local only):

```bash
npx supabase db reset
```

Verify the stack:

```bash
npx supabase status
npm run test:db
```

Postgres listens on **127.0.0.1:54322** when the stack is up. `ECONNREFUSED` on that port means `db:start` did not succeed or Colima/Docker is not connected.

Stop the stack when you are done:

```bash
npm run db:stop
```

---

## 7. Full check (same as pre-commit and CI)

With Colima running, local Supabase started, and `.env.local` present for app tests:

```bash
source .tools/activate.sh
npm run check
```

`check` runs lint, format, typecheck, Jest, secret scan, and **`test:db`**. Pre-commit runs the same command via lefthook.

CI runs `npx supabase start` before `npm run check`; locally you use `npm run db:start` (equivalent).

---

## 8. Run the app (smoke)

```bash
source .tools/activate.sh
npm run web
```

Other targets: `npm start`, `npm run ios`, `npm run android` (Expo Go / simulators as needed later in `plan.md`).

---

## Daily workflow cheat sheet

```text
colima start                    # if not already running
docker context use colima       # if docker ps fails
source .tools/activate.sh
npm run db:start                # before test:db or npm run check
npm run check                   # or commit (lefthook runs check)
npm run db:stop                 # optional when finished
```

---

## Troubleshooting

| Symptom                                                      | Likely cause                | What to do                                                                   |
| ------------------------------------------------------------ | --------------------------- | ---------------------------------------------------------------------------- |
| `lookup … on [::1]:53: connection refused` during `db:start` | Broken DNS in Colima VM     | `colima stop` then `colima start --dns 8.8.8.8 --dns 1.1.1.1 --dns <router>` |
| `ECONNREFUSED 127.0.0.1:54322`                               | Local Postgres not running  | Fix Docker, then `npm run db:start`                                          |
| `cannot connect to docker.sock`                              | Docker CLI not using Colima | `docker context use colima` or set `DOCKER_HOST` to Colima socket            |
| `Node is not installed in this repo`                         | `.tools/node` missing       | `.tools/setup-node.sh`                                                       |
| Pre-commit fails on `test:db`                                | Stack not up                | `colima start` + `npm run db:start`                                          |
| `colima start` fails right after `colima stop`               | Lima socket race            | Run `colima start` again                                                     |

---

## Not in scope yet (later `plan.md` / `fixes.md`)

These are **human** steps later; you do not need them to finish Phase B through step 10:

- Resend account and API key in Supabase secrets (`plan.md` 3.4)
- ESV API key in Supabase function secrets (`plan.md` 4.5), after Crossway approves it
- Preview deploy host (Vercel or EAS Hosting)
- Test users in the UI (`plan.md` 2.4)
- Expo Go on a physical device for session persistence checks

---

## References

- Container exception and `.tools` policy: [`.cursor/rules/local-env.mdc`](.cursor/rules/local-env.mdc)
- RLS local testing decision: [`docs/decisions/002-rls-test-harness.md`](docs/decisions/002-rls-test-harness.md)
- Executable fix list: [`fixes.md`](fixes.md) (Phase A–B through step 10)
- Product build list: [`plan.md`](plan.md)
