# Ambulance Tracker — Backend

Node.js + Express + MongoDB + Socket.io backend for the live ambulance
tracking system (hospitals, drivers, and traffic police).

## Setup

```bash
npm install
cp .env.example .env   # then fill in MONGODB_URI, JWT_SECRET, etc.
npm run dev            # or: npm start
```

Requires a MongoDB Atlas connection string. Routing uses the public
OSRM demo server by default (`OSRM_BASE_URL`) — fine for development,
but for production you should self-host OSRM or switch to a paid
routing provider, since the public server rate-limits.

## Folder structure

```
config/db.js          MongoDB connection
models/                Hospital, Driver, Trip, Junction, TrafficPolice
middleware/auth.js      JWT auth (hospital/police) + driver token auth
routes/hospitalRoutes.js  Hospital register/login + driver management
routes/driverRoutes.js    Driver self-lookup via access token
routes/tripRoutes.js      Set destination, compute route, complete trip
routes/policeRoutes.js    Police register/login, junction CRUD
sockets/index.js          All real-time location + alert logic
utils/routing.js          OSRM route fetch + haversine distance
server.js                 Wires everything together
```

## REST API

### Hospital
| Method | Route | Auth | Body |
|---|---|---|---|
| POST | `/api/hospitals/register` | none | `name, certificationId?, email?, password` |
| POST | `/api/hospitals/login` | none | `email or name, password` |
| POST | `/api/hospitals/drivers` | Bearer (hospital) | `name, vehicleNumber, contact` |
| GET | `/api/hospitals/drivers` | Bearer (hospital) | — |
| GET | `/api/hospitals/drivers/:id` | Bearer (hospital) | — |

Registering a driver returns a `driverLink` — send this to the driver
(SMS/WhatsApp). It contains their `accessToken`, which is their only
credential; no separate driver password.

### Driver
| Method | Route | Auth | Notes |
|---|---|---|---|
| GET | `/api/drivers/me?token=...` | driver access token | Returns driver profile + active trip |

### Trips
| Method | Route | Auth | Body |
|---|---|---|---|
| POST | `/api/trips` | Bearer (hospital) | `driverId, destination: {lat, lng, label}` |
| PATCH | `/api/trips/:id/complete` | Bearer (hospital) | — |

Creating a trip calls OSRM for the fastest route, stores the geometry,
and immediately pushes it to the driver over `route:assigned`.

### Traffic police
| Method | Route | Auth | Body |
|---|---|---|---|
| POST | `/api/police/register` | none | `name, badgeId, password, junctionIds?` |
| POST | `/api/police/login` | none | `badgeId, password` |
| POST | `/api/police/junctions` | Bearer | `name, lat, lng, radiusMeters?` |
| GET | `/api/police/junctions` | Bearer | — |

Junctions are predefined signal/checkpoint coordinates. When an active
ambulance comes within `radiusMeters` of one, every police client
subscribed to it gets a `traffic_alert` socket event.

## Socket.io events

**Client → server**
| Event | Sent by | Payload |
|---|---|---|
| `driver:join` | driver device | `{ driverId }` |
| `hospital:join` | hospital dashboard | `{ hospitalId }` |
| `police:join` | police dashboard | `{ junctionIds: [...] }` |
| `driver:location` | driver device | `{ driverId, lat, lng, speedKmph }` |

**Server → client**
| Event | Sent to | Payload |
|---|---|---|
| `ambulance:update` | hospital room | `{ driverId, lat, lng, speedKmph, status, updatedAt }` |
| `route:assigned` | driver room | `{ tripId, destination, geometry, distanceMeters, durationSeconds }` |
| `traffic_alert` | junction room | `{ driverId, vehicleNumber, junctionId, junctionName, distanceMeters, message }` |

## Typical flow

1. Hospital registers → logs in → gets a JWT.
2. Hospital registers a driver → gets back a `driverLink` to share.
3. Driver opens the link on their phone, joins their socket room
   (`driver:join`), and starts emitting `driver:location` from
   `navigator.geolocation.watchPosition`.
4. Hospital dashboard joins `hospital:join` and listens for
   `ambulance:update` to move markers on the map.
5. Hospital sets a destination via `POST /api/trips` → driver receives
   `route:assigned` and draws the route on their own map.
6. As the driver moves, the server checks proximity to junctions and
   fires `traffic_alert` to any subscribed police dashboard.

## Not included yet (next steps)

- Rate limiting / input validation middleware (e.g. `express-validator`)
- Refresh tokens (current JWTs just expire after 7 days)
- Persisting a trip's location history for playback/analytics
- Push notifications (Web Push) as an alternative to police staying on
  the dashboard tab
