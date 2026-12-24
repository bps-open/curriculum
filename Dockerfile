FROM node:24-bookworm AS frontend
WORKDIR /src
COPY backend/frontend_shared/ backend/frontend_shared/
RUN cd backend/frontend_shared && npm ci && npm run build
COPY backend/curriculum/frontend/ backend/curriculum/frontend/
COPY backend/curriculum/formats/schema/ backend/curriculum/formats/schema/
RUN cd backend/curriculum/frontend && npm ci && npm run build

FROM python:3.14-slim-bookworm
WORKDIR /app
RUN apt-get update && apt-get install -y --no-install-recommends libpango-1.0-0 libpangoft2-1.0-0 libharfbuzz-subset0 && rm -rf /var/lib/apt/lists/*
COPY backend/requirements.txt ./requirements.txt
RUN pip install --no-cache-dir -r requirements.txt
COPY backend/ ./
COPY --from=frontend /src/backend/curriculum/static/curriculum/ curriculum/static/curriculum/
COPY examples/ /examples/
COPY website/ /website/
EXPOSE 8000
CMD ["gunicorn", "standalone.wsgi:application", "--bind", "0.0.0.0:8000"]
