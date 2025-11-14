/**
 * This file centralizes all application configuration for easy management.
 * 
 * To run the app locally, create a `.env.local` file in the root of your project
 * and add the necessary environment variables.
 *
 * Example `.env.local` file:
 * ```
 * VITE_GEMINI_API_KEY=your_google_gemini_api_key
 * VITE_OPENROUTESERVICE_API_KEY=your_open_route_service_api_key
 * ```
 */

// Helper to safely read environment variables from Vite's `import.meta.env`.
// This is a common pattern in Vite projects. The `any` cast is a workaround
// for TypeScript environments where Vite's client types might not be fully recognized.
const getEnv = (key: string): string | undefined => {
    return (import.meta as any).env?.[key];
};

const config = {
    /**
     * The API key for the Google Gemini API.
     * It prioritizes the key injected by the AI Studio environment (`process.env.API_KEY`)
     * and falls back to the key from Vite's `.env.local` file for local development.
     */
    geminiApiKey:
        (typeof process !== 'undefined' && process.env && process.env.API_KEY) ||
        getEnv('VITE_GEMINI_API_KEY'),

    /**
     * The API key for OpenRouteService, used for map routing and autocomplete.
     * It prioritizes the key from Vite's `.env.local` file and uses a public
     * fallback key for demo purposes if no key is provided.
     */
    openRouteServiceApiKey:
        getEnv('VITE_OPENROUTESERVICE_API_KEY') ||
        '5b3ce3597851110001cf6248a7f147231c7247cb98339c7512752538', // Public fallback key
};

export default config;