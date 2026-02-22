"use client";

import { useState } from "react";
import { findNearbyDrivers, requestRide, type NearbyDriver } from "@/lib/api";

// Default location: Dhaka center (Motijheel)
const DHAKA_CENTER = { lat: 23.8103, lng: 90.4125 };

export default function RidePage() {
    const [drivers, setDrivers] = useState<NearbyDriver[]>([]);
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState<string | null>(null);
    const [searched, setSearched] = useState(false);
    const [requestingId, setRequestingId] = useState<string | null>(null);

    const handleFindDrivers = async () => {
        setLoading(true);
        setError(null);
        setSearched(true);

        try {
            const result = await findNearbyDrivers(DHAKA_CENTER.lat, DHAKA_CENTER.lng);
            setDrivers(result);

            if (result.length === 0) {
                setError("No available drivers found within 10km");
            }
        } catch (err) {
            setError(err instanceof Error ? err.message : "Network error. Please check your connection.");
            setDrivers([]);
        } finally {
            setLoading(false);
        }
    };

    const handleRequestRide = async (driverUserId: string) => {
        setRequestingId(driverUserId);
        try {
            // TODO: Replace with actual riderId from auth context
            const ride = await requestRide("temp-rider-id", DHAKA_CENTER.lat, DHAKA_CENTER.lng);
            alert(`Ride ${ride.status === "MATCHED" ? "matched" : "requested"}! Ride ID: ${ride.id}`);
            // Refresh driver list
            await handleFindDrivers();
        } catch (err) {
            setError(err instanceof Error ? err.message : "Failed to request ride");
        } finally {
            setRequestingId(null);
        }
    };

    return (
        <div className="min-h-screen bg-gradient-to-b from-gray-900 via-gray-800 to-gray-900">
            {/* Header */}
            <header className="sticky top-0 z-10 bg-gray-900/80 backdrop-blur-lg border-b border-gray-700/50">
                <div className="px-4 py-4">
                    <h1 className="text-xl font-bold text-white flex items-center gap-2">
                        <span className="text-2xl">🚕</span> RideHail
                    </h1>
                    <p className="text-gray-400 text-sm mt-1">Dhaka, Bangladesh</p>
                </div>
            </header>

            <main className="px-4 py-6 max-w-lg mx-auto">
                {/* Location Card */}
                <div className="bg-gradient-to-br from-emerald-600 to-teal-700 rounded-2xl p-5 mb-6 shadow-xl">
                    <div className="flex items-center gap-3 mb-3">
                        <div className="w-10 h-10 bg-white/20 rounded-full flex items-center justify-center">
                            <span className="text-xl">📍</span>
                        </div>
                        <div>
                            <p className="text-white/70 text-xs uppercase tracking-wide">Your Location</p>
                            <p className="text-white font-semibold">Motijheel, Dhaka</p>
                        </div>
                    </div>
                    <div className="text-white/60 text-xs">
                        Lat: {DHAKA_CENTER.lat} | Lng: {DHAKA_CENTER.lng}
                    </div>
                </div>

                {/* Find Drivers Button */}
                <button
                    onClick={handleFindDrivers}
                    disabled={loading}
                    className="w-full bg-gradient-to-r from-violet-600 to-purple-600 hover:from-violet-700 hover:to-purple-700 disabled:from-gray-600 disabled:to-gray-700 text-white font-bold py-4 px-6 rounded-xl transition-all duration-300 transform hover:scale-[1.02] active:scale-[0.98] disabled:scale-100 shadow-lg shadow-purple-500/25 mb-6"
                >
                    {loading ? (
                        <span className="flex items-center justify-center gap-3">
                            <svg className="animate-spin h-5 w-5" viewBox="0 0 24 24">
                                <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" fill="none" />
                                <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z" />
                            </svg>
                            Searching...
                        </span>
                    ) : (
                        <span className="flex items-center justify-center gap-2">
                            <span className="text-xl">🔍</span>
                            Find Nearest Drivers
                        </span>
                    )}
                </button>

                {/* Error Message */}
                {error && (
                    <div className="bg-red-500/10 border border-red-500/30 rounded-xl p-4 mb-6">
                        <div className="flex items-center gap-3">
                            <span className="text-2xl">⚠️</span>
                            <p className="text-red-400 text-sm">{error}</p>
                        </div>
                    </div>
                )}

                {/* Results */}
                {drivers.length > 0 && (
                    <div className="space-y-3">
                        <h2 className="text-white font-semibold flex items-center gap-2 mb-4">
                            <span className="text-xl">🚗</span>
                            Available Drivers ({drivers.length})
                        </h2>
                        {drivers.map((driver, index) => (
                            <div
                                key={driver.id}
                                className="bg-gray-800/50 backdrop-blur border border-gray-700/50 rounded-xl p-4 hover:bg-gray-800/70 transition-colors"
                            >
                                <div className="flex items-center justify-between">
                                    <div className="flex items-center gap-3">
                                        <div className="w-12 h-12 bg-gradient-to-br from-amber-500 to-orange-600 rounded-full flex items-center justify-center text-white font-bold text-lg shadow-lg">
                                            {index === 0 ? "🥇" : index === 1 ? "🥈" : index === 2 ? "🥉" : `#${index + 1}`}
                                        </div>
                                        <div>
                                            <p className="text-white font-medium">Driver</p>
                                            <p className="text-gray-400 text-sm">{driver.vehicleDetails}</p>
                                        </div>
                                    </div>
                                    <div className="text-right">
                                        <p className="text-2xl font-bold text-emerald-400">{driver.distanceKm}</p>
                                        <p className="text-gray-500 text-xs uppercase">km away</p>
                                    </div>
                                </div>
                                <button
                                    onClick={() => handleRequestRide(driver.userId)}
                                    disabled={requestingId === driver.userId}
                                    className="w-full mt-4 bg-gray-700/50 hover:bg-emerald-600 disabled:bg-gray-700/50 disabled:opacity-50 text-white py-2.5 rounded-lg text-sm font-medium transition-colors"
                                >
                                    {requestingId === driver.userId ? "Requesting..." : "Request Ride"}
                                </button>
                            </div>
                        ))}
                    </div>
                )}

                {/* Empty State */}
                {searched && drivers.length === 0 && !loading && !error && (
                    <div className="text-center py-12">
                        <div className="text-6xl mb-4">🔍</div>
                        <p className="text-gray-400">No drivers available nearby</p>
                        <p className="text-gray-500 text-sm mt-2">Try again in a few moments</p>
                    </div>
                )}

                {/* Initial State */}
                {!searched && (
                    <div className="text-center py-12">
                        <div className="text-6xl mb-4">👆</div>
                        <p className="text-gray-400">Tap the button above to find drivers near you</p>
                    </div>
                )}
            </main>

            {/* Bottom Nav (Mobile-first design) */}
            <nav className="fixed bottom-0 left-0 right-0 bg-gray-900/90 backdrop-blur-lg border-t border-gray-800 px-6 py-3">
                <div className="flex justify-around max-w-lg mx-auto">
                    <button className="flex flex-col items-center text-violet-400">
                        <span className="text-xl">🏠</span>
                        <span className="text-xs mt-1">Home</span>
                    </button>
                    <button className="flex flex-col items-center text-gray-500">
                        <span className="text-xl">📜</span>
                        <span className="text-xs mt-1">History</span>
                    </button>
                    <button className="flex flex-col items-center text-gray-500">
                        <span className="text-xl">👤</span>
                        <span className="text-xs mt-1">Profile</span>
                    </button>
                </div>
            </nav>
        </div>
    );
}
