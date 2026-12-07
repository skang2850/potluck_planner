# potluck_planner

React frontend, Express backend, PostgreSQL database accessed through Prisma.

| Layer    | Tech                         | Location                 |
| -------- | ---------------------------- | ------------------------ |
| Frontend | React + Vite + TypeScript    | `client/`                |
| Backend  | Express 5 + TypeScript       | `server/`                |
| Shared   | Zod schemas + response types | `shared/`                |
| Database | PostgreSQL 17 (Docker)       | `docker-compose.yml`     |
| ORM      | Prisma 7                     | `server/prisma/`         |
| Auth     | Firebase Authentication      | `server/src/firebase.ts` |
| Tests    | Vitest                       | `server/test/`           |
| Format   | Prettier                     | `.prettierrc`            |

This is an npm workspaces monorepo: a single `npm install` at the root installs dependencies for `client`, `server` and `shared`. **Always run npm commands from the repo root.**

## Project structure

```
potluck_planner/
├── client/                    # React app (Vite)
├── shared/
│   └── src/index.ts           # request schemas + response types, used by client and server
├── server/
│   ├── prisma/
│   │   ├── schema.prisma      # database models (the source of truth for enums too)
│   │   ├── migrations/        # committed SQL migrations
│   │   └── seed.ts            # local test data
│   ├── prisma.config.ts       # Prisma CLI config (reads DATABASE_URL)
│   ├── .env.example           # template for server/.env
│   ├── test/                  # Vitest tests
│   └── src/
│       ├── index.ts           # Express app: mounts routers, error handler
│       ├── db.ts              # shared Prisma client instance
│       ├── firebase.ts        # Firebase Admin (verifies sign-in tokens)
│       ├── middleware/        # auth.ts (who is calling), event.ts (members, hosts, owners)
│       ├── routes/            # one router per resource
│       ├── serializers.ts     # database rows → response types
│       ├── hooks/             # dietary notification hooks, called after writes
│       ├── dietary/           # dietary conflict logic
│       └── generated/         # generated Prisma client (gitignored)
├── docker-compose.yml         # local Postgres
├── .prettierrc
└── package.json               # workspaces + root scripts
```

## Prerequisites

- **Node.js 22.12+** (24 LTS recommended): check with `node -v`
- **Docker Desktop**, installed and running: check with `docker ps`
- **Git**

---

## First-time setup

Run every command from the repo root.

### 1. Clone the repo

```bash
git clone <repo-url>
cd potluck_planner
```

### 2. Create the server environment file

```bash
cp server/.env.example server/.env
```

Then edit `server/.env`:

- **`FIREBASE_SERVICE_ACCOUNT`** (required; the server won't start without it). Get the JSON key from a teammate, or generate one in the Firebase console under Project settings → Service accounts → Generate new private key. Paste the whole JSON on one line, inside single quotes.
- **`DEV_AUTH_BYPASS=true`** (optional, recommended locally). Lets you call the API with curl or Postman without a Firebase token. See [Calling the API locally](#calling-the-api-locally).

The default `DATABASE_URL` already matches the Docker database. `.env` is gitignored; never commit it.

> Do this before `npm install`. Installing runs `prisma generate`, which reads `DATABASE_URL`.

### 3. Start the database

Make sure Docker Desktop is running, then:

```bash
docker compose up -d
```

Postgres runs in the background on port 5432, and data persists across restarts. Confirm it's up with `docker compose ps`; the `db` service should show `running`.

### 4. Install dependencies

```bash
npm install
```

### 5. Create the database tables and test data

```bash
(cd server && npx prisma migrate dev && npx prisma generate && npx prisma db seed)
```

This applies every migration in `server/prisma/migrations/` to your local database, generates the typed Prisma client, and fills the database with test data. (Prisma commands must run from `server/`; the parentheses keep your terminal at the repo root afterward.)

The seed creates users `seed-alice`, `seed-bob`, `seed-carol` and `seed-dan`, and a "Friendsgiving" event (invite code `TESTCODE`) hosted by Alice. Re-running the seed **wipes all local data** first.

### 6. Start the app

```bash
npm run dev
```

This starts both dev servers in one terminal. Check that everything is connected:

- http://localhost:5173: the React app
- http://localhost:3000/api/health should return `{"ok":true}` (Express is running)
- with `DEV_AUTH_BYPASS=true`, `curl localhost:3000/api/me -H "X-Dev-Uid: seed-alice"` should return Alice's user row (Express can query the database)

Press `Ctrl+C` to stop both servers.

---

## Running the app day to day

```bash
docker compose up -d   # start the database if it isn't running
npm run dev            # start frontend + backend
```

Open http://localhost:5173. The frontend calls the backend at `/api/...`, and Vite forwards those requests to port 3000, so no URLs or CORS setup are needed locally.

### After pulling changes

```bash
npm install                                                  # if package.json or package-lock.json changed
(cd server && npx prisma migrate dev && npx prisma generate) # if server/prisma changed
```

### Stopping the database

```bash
docker compose down      # stops Postgres, keeps your data
docker compose down -v   # stops Postgres and DELETES all local data
```

---

## Changing the database schema

1. Pull the latest changes first, so your migration builds on everyone else's.
2. Edit `server/prisma/schema.prisma`.
3. Create a migration, apply it, and regenerate the client:

   ```bash
   (cd server && npx prisma migrate dev --name describe-your-change && npx prisma generate)
   ```

   If the change needs SQL that Prisma can't express (a trigger, a `CHECK` constraint, enabling a Postgres extension), add `--create-only`, edit the generated `migration.sql`, then run `npx prisma migrate dev` again to apply it.

4. Commit `schema.prisma` **and** the new folder in `server/prisma/migrations/`.

Never edit or delete a migration that has already been pushed; teammates' databases have already applied it. Make a new migration instead.

To browse local data in a GUI:

```bash
(cd server && npx prisma studio)
```

---

## API

All routes are under `/api` and need a signed-in user (a Firebase ID token in `Authorization: Bearer <token>`), except where noted. Request bodies are validated with the schemas in `shared/src/index.ts`, and responses use its types, so the client can import both.

| Method   | Path                                 | Who can call              | Notes                                           |
| -------- | ------------------------------------ | ------------------------- | ----------------------------------------------- |
| `GET`    | `/api/health`                        | Anyone                    | No sign-in needed                               |
| `GET`    | `/api/me`                            | Signed-in user            | The user row is created on their first request  |
| `GET`    | `/api/me/restrictions`               | Signed-in user            |                                                 |
| `PUT`    | `/api/me/restrictions`               | Signed-in user            | Replaces the whole list                         |
| `GET`    | `/api/events`                        | Signed-in user            | Events I belong to; cancelled events are hidden |
| `POST`   | `/api/events`                        | Signed-in user            | The creator becomes the host                    |
| `GET`    | `/api/events/:eventId`               | Members                   | Event, members, categories and their claims     |
| `PATCH`  | `/api/events/:eventId`               | Host                      | Name, description, location, start time         |
| `DELETE` | `/api/events/:eventId`               | Host                      | **Cancels** the event; the data is kept         |
| `POST`   | `/api/events/:eventId/categories`    | Host                      |                                                 |
| `PATCH`  | `/api/categories/:categoryId`        | Host                      | Rename or change the target count               |
| `DELETE` | `/api/categories/:categoryId`        | Host                      | Also deletes the category's claims              |
| `POST`   | `/api/categories/:categoryId/claims` | Members                   | A category may go over its target               |
| `PATCH`  | `/api/claims/:claimId`               | Claim owner or host       |                                                 |
| `DELETE` | `/api/claims/:claimId`               | Claim owner or host       |                                                 |
| `GET`    | `/api/invites/:code`                 | Anyone (sign-in optional) | Preview; `myRole` is `null` if not a member     |
| `POST`   | `/api/invites/:code/join`            | Signed-in user            | Joining twice is a no-op                        |

Not built yet: `routes/members.ts` isn't mounted anywhere.

### Dietary and social endpoints

| Method   | Path                                   | Who can call       | Notes                                             |
| -------- | -------------------------------------- | ------------------ | ------------------------------------------------- |
| `GET`    | `/api/events/:eventId/dietary-summary` | Members            | Per-viewer conflicts, gaps and avoid list         |
| `GET`    | `/api/notifications`                   | Signed-in user     | Mine, newest first; `?unread=true` to filter      |
| `PATCH`  | `/api/notifications/:notificationId`   | Notification owner | `{ isRead }`                                      |
| `GET`    | `/api/events/:eventId/polls`           | Members            | Vote counts and my vote, never who voted          |
| `POST`   | `/api/claims/:claimId/polls`           | Claim owner        | 2 to 6 choices                                    |
| `PUT`    | `/api/polls/:pollId/vote`              | Members            | Cast or change my vote; 409 if the poll is closed |
| `PATCH`  | `/api/polls/:pollId`                   | Claim owner        | `{ closed }`: close or reopen                     |
| `DELETE` | `/api/polls/:pollId`                   | Claim owner        | Also deletes its votes                            |

**Dietary rules.** A `whole_event` restriction is flagged on every member's view and notifies the owner of any dish that contains it (when the dish is saved, when the restricted person joins, or when they newly mark it `whole_event`). An `only_me` restriction is shown only to that person and notifies nobody. Responses and notifications name the food, never the person. The logic is in `server/src/dietary/`, and the hooks that routes call after writes are in `server/src/hooks/dietary.ts`.

**Errors** are JSON: `{ "error": "message" }`, plus `issues` for validation errors.

| Status | Meaning                                                                           |
| ------ | --------------------------------------------------------------------------------- |
| 400    | Invalid body or id                                                                |
| 401    | Not signed in                                                                     |
| 403    | A member, but not allowed (e.g. a guest editing the event)                        |
| 404    | Doesn't exist, **or** you aren't a member (so non-members can't probe for events) |
| 409    | Conflicts: a duplicate category name, or the event is cancelled                   |

**Cancelled events** are read-only: every write returns 409, and the database triggers enforce the same rule. Category names are unique per event and case-insensitive ("Desserts" and "desserts" clash).

### Calling the API locally

With `DEV_AUTH_BYPASS=true` in `server/.env`, send `X-Dev-Uid` instead of a Firebase token to act as any seeded user:

```bash
curl localhost:3000/api/events/1 -H "X-Dev-Uid: seed-alice"
curl -X POST localhost:3000/api/invites/TESTCODE/join -H "X-Dev-Uid: seed-dan"
```

An unknown UID creates a new user with a `<uid>@dev.local` email. The server refuses to start with the bypass on when `NODE_ENV=production`.

---

## Writing server code

**Where things go.** Each router in `src/routes/` owns its resource's routes (`/api/categories/:categoryId`) plus creating that resource's children (`POST /api/categories/:categoryId/claims`). There are no nested routers.

**Middleware.** `requireAuth` runs on every `/api` route mounted after it in `index.ts`. For event-scoped routes, add these in order:

```ts
router.patch(
  "/:categoryId",
  requireMember(fromCategoryParam), // 404 unless the caller is in the category's event
  requireHost,                      // 403 unless the caller is a host
  requireActiveEvent,               // 409 if the event is cancelled
  async (req, res) => { ... },
);
```

`fromEventParam`, `fromCategoryParam`, `fromClaimParam` and `fromPollParam` find the event from the URL. Claims use `requireClaimOwnerOrHost` in place of `requireHost`. Inside a handler, read the caller with `currentUser(req)` and their membership with `currentMembership(req)`.

**Request bodies.** Add a Zod schema to `shared/src/index.ts` and validate with `safeParse`, returning 400 on failure. If parsing changes a field's type (e.g. a date string becomes a `Date`), export both types: `XInput` (`z.input`, what the client sends) and `XBody` (`z.output`, what the server gets).

**Responses.** Add the response type to `shared/src/index.ts` with dates as ISO strings, and build it with a function in `src/serializers.ts`, so routes returning the same shape stay identical. Don't return raw Prisma rows: they include internal fields and `Date` objects.

**Errors.** Throw `new HttpError(status, message)` to send that status; anything else becomes a logged 500.

**Import the shared Prisma client** from `db.ts` instead of creating a new `PrismaClient`. Model names become lowercase properties: `model Event` → `prisma.event`.

**Relative imports end in `.js`, not `.ts`**, even though the files are `.ts`. The server compiles to JavaScript, and the import must name the file that exists at runtime (`dist/db.js`). To make VS Code's auto-import do this, add to your settings:

```json
"typescript.preferences.importModuleSpecifierEnding": "js"
```

---

## Testing

```bash
npm test -w server
```

Runs the Vitest tests in `server/test/`. They cover pure logic (request schemas, serializers, dietary conflicts) and don't need the database. Route behavior (permissions, cancelled events, database rules) isn't covered by automated tests yet; check it by hand with `curl` as shown in [Calling the API locally](#calling-the-api-locally).

---

## Installing packages

Install from the root and target a workspace with `-w`:

```bash
npm install <package> -w client       # frontend dependency
npm install <package> -w server       # backend dependency
npm install -D <package> -w server    # backend dev dependency
npm install <package> -w shared       # used by both (keep it browser-safe)
```

---

## Formatting

```bash
npm run format         # format all files
npm run format:check   # list unformatted files without changing them
```

Turning on format-on-save in your editor (VS Code: install the Prettier extension and set it as the default formatter) handles this automatically.

---

## Checking the production build

```bash
npm run build -w server
npm run start -w server
```

`build` type-checks the server without emitting files. `start` runs the TypeScript source with `tsx` (no watch), the same way the deployed server runs. The server isn't compiled to `dist/` because it imports runtime code from `shared/`, which is TypeScript source that plain `node` can't load.

---

## Environment variables

### `server/.env`

| Variable                   | Local value                                             | Notes                                                           |
| -------------------------- | ------------------------------------------------------- | --------------------------------------------------------------- |
| `DATABASE_URL`             | `postgresql://app:app@localhost:5432/app?schema=public` | Matches `docker-compose.yml`                                    |
| `FIREBASE_SERVICE_ACCOUNT` | the service account JSON, on one line                   | Required. Used to verify sign-in tokens                         |
| `DEV_AUTH_BYPASS`          | `true`                                                  | Local only: enables the `X-Dev-Uid` header. Never in production |
| `PORT`                     | unset (defaults to 3000)                                | Set by the host in production                                   |
| `CLIENT_ORIGIN`            | unset                                                   | Production only: frontend origin allowed by CORS                |

### Client

| Variable       | Local value | Notes                                                                                                                                |
| -------------- | ----------- | ------------------------------------------------------------------------------------------------------------------------------------ |
| `VITE_API_URL` | unset       | Production only: the deployed server's URL. Set as the `VITE_API_URL` repository variable on GitHub, which the deploy workflow reads |

---

## Troubleshooting

**`FIREBASE_SERVICE_ACCOUNT environment variable is not set`.**
Add it to `server/.env` (see [setup step 2](#2-create-the-server-environment-file)). It's needed even if you only use `DEV_AUTH_BYPASS`.

**`P1001: Can't reach database server at localhost:5432`.**
Postgres isn't running. Open Docker Desktop, run `docker compose up -d` from the repo root, and check `docker compose ps`. On the very first start Postgres needs a few seconds to initialize, so retry if it fails immediately. If the container exited, `docker compose logs db` shows why.

**Port 5432 is already in use.**
A locally installed Postgres is probably running. Stop it, or change the port in `docker-compose.yml` to `'5433:5432'` and update the port in `server/.env` to match.

**Prisma commands fail or are "unknown".**
This project uses Prisma 7, but npm now installs Prisma 8 by default. Check with `npm ls prisma @prisma/client`; both should be 7.x. Use `npx prisma` (the project's installed version), never `npx prisma@latest`. To reinstall: `npm install -D prisma@7 -w server`.

**`Cannot find package '...'` when starting the server.**
A dependency is missing. Run `npm install` from the repo root.

**`Cannot find module '.../generated/prisma/enums.js'` (from `shared`).**
`shared` imports the enums Prisma generates. Run `(cd server && npx prisma generate)`.

**`An import path can only end with a '.ts' extension...`.**
Change the import to end in `.js` (see [Writing server code](#writing-server-code)).

**Type errors about missing Prisma models or fields.**
Regenerate the client: `(cd server && npx prisma generate)`.

**`X-Dev-Uid` requests get 401.**
`DEV_AUTH_BYPASS=true` isn't set in `server/.env`, or the server wasn't restarted after you set it.

**Local database is in a bad state.**
`(cd server && npx prisma migrate reset && npx prisma db seed)` drops all local data, reapplies every migration, and reloads the test data.

**`npm warn install-scripts ... fsevents`.**
Harmless. Optionally run `npm install-scripts approve fsevents`.

**`npm audit` reports vulnerabilities.**
Don't run `npm audit fix --force`. Check `npm audit --omit=dev` for anything affecting production code.
