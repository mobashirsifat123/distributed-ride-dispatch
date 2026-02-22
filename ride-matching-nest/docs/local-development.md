# Local Development (Homebrew Edition)

## Prerequisites
- macOS (Apple Silicon or Intel)
- Homebrew (`brew`)
- Node.js & npm

## Quick Start

1. **Configure Environment**
   ```bash
   cp .env.example .env
   # Generate a secure JWT secret and add it to .env
   openssl rand -base64 48
   ```

2. **Start the Application**
   ```bash
   npm install             # Install Node deps
   npm run db:setup        # Install PG17 + PostGIS, create DB, push schema
   npm run start:dev       # Start NestJS in watch mode
   ```

## Database Management

| Command | Description |
|---|---|
| `npm run db:start` | Start PostgreSQL 17 service |
| `npm run db:stop` | Stop PostgreSQL 17 service |
| `npm run db:restart` | Restart PostgreSQL 17 service |
| `npm run db:push` | Push Prisma schema changes to DB |
| `npm run db:seed` | Seed basic development data |
| `npm run db:console` | Open `psql` shell for `ride_matching` DB |
| `npm run db:check` | Print which DB host Prisma is targeting |

## Verification Commands

```bash
# 1. Check Prisma target (should say localhost)
npm run db:check

# 2. Check PostGIS is enabled
psql -d ride_matching -c "SELECT PostGIS_Version();"

# 3. Check PostgreSQL version
psql -d ride_matching -c "SELECT version();"

# 4. Check brew services status
brew services list
```

## Switching to Supabase (Remote)

If you need to switch back to Supabase:
1. Edit `ride-matching-nest/.env`
2. Uncomment the Supabase `DATABASE_URL` and comment out the local one
3. Run `npm run db:check` to verify

## Troubleshooting

| Problem | Fix |
|---|---|
| `Connection refused` | Run `npm run db:start` |
| `Role does not exist` | Your macOS username must match the DB user in `.env` |
| `postgis.control not found` | PostGIS must match PG version. Run `brew install postgresql@17 postgis` |
| `Tenant or user not found` | You're accidentally connecting to Supabase. Run `npm run db:check` |
