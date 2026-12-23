# Development using Docker

Intake24 provided `docker-compose.yml` to spin up required services for development environment including `PostgreSQL`, `Redis` and `Mailpit` (email testing).

The docker `init` script will create databases / download and import snapshots. Database snapshots can also be downloaded using [CLI command](/cli/init-assets.md).

## Installation

Once you have installed compatible container platform (Intake24 uses Docker), execute docker compose script by:

```bash
docker compose up -d
```

After that, you should have PostgreSQL, Redis and Mailpit servers set to bind with corresponding host ports (`5432` to PostgreSQL, `6379` to Redis, `1025` to Mailpit SMTP and `8025` to Mailpit web UI)

You can also specify custom ports by setting `POSTGRES_PORT`, `REDIS_PORT`, `MAILPIT_SMTP_PORT` and `MAILPIT_UI_PORT` environment variables in `./docker/.env` file and spin up the services with following command:

```bash
docker compose --env-file ./docker/.env up -d
```

::: warning

- The script may fail if you have existing services running on these ports
- The script will download database snapshot from remote storage. Make sure you have internet connection when you run the script for the first time.
  :::

Once it is completed, you can use the `redis-cli` to connect to and test the Redis server, e.g. using `PING` command. This should return `PONG` if the connection is successful.

## Email testing

[Mailpit](https://mailpit.axllent.org) captures outgoing emails locally instead of delivering them. To use it, update [mail settings](/config/api/mail.md) in `apps/api/.env` and restart the API:

```bash
MAIL_MAILER=smtp
MAIL_HOST=localhost
MAIL_PORT=1025
```

Captured emails can be viewed at `http://localhost:8025`. If you use custom ports, adjust `MAIL_PORT` and the URL accordingly.

## Logs

The PostgreSQL server log can be found in:

```bash
docker logs <postgres-container-name>
```

Replace `<postgres-container-name>` by the postgreSQL container id.

## Tear down

To stop and remove the containers, networks, and volumes created by `docker-compose up`, you can run the following command in the same directory where your `docker-compose.yml` file is located:

```bash
docker compose down
```

If you want to remove the associated volumes (which will delete all data stored in the databases), you can add the `-v` flag:

```bash
docker compose down -v
```
