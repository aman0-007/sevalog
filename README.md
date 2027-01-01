# Humbloo website

Pages for visitors. Registration, login and everything after it are in the [app](https://github.com/aman0-007/sevalog_android), except for one page: organisers log in at `/admin` to see all numbers. Plain HTML, CSS and JavaScript, served by a small Express
server. The data comes from the API in the `sevalog_backend` repository.

## Start

You need Node.js 20 or newer, or only Docker.

| What | Command |
| --- | --- |
| Install | `make setup` |
| Start on http://localhost:3000 | `make dev` |
| Use another API | `API_BASE_URL=http://localhost:5000/api make dev` |
| Only the website in Docker | `make docker-up` |
| Website, API, database and test mailbox in Docker | `make docker-up-web` in `sevalog_backend` (both repositories side by side) |

`make` lists all commands. Without `make`, use the `npm run` scripts in `package.json`.

## Settings

| Variable | Default | Meaning |
| --- | --- | --- |
| `PORT` | `3000` | Port of the website |
| `API_BASE_URL` | the address in `js/config.js` | Address of the API as the browser reaches it |

The API must allow the address of the website (`CORS_ORIGINS` and `FRONTEND_URL` there).
On a static host without `server.js`, change the address in `js/config.js`.

## Structure

```
server.js            starts the server
server/app.js        which files are public, short URLs, security headers
index.html, sw.js    start page and offline support
frontend/            the other pages. reset-password and verify-email are opened from emails, admin has the numbers for organisers (its charts are in charts.js)
js/config.js         API address
js/utils.js          escaping, dates, certificate texts
js/ui.js             messages in place of the browser's own
js/api.js            all requests to the API
js/certificate.js    the certificate picture
tests/unit/          server, helpers, links between files
tests/e2e/           every page in a real browser with a simulated API
```

Rules that keep the pages safe and correct:

- Text from people or from the API goes through `Utils.esc()` before `innerHTML`.
- No code inside HTML: the security policy in `server/app.js` allows only script files of this site.
- Libraries are in `assets/vendor/`. To update one, change its version in `package.json`, then `npm install && npm run vendor`.
- Old addresses of the login, member and admin pages lead to the app (`MOVED_TO_APP` in `server/app.js`).
- Event dates are parsed with `Utils.parseDate()`. `new Date('2026-12-25')` can show the day before.
- Libraries from other servers have a fixed version and an `integrity` checksum.

## Tests

`make lint`, `make test-unit`, `make test-e2e`. GitHub runs all of them, and a Docker check, on every push (`.github/workflows/ci.yml`).
