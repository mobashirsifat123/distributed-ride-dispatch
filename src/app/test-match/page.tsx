"use client";

import { useState } from "react";
import { findNearbyDrivers, type NearbyDriver } from "@/lib/api";

// Default location: Dhaka center
const DEFAULT_LAT = 23.8103;
const DEFAULT_LNG = 90.4125;

export default function TestMatchPage() {
    const [drivers, setDrivers] = useState<NearbyDriver[]>([]);
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState<string | null>(null);
    const [lat, setLat] = useState(DEFAULT_LAT);
    const [lng, setLng] = useState(DEFAULT_LNG);

    const handleFindDrivers = async () => {
        setLoading(true);
        setError(null);
        try {
            const result = await findNearbyDrivers(lat, lng);
            setDrivers(result);
        } catch (err) {
            setError(err instanceof Error ? err.message : "Failed to find drivers");
        } finally {
            setLoading(false);
        }
    };

    return (
        <div className="min-h-screen bg-gradient-to-br from-slate-900 via-purple-900 to-slate-900 p-8">
            <div className="max-w-2xl mx-auto">
                <h1 className="text-4xl font-bold text-white mb-2">
                    🚗 Driver Matching Test
                </h1>
                <p className="text-purple-300 mb-8">
                    Find nearby available drivers in Dhaka
                </p>

                {/* Location Input */}
                <div className="bg-white/10 backdrop-blur-lg rounded-2xl p-6 mb-6 border border-white/20">
                    <h2 className="text-xl font-semibold text-white mb-4">
                        📍 Your Location
                    </h2>
                    <div className="grid grid-cols-2 gap-4 mb-4">
                        <div>
                            <label className="block text-purple-300 text-sm mb-1">
                                Latitude
                            </label>
                            <input
                                type="number"
                                step="0.0001"
                                value={lat}
                                onChange={(e) => setLat(parseFloat(e.target.value))}
                                className="w-full bg-white/5 border border-white/20 rounded-lg px-4 py-2 text-white focus:outline-none focus:ring-2 focus:ring-purple-500"
                            />
                        </div>
                        <div>
                            <label className="block text-purple-300 text-sm mb-1">
                                Longitude
                            </label>
                            <input
                                type="number"
                                step="0.0001"
                                value={lng}
                                onChange={(e) => setLng(parseFloat(e.target.value))}
                                className="w-full bg-white/5 border border-white/20 rounded-lg px-4 py-2 text-white focus:outline-none focus:ring-2 focus:ring-purple-500"
                            />
                        </div>
                    </div>

                    <button
                        onClick={handleFindDrivers}
                        disabled={loading}
                        className="w-full bg-gradient-to-r from-purple-600 to-pink-600 hover:from-purple-700 hover:to-pink-700 disabled:opacity-50 text-white font-semibold py-3 px-6 rounded-xl transition-all duration-200 transform hover:scale-[1.02] active:scale-[0.98]"
                    >
                        {loading ? (
                            <span className="flex items-center justify-center gap-2">
                                <svg
                                    className="animate-spin h-5 w-5"
                                    viewBox="0 0 24 24"
                                >
                                    <circle
                                        className="opacity-25"
                                        cx="12"
                                        cy="12"
                                        r="10"
                                        stroke="currentColor"
                                        strokeWidth="4"
                                        fill="none"
                                    />
                                    <path
                                        className="opacity-75"
                                        fill="currentColor"
                                        d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z"
                                    />
                                </svg>
                                Searching...
                            </span>
                        ) : (
                            "Find Nearby Drivers"
                        )}
                    </button>
                </div>

                {/* Error Display */}
                {error && (
                    <div className="bg-red-500/20 border border-red-500/50 rounded-xl p-4 mb-6">
                        <p className="text-red-300">❌ {error}</p>
                    </div>
                )}

                {/* Results */}
                {drivers.length > 0 && (
                    <div className="bg-white/10 backdrop-blur-lg rounded-2xl p-6 border border-white/20">
                        <h2 className="text-xl font-semibold text-white mb-4">
                            🚕 Nearby Drivers ({drivers.length})
                        </h2>
                        <ul className="space-y-3">
                            {drivers.map((driver, index) => (
                                <li
                                    key={driver.id}
                                    className="bg-white/5 rounded-xl p-4 border border-white/10 hover:border-purple-500/50 transition-colors"
                                >
                                    <div className="flex items-center justify-between">
                                        <div>
                                            <span className="text-2xl mr-3">
                                                {index === 0 ? "🥇" : index === 1 ? "🥈" : index === 2 ? "🥉" : "🚗"}
                                            </span>
                                            <span className="text-white font-medium">
                                                Driver
                                            </span>
                                            <p className="text-purple-300 text-sm mt-1 ml-10">
                                                {driver.vehicleDetails}
                                            </p>
                                        </div>
                                        <div className="text-right">
                                            <span className="text-2xl font-bold text-green-400">
                                                {driver.distanceKm}
                                            </span>
                                            <span className="text-green-300 text-sm ml-1">km</span>
                                        </div>
                                    </div>
                                </li>
                            ))}
                        </ul>
                    </div>
                )}

                {/* Empty State */}
                {drivers.length === 0 && !loading && !error && (
                    <div className="text-center text-purple-300 py-12">
                        <p className="text-6xl mb-4">🔍</p>
                        <p>Click the button above to find nearby drivers</p>
                    </div>
                )}
            </div>
        </div>
    );
}
