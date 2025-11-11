# BusinessElite Plus Forums

A full-stack forum experience for the BusinessElite Plus Minecraft community. The project delivers an HTML5 front-end with a tech-forward aesthetic and an Express.js backend wired to MySQL for persistent user accounts, forum threads, and replies.

## Features

- Responsive forum interface with BusinessElite Plus branding and high-tech styling.
- User registration and local login backed by bcrypt-secured passwords.
- OAuth flows for Discord and Microsoft accounts via Passport strategies.
- Mojang authentication flow that validates credentials against the official Yggdrasil API.
- Session management stored in MySQL for horizontal scalability.
- RESTful JSON API for forums, threads, and replies.
- Front-end interactions handled with vanilla JavaScript and the Fetch API.

## Getting started

### Prerequisites

- Node.js 18+
- MySQL 8+

### Installation

```bash
npm install
```

### Environment variables

Copy `.env.example` to `.env` and fill in your own values.

```bash
cp .env.example .env
```

Set the Discord and Microsoft OAuth credentials that you obtain from the respective developer portals. Update the callback URLs to match your deployed hostname.

### Database setup

Run the provided schema to bootstrap the database and seed default forums:

```sql
SOURCE schema.sql;
```

### Development server

```bash
npm run dev
```

The application will start on `http://localhost:3000` by default.

### Production

```bash
npm start
```

## API overview

| Endpoint | Method | Description |
| --- | --- | --- |
| `/api/auth/register` | POST | Register and sign in a user. |
| `/api/auth/login` | POST | Sign in with username or email and password. |
| `/api/auth/logout` | POST | Destroy the current session. |
| `/api/auth/session` | GET | Fetch the authenticated user or `204` if guest. |
| `/api/auth/mojang` | POST | Authenticate via Mojang credentials. |
| `/api/auth/discord` | GET | Begin Discord OAuth flow. |
| `/api/auth/microsoft` | GET | Begin Microsoft OAuth flow. |
| `/api/forums` | GET | List forums. |
| `/api/forums/:slug/threads` | GET | List threads for a forum. |
| `/api/forums/:slug/threads` | POST | Create a new thread (auth required). |
| `/api/forums/thread/:id` | GET | Retrieve thread details with replies. |
| `/api/forums/thread/:id/replies` | POST | Post a reply (auth required). |

## Notes

- The Mojang authentication endpoint requires Mojang (legacy) account credentials and will not work with Microsoft-only accounts.
- Passport strategies for Discord and Microsoft only activate when the corresponding environment variables are present.
- Update the `DISCORD_CALLBACK_URL` and `MICROSOFT_CALLBACK_URL` to the fully qualified URLs exposed by your deployment or tunnel (e.g., ngrok) during development.
