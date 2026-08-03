# Personalized membership renderer

This worker renders one immutable 10-second membership film and uploads it
directly to a Convex generated upload URL.

## Required environment

- `RENDERER_SECRET`: shared bearer secret, also configured in Convex as
  `MEMBERSHIP_RENDERER_SECRET`
- `PORT`: HTTP port, defaults to `3000`
- `MAX_CONCURRENT_RENDERS`: defaults to `1`
- `RENDER_TIMEOUT_MS`: defaults to `180000`

Convex also needs:

- `MEMBERSHIP_RENDERER_URL`: the deployed worker origin, without `/render`
- `MEMBERSHIP_RENDERER_SECRET`: the same value as `RENDERER_SECRET`

## Container

Build from `apps/mobile` so the Dockerfile can copy the renderer and fonts:

```bash
docker build -f render-worker/Dockerfile -t soti-membership-renderer .
docker run --rm -p 3000:3000 \
  -e RENDERER_SECRET=replace-with-a-long-random-value \
  soti-membership-renderer
```

The worker exposes `GET /health` and authenticated `POST /render`.
