# Virtual Event Management API

An in-memory Node.js and Express REST API with JWT authentication, bcrypt password hashing, organizer/attendee roles, and event registration.

## Architecture

The project follows MVC-style separation: `routes/` maps HTTP paths to controller actions, `controllers/` validates requests and builds responses, and `models/` owns in-memory user/event data and operations. `middleware/` handles authentication and organizer ownership; `services/` contains the registration notification adapter.

## Setup

Requires Node.js 18 or newer.

```sh
npm install
npm start
```

The API listens on port `3000` by default. Set `PORT` to change it. Set `JWT_SECRET` to a strong private value; it is required when `NODE_ENV=production`. The development fallback is for local use only. Data is held in memory and resets when the process restarts.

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
