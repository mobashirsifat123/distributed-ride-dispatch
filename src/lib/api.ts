/**
 * API client for the NestJS ride-hailing backend.
 * All database access goes through this layer — the frontend never touches Prisma.
 */

const API_BASE = process.env.NEXT_PUBLIC_API_URL || "http://localhost:3001";

// ─── Types ──────────────────────────────────────────────────────────

export interface NearbyDriver {
    id: string;
    userId: string;
    vehicleDetails: string;
    distance_meters: number;
    /** Computed client-side from distance_meters */
    distanceKm: number;
}

export interface Ride {
    id: string;
    status: "REQUESTED" | "MATCHED" | "COMPLETED" | "CANCELLED";
    riderId: string;
    driverId: string | null;
    createdAt: string;
}

export interface Driver {
    id: string;
    userId: string;
    vehicleDetails: string;
    isAvailable: boolean;
    lastPing: string;
    latitude: number | null;
    longitude: number | null;
}

export interface ApiError {
    message: string;
    statusCode: number;
}

// ─── Helpers ────────────────────────────────────────────────────────

async function apiFetch<T>(path: string, init?: RequestInit): Promise<T> {
    const res = await fetch(`${API_BASE}${path}`, {
        ...init,
        headers: {
            "Content-Type": "application/json",
            ...init?.headers,
        },
    });

    if (!res.ok) {
        const body = await res.json().catch(() => ({}));
        throw new Error(
            body.message || `API error: ${res.status} ${res.statusText}`
        );
    }

    return res.json() as Promise<T>;
}

// ─── Rides ──────────────────────────────────────────────────────────

/**
 * Find nearby available drivers without creating a ride.
 * Calls GET /rides/nearby-drivers
 */
export async function findNearbyDrivers(
    lat: number,
    lng: number,
    radius = 10_000,
    limit = 5
): Promise<NearbyDriver[]> {
    const params = new URLSearchParams({
        lat: String(lat),
        lng: String(lng),
        radius: String(radius),
        limit: String(limit),
    });

    const raw = await apiFetch<
        Array<{
            id: string;
            userId: string;
            vehicleDetails: string;
            distance_meters: number;
        }>
    >(`/rides/nearby-drivers?${params}`);

    // Convert meters → km for the UI
    return raw.map((d) => ({
        ...d,
        distanceKm: Math.round((d.distance_meters / 1000) * 100) / 100,
    }));
}

/**
 * Request a ride — matches a driver and creates the ride.
 * Calls POST /rides/request
 */
export async function requestRide(
    riderId: string,
    lat: number,
    lng: number
): Promise<Ride> {
    return apiFetch<Ride>("/rides/request", {
        method: "POST",
        body: JSON.stringify({ riderId, latitude: lat, longitude: lng }),
    });
}

// ─── Drivers ────────────────────────────────────────────────────────

/** List all drivers. Calls GET /drivers */
export async function getDrivers(): Promise<Driver[]> {
    return apiFetch<Driver[]>("/drivers");
}

/** List available drivers. Calls GET /drivers/available */
export async function getAvailableDrivers(): Promise<Driver[]> {
    return apiFetch<Driver[]>("/drivers/available");
}

/** Create a driver. Calls POST /drivers */
export async function createDriver(data: {
    userId: string;
    vehicleDetails: string;
    latitude: number;
    longitude: number;
}): Promise<Driver> {
    return apiFetch<Driver>("/drivers", {
        method: "POST",
        body: JSON.stringify(data),
    });
}
