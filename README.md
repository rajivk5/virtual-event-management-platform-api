# Virtual Event Management API

A Node.js and Express REST API for creating virtual events and managing attendee registrations. It uses MongoDB through Mongoose, JWT authentication, bcrypt password hashing, and organizer/attendee roles.

## Setup

Requires Node.js 18 or newer and a running MongoDB server.

```sh
npm install
```

Create your local settings file:

```powershell
Copy-Item .env.example .env
```

On macOS or Linux, use `cp .env.example .env`. Start the API:

```sh
npm start
```

The server loads `.env` and waits for MongoDB before accepting requests. If the database is unreachable or the URI is missing, startup exits with a clear error.

### Environment variables

| Variable | Required | Default | Description |
| --- | --- | --- | --- |
| `MONGODB_URI` | Yes | None | MongoDB connection string. The example uses a local MongoDB database without credentials. |
| `PORT` | No | `3000` | HTTP port for the API. |
| `JWT_SECRET` | In production | Development-only value | Secret used to sign access tokens. Set a strong private value in production; never commit it. |

`.env.example` contains only a local MongoDB URI and port. Add credentials and a production JWT secret to your ignored `.env` or deployment environment, not to the example file.

## Architecture and request flow

The code uses a small MVC structure:

- `routes/` maps HTTP methods and paths to controller actions.
- `middleware/` verifies JWTs, checks roles and organizer ownership, and forwards async errors.
- `controllers/` validates request data, calls models, and shapes JSON responses.
- `models/` defines Mongoose schemas and database operations.
- `services/` contains side effects such as registration notifications.
- `config/` contains authentication and MongoDB connection setup.

A request enters through a route, passes any required authorization middleware, and reaches a controller. The controller validates the input and asks a model to read or update MongoDB. It then returns a JSON response. Registering for an event saves the registration before awaiting the notification service.

### Data models

**User** documents store a name, normalized unique email, bcrypt password hash, and role (`organizer` or `attendee`). Password hashes are excluded from normal queries and never returned in API responses.

**Event** documents store the title, description, date, location, capacity, and organizer's user ID. Registrations are embedded records containing an attendee's user ID and registration time. Event responses expose `attendeeCount`, not the embedded registration details.

## API

Protected routes use `Authorization: Bearer <token>`. Register or log in to receive a token. Registration accepts `role: "attendee"` (default) or `role: "organizer"`.

```sh
curl -X POST http://localhost:3000/register \
  -H "Content-Type: application/json" \
  -d '{"name":"Alex","email":"alex@example.com","password":"example-password","role":"organizer"}'

curl -X POST http://localhost:3000/login \
  -H "Content-Type: application/json" \
  -d '{"email":"alex@example.com","password":"example-password"}'

curl -X POST http://localhost:3000/events \
  -H "Authorization: Bearer <token>" \
  -H "Content-Type: application/json" \
  -d '{"title":"Product meetup","description":"A virtual event","date":"2027-01-15T18:00:00Z","location":"Online","capacity":100}'
```

| Method | Path | Access | Purpose |
| --- | --- | --- | --- |
| `POST` | `/register` | Public | Create an attendee or organizer account |
| `POST` | `/login` | Public | Authenticate and receive a JWT |
| `GET` | `/events` | Public | List events |
| `GET` | `/events/:id` | Public | View an event |
| `POST` | `/events` | Organizer | Create an event |
| `PUT` | `/events/:id` | Owning organizer | Update an event |
| `DELETE` | `/events/:id` | Owning organizer | Delete an event |
| `POST` | `/events/:id/register` | Attendee | Register for an event |
| `GET` | `/users/me/registrations` | Attendee | List your registrations |
| `DELETE` | `/events/:id/register` | Attendee | Cancel your registration |

Validation and authorization errors are returned as JSON, for example `{"error":"Authentication required"}`. Event responses include `attendeeCount` and do not expose registration records.

Registration confirmation is sent through an async notification service backed by an in-process event emitter, so development and tests need no mail credentials. The `sendRegistrationConfirmation` service is the integration point for an SMTP or provider adapter. Notifications contain event and recipient details, never passwords or tokens.

## Tests

```sh
npm test
```

Tests use `mongodb-memory-server` to start a temporary local MongoDB instance, so they need no database credentials or configured `.env`. On the first run, it may download the MongoDB binary for your platform.
