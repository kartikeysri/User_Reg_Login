# AuthSystem

ASP.NET Core Web API generated from `req.yml`, now paired with a React frontend for registration, login, and home-page flow.

## Features

- PostgreSQL connection using EF Core and Npgsql
- BCrypt password hashing
- `POST /api/auth/register`
- `POST /api/auth/login`
- JWT token generation on successful login
- React frontend matching the YAML spec:
  - `CompanyName` header
  - registration form with username, email, phone split into country code and number
  - password strength checks
  - login page with social icons and redirect to registration
  - home page with profile menu and logout

## Backend Run

1. Install the .NET 8 SDK.
2. Update the PostgreSQL connection string in `appsettings.json`.
3. Update the JWT secret in `appsettings.json`.
4. Restore and run:

```powershell
dotnet restore
dotnet run
```

The API runs on `http://localhost:5073` by default. CORS is enabled for `http://localhost:5173`, and the Vite dev server proxies `/api` requests to the backend automatically.

## Frontend Run

1. Go to `frontend`.
2. Install packages:

```powershell
npm install
```

3. Start the React app:

```powershell
npm run dev
```

By default the frontend now uses relative `/api/...` requests, which Vite proxies to `http://localhost:5073` in development. If your backend URL changes, copy `frontend/.env.example` to `frontend/.env` and update `VITE_API_BASE_URL`.

When you run the ASP.NET app in development, it now attempts to start the React dev server automatically from the `frontend` folder. If the Vite server is already running on `http://localhost:5173`, the backend will reuse it.

In development, if there is no built `frontend/dist` folder yet, opening the backend URL will redirect browser requests to the React dev server so the frontend and API feel connected during local work.

## Serve As One App

After building the frontend, the ASP.NET Core backend can serve the React app from `frontend/dist`:

```powershell
cd frontend
npm run build
cd ..
dotnet run
```

Then open `http://localhost:5073`.

## Request Samples

### Register

```json
{
  "name": "Jane Doe",
  "username": "janedoe",
  "email": "jane@example.com",
  "phone": "+14155550123",
  "password": "Secure@123",
  "confirmPassword": "Secure@123"
}
```

### Login

```json
{
  "email": "jane@example.com",
  "password": "Secure@123"
}
```
