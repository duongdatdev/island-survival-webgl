# Production deployment

- Website: https://island.duongdatdev.click
- Alternate URL: https://island-survival-edge.duongdat030.workers.dev
- Multiplayer address: `https://island.duongdatdev.click` (HTTPS/WSS on port 443).
- Host: `ubuntu@161.118.247.73`, directory `/opt/island-survival`.
- Routing: Cloudflare Worker → named Cloudflare Tunnel → Nginx → static game / multiplayer.
- No Docker ports are published to the host. Direct origin requests require the Worker secret.

The deployed release uses the local working tree, including changes not committed to GitHub.
The client is built locally; the dedicated server is packaged separately. Existing root
`Dockerfile` and `compose.yaml` remain for dedicated-server-only usage.

## Build and update

Run `npm run build` and `npm run build:server` from the repository root.
Upload `dist/` to `/opt/island-survival/dist/`, and upload
`dist-server/island-survival-dedicated-server-1.0.0.tgz` as
`/opt/island-survival/server.tgz`. Upload configuration files from this directory
when they change, excluding this README and local secrets.

On the host:

```sh
cd /opt/island-survival
sudo docker compose up -d --build
sudo docker compose ps
sudo docker compose logs --tail 50
```

Deploy Worker changes locally with `wrangler deploy --config deploy/wrangler.jsonc`.
Worker secret `ORIGIN_SECRET` must equal `ISLAND_ORIGIN_SECRET` in the host `.env`.
The tunnel credential file exists only locally and on the host; never commit it.
Host permissions: `.env` is mode 600; `credentials.json` is root:65532, mode 640.

## Persistence and checks

All services restart automatically with Docker. Multiplayer worlds live in Docker
volume `island-survival_worlds`; retain and back it up before updates. Do not run
`docker compose down -v`, which deletes the saves.

`GET https://island.duongdatdev.click/api/health` checks multiplayer. `/ws` supports
WebSocket connections. Direct access to `https://island-origin.duongdatdev.click`
returns 403 without the origin secret. Choose **Nhiều người chơi → Kết nối trực tiếp**
and enter `https://island.duongdatdev.click`; create a room to start a shared world.

At initial deployment, the frontend build and server package succeeded and all
331 Node tests passed. Public HTTPS, browser asset loading, server inspection,
and WebSocket connectivity are checked separately against the deployed URL.
