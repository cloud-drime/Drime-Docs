# Drime Docs

A web editor for documents, spreadsheets and presentations, built on the unmodified ONLYOFFICE Docs Community Edition
engine.

## Requirements

- Node.js 22.13 or later
- Docker with Docker Compose, and a POSIX shell

## Getting started

```bash
npm install
export JWT_SECRET=$(node -e "console.log(require('node:crypto').randomBytes(32).toString('base64url'))")
docker compose -f dev/docker/compose.yaml up -d
until curl -fsS http://127.0.0.1:8100/healthcheck | grep -q true; do sleep 5; done
HARNESS_PUBLIC_URL=http://host.docker.internal:8110 npm run harness
```

On Linux, start the harness with `HARNESS_HOST=127.0.0.1,172.17.0.1` as well.

In a second terminal, copy a `.docx`, `.xlsx` or `.pptx` file into `.engine/runtime/harness/docs/`, then:

```bash
npm run demo:build
npm run demo
```

Open `http://127.0.0.1:8121/?doc=<file name>`. Stop the engine with `docker compose -f dev/docker/compose.yaml down`.

The harness, the demo server and `dev/docker` are for local development only. Never expose them to a network.

## Development

```bash
npm run typecheck
npm run lint
npm run test:unit
```

To embed the editor in your application, see [editor/README.md](editor/README.md), and add your application's origin to
`engine-host/public/embedders.js`.

## License

Drime Docs is licensed under the GNU Affero General Public License version 3, with the additional terms of Ascensio
System SIA. See [LICENSE](LICENSE), [NOTICE](NOTICE) and [THIRD_PARTY_NOTICES](THIRD_PARTY_NOTICES).

Source code: https://github.com/cloud-drime/Drime-docs

ONLYOFFICE is a trademark of Ascensio System SIA. Drime Docs is not affiliated with, sponsored or endorsed by Ascensio
System SIA.
