# PostgreSQL local (Docker Compose)

## Démarrage rapide

```bash
cp .env.example .env   # DATABASE_PASSWORD=password
npm run db:up
npm run migration:run
npm run start:dev
```

## Commandes

| Script | Action |
|--------|--------|
| `npm run db:up` | Démarre Postgres 16 (Alpine) sur le port 5432 |
| `npm run db:down` | Arrête le conteneur, conserve les données |
| `npm run db:reset` | Supprime le volume et recrée une base vide |
| `npm run db:logs` | Logs du conteneur |
| `npm run db:psql` | Shell `psql` interactif |
| `npm run setup-db` | Démarre Docker si besoin, vérifie la connexion |

## Configuration

Credentials are **fixed** in `docker-compose.yml` (not read from your app `.env`, which may point at Supabase):

| Variable | Valeur |
|----------|--------|
| `DATABASE_HOST` | `localhost` |
| `DATABASE_PORT` | `5433` (évite le conflit avec Postgres local sur 5432) |
| `DATABASE_USERNAME` | `postgres` |
| `DATABASE_PASSWORD` | `password` |
| `DATABASE_NAME` | `bambu` |

Comment out or remove `DATABASE_URL` in `.env` when developing locally with Docker, otherwise TypeORM will connect to Supabase instead.

## Conflit de port

Si PostgreSQL est déjà installé localement sur 5432 :

```bash
# Dans .env
DATABASE_PORT=5433
```

Puis `npm run db:down && npm run db:up`.

## Données persistantes

Le volume Docker `bambu_pgdata` conserve les données entre les redémarrages.
Pour repartir de zéro : `npm run db:reset` puis `npm run migration:run`.
