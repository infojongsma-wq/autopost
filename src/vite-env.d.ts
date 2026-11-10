/// <reference types="vite/client" />

// `inert` bestaat in de browser maar zit nog niet in de React 18-typings.
// Kaarten die niet in beeld zijn worden ermee buiten het toetsenbordbereik
// gehouden — nodig zodra kaarten knoppen en links krijgen.
import 'react'
declare module 'react' {
  interface HTMLAttributes<T> {
    inert?: string | undefined
  }
}

// Dit bestand is een module (zie de import hierboven), dus de omgeving moet
// via `declare global` worden uitgebreid.
declare global {
  interface ImportMetaEnv {
    /** PostHog project API key voor de kijkmeting; zie src/meting/instellingen.ts. */
    readonly VITE_POSTHOG_KEY?: string
    readonly VITE_POSTHOG_HOST?: string
  }
}
