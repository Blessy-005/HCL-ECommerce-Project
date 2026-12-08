# Docker Guide

## Container Architecture

- **API Container ([Backend/ECommerce.API/Dockerfile](../Backend/ECommerce.API/Dockerfile)):** Multi-stage build using `mcr.microsoft.com/dotnet/sdk:10.0` -> `mcr.microsoft.com/dotnet/aspnet:10.0` running as non-root `app` user on port `8080`.
- **Frontend Container ([Frontend/ecommerce-ui/Dockerfile](../Frontend/ecommerce-ui/Dockerfile)):** Multi-stage build using `node:22-alpine` (`ng build --configuration=production`) -> `nginxinc/nginx-unprivileged:1.27-alpine` serving the SPA on port `8080` as a non-root user and reverse-proxying `/api/` to `http://api:8080/api/` via [nginx.conf](../Frontend/ecommerce-ui/nginx.conf).
- **Orchestration ([docker-compose.yml](../docker-compose.yml)):** Exposes Web on `${WEB_PORT:-4200}` and API on `${API_PORT:-5006}`.

## Important: SQL Server Connectivity from Containers

A Linux container **cannot** reach SQL Server Express on your Windows host using `localhost` or `.\SQLEXPRESS`, nor can it use Windows Integrated Authentication (`Trusted_Connection=True`).

Choose one of two supported setups in your `.env` file (copied from [.env.example](../.env.example)):

### Option A: Connect Containers to Windows Host SQL Server Express

1. Open **SQL Server Configuration Manager** -> Enable **TCP/IP** for `SQLEXPRESS`, set IPAll TCP Port to `1433`, and restart the SQL Server service.
2. Enable **SQL Server and Windows Authentication mode** and create/enable a SQL login with access to `ECommerceDB`.
3. Allow TCP port `1433` in Windows Firewall for Docker Desktop's virtual network.
4. Set `DB_CONNECTION_STRING` in `.env` using `host.docker.internal`:
   ```dotenv
   DB_CONNECTION_STRING=Server=host.docker.internal,1433;Database=ECommerceDB;User Id=<SQL_USER>;Password=<SQL_PASSWORD>;TrustServerCertificate=True;
   ```

### Option B: Run SQL Server in Docker (`with-db` Profile)

To run an isolated SQL Server 2022 container alongside the app without modifying your Windows SQL Server Express instance:

1. In `.env`, set `MSSQL_SA_PASSWORD` and point `DB_CONNECTION_STRING` at `Server=sqlserver,1433;...`.
2. Start with the `with-db` profile:
   ```powershell
   docker compose --profile with-db up -d --build
   ```
3. Initialize `ECommerceDB` inside the container by executing [01_Create_ECommerceDB.sql](../Database/01_Create_ECommerceDB.sql).

## Running with Docker Compose

1. Create `.env` from `.env.example` (never commit `.env`):
   ```powershell
   Copy-Item .env.example .env
   ```
2. Fill in `DB_CONNECTION_STRING` and `JWT_KEY` (minimum 32 characters).
3. Build and start the services:
   ```powershell
   docker compose up -d --build
   ```
4. Verify:
   - Frontend: `http://localhost:4200`
   - API Health: `http://localhost:5006/api/health/db`
5. Stop containers (preserves volumes):
   ```powershell
   docker compose down
   ```
