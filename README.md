# Open Curriculum

**[Projekt honlapja · Project website](https://bps-open.github.io/curriculum/)**

An independent curriculum database, editor and public reader maintained by Budapest School. It uses Django, PostgreSQL and React with the shared `@bps/ui` component library. The portable [JSON Schema](contracts/curriculum/bps-curriculum.schema.json) and the [example curriculum](examples/curriculum.json) can be used independently of the application.

## Run your own instance

Copy `.env.example` to `.env`, set unique secret and database passwords, then run:

```sh
docker compose up --build -d
docker compose exec web python manage.py createsuperuser
docker compose exec web python manage.py grant_curriculum_editor YOUR_USERNAME
docker compose exec web python manage.py import_curriculum_json /examples/curriculum.json
```

Open [the editor](http://localhost:8000/curriculum/editor/) and [public reader](http://localhost:8000/curriculum/browse/). The editor uses a local Django session and CSRF protection. The `curriculum_readers` and `curriculum_editors` groups control internal reading and editing. The database and publication files reside in persistent volumes. Configure HTTPS and secure cookies when exposing an instance publicly.

Set `CURRICULUM_BRAND_NAME`, `CURRICULUM_BRAND_HOME` and `CURRICULUM_PUBLIC_ORIGIN` to customise the name, homepage and linked public origin of your installation.

For an existing curriculum, import requires its current published revision. Each saved draft and publication is recorded by the same validation and revision services used by the BPS platform. PDF jobs use the included worker. The REST API lives at `/api/v2/curricula/`; its OpenAPI description is at `/api/schema/`.

## Development

Python 3.14 and Node.js 24 or newer are required. Set `DJANGO_SECRET_KEY`; without a PostgreSQL host the local app uses SQLite.

```sh
python -m venv .venv
. .venv/bin/activate
pip install -r backend/requirements.txt
(cd backend/frontend_shared && npm ci && npm run build)
(cd backend/curriculum/frontend && npm ci && npm run build)
export DJANGO_SECRET_KEY=local-development-secret
cd backend
python manage.py migrate
python manage.py import_curriculum_json ../examples/curriculum.json
python manage.py createsuperuser
python manage.py grant_curriculum_editor YOUR_USERNAME
DJANGO_DEBUG=1 python manage.py runserver
```

`python manage.py test standalone` verifies independent login, editing and publication. Both front-end packages have their own `check`, `test` and `build` scripts.

## UI components in Storybook

The [public Storybook](https://bps-open.github.io/curriculum/ui/) needs no installation. To change a component, run it locally. Node.js 24 is enough; Python and the database are not needed.

```sh
cd backend/frontend_shared
npm ci
npm run storybook
```

Open http://127.0.0.1:6006. The components live in `src/`, their examples in `examples/components/`, the texts of the pages in `examples/catalog/` and the Storybook stories in `stories/`. Edits show up in the browser on save. The page [Közreműködés](https://bps-open.github.io/curriculum/ui/?path=/docs/contributing--docs) explains how to add one. Send changes as a pull request; use invented data only.

## Public website on GitHub Pages

[The CI and Pages workflow](.github/workflows/pages.yml) runs on every push and pull request. Three jobs run in parallel. They check Django, test the shared UI and editor, and build the public website. Playwright uses the runner's preinstalled Chrome to verify the static reader with the synthetic example. npm and pip downloads are cached, and a newer push cancels outdated checks on the same ref.

Only a successful run on `main` can deploy to [the project website](https://bps-open.github.io/curriculum/). The homepage lives in [website/](website/). The [sample curriculum](https://bps-open.github.io/curriculum/browse/) uses the static reader. To publish your own fork, enable **Settings → Pages → Source → GitHub Actions** and keep the project path `/curriculum/`. Editing is available in a separately deployed instance. The [`@bps/ui` Storybook](https://bps-open.github.io/curriculum/ui/) shows live examples, code and an [`llms.txt`](https://bps-open.github.io/curriculum/ui/llms.txt) for coding agents.

To generate the website locally after building and importing the example:

```sh
cd backend
python manage.py export_pages ../site
```

Serve `site/` under `/curriculum/` to preview the project path. `export_pages` reads the published public projection and produces separate HTML routes, map and entity snapshots, a local search index and schema documentation.

## Development and contribution

The Budapest School platform monorepo is currently the integration and release source. It exports this project from an explicit allowlist, including the same `@bps/ui` package used by MyBPS Next. Pull requests in this repository can be integrated into the monorepo and tested against both clients before a new release is exported. Published commits contain this project's own file tree and history.

The software is licensed under Apache-2.0. The synthetic example has a CC0-1.0 dedication. The Inter fonts retain their own license in `backend/frontend_shared/fonts/LICENSE`.
