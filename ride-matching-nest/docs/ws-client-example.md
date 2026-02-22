# WebSocket Client Example

## Overview
Secure connection requires a valid JWT token in the `auth` handshake object.
Events are authorized based on the token's identity (`sub` for Rider, `driverId` for Driver).

## 1. Browser Client (Socket.IO v4)

```javascript
import { io } from "socket.io-client";

const token = "YOUR_JWT_TOKEN"; // Must contain sub, role, (driverId if driver)

const socket = io("http://localhost:3000", {
  auth: {
    token: `Bearer ${token}`
  },
  // Optional: auto-reconnection settings
  reconnectionAttempts: 5,
});

// ─────────────────────────────────────────────────────────
// Connection Lifecycle
// ─────────────────────────────────────────────────────────

socket.on("connect", () => {
  console.log("Connected!", socket.id);
  
  // Join your private room (Rider)
  socket.emit("join:rider", { userId: "rider-123" });
  
  // Join your private room (Driver)
  // socket.emit("join:driver", { driverId: "user-456" }); // Use User ID here
});

socket.on("connect_error", (err) => {
  console.error("Connection failed:", err.message); // e.g., "invalid token"
});

socket.on("error", (err) => {
  console.error("Gateway error:", err); // e.g., { code: 'UNAUTHORIZED', ... }
});

socket.on("disconnect", (reason) => {
  console.log("Disconnected:", reason);
});

// ─────────────────────────────────────────────────────────
// Driver: Location Ping
// ─────────────────────────────────────────────────────────

function sendLocation(lat, lng, rideId) {
  // Rate limited to 60/min
  socket.emit("driver:ping", {
    latitude: lat,
    longitude: lng,
    rideId: rideId
  }, (response) => {
    if (response?.error) {
       console.warn("Ping failed:", response.error); // e.g., 'rate_limited'
    } else {
       console.log("Ping ack received");
    }
  });
}

// ─────────────────────────────────────────────────────────
// Events to Listen For
// ─────────────────────────────────────────────────────────

// Ride Status Updates
socket.on("ride:status_changed", (data) => {
  console.log("Ride update:", data); 
  // { rideId, previousStatus, currentStatus, timestamp }
});

// Driver Location (for Rider)
socket.on("driver:location", (data) => {
  console.log("Driver is at:", data.latitude, data.longitude);
});

// New Ride Request (for Driver)
socket.on("ride:new_request", (data) => {
  console.log("New Request!", data);
  // { rideId, riderId, distance_meters, ... }
});
```

## 2. Node.js Client

```typescript
import { io, Socket } from 'socket.io-client';

const socket: Socket = io('http://localhost:3000', {
    auth: { token: process.env.JWT_TOKEN },
});

socket.on('connect', () => {
    console.log('Connected via Node.js');
});
```

## 3. Rate Limiting Limits

- **Scope**: Per Driver ID
- **Limit**: 60 pings per minute (sliding window)
- **Response**: `{ error: 'rate_limited' }` (no exception thrown, just error ack)

## 4. Troubleshooting

- **Connection rejected immediately?** Check `connect_error`. Likely invalid/expired token.
- **"Forbidden event" error?** You are trying to emit an event not in the whitelist (`driver:ping`, `join:rider`, `join:driver`, `join:ride`).
- **"Unauthorized"?** You are trying to `join:rider` for a different user ID, or `driver:ping` without being a DRIVER role.
