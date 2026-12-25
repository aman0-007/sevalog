# SevaLog website

Pages for visitors, volunteers and admins of SevaLog. Plain HTML, CSS and JavaScript, served by a small Express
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
frontend/            public pages, with frontend/admin/ and frontend/volunteer/
js/config.js         API address
js/utils.js          escaping, dates, links, pager: use these in every page
js/ui.js             actions of buttons and forms (data-click ...), messages and questions
js/api.js            session and all requests to the API
js/auth.js           login, registration, password reset, access to protected pages
js/certificate.js    the certificate picture
js/admin/            one script per admin page
js/volunteer/        one script per volunteer page, shared.js for common pieces
tests/unit/          server, helpers, links between files
tests/e2e/           every page in a real browser with a simulated API
```

Rules that keep the pages safe and correct:

- Text from people or from the API goes through `Utils.esc()` before `innerHTML`, and through `Utils.args()` inside `data-args`.
- No code inside HTML: the security policy in `server/app.js` allows only script files of this site. Write `data-click="openEvent" data-args="${Utils.args(id)}"` and list the function in `Actions.allow()` (see `js/ui.js`).
- Ask and inform with `await Dialog.confirm()`, `Dialog.alert()` and `Dialog.toast()`.
- Libraries are in `assets/vendor/`. To update one, change its version in `package.json`, then `npm install && npm run vendor`.
- The login is a cookie that scripts cannot read. The website and the API should share a domain; otherwise set `COOKIE_SAME_SITE=none` on the API.
- Event dates are parsed with `Utils.parseDate()` or `Utils.eventMoment()`. `new Date('2026-12-25')` can show the day before.
- Libraries from other servers have a fixed version and an `integrity` checksum.

## Tests

`make lint`, `make test-unit`, `make test-e2e`. GitHub runs all of them, and a Docker check, on every push (`.github/workflows/ci.yml`).
