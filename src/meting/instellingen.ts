/**
 * Kijkmeting van gepubliceerde tijdlijnen, via PostHog (EU).
 *
 * De ene plek waar de sleutel staat. Bij het bouwen kan hij ook van buiten
 * komen, als omgevingsvariabele VITE_POSTHOG_KEY — zo zet de beheerder of
 * Vercel hem erin zonder de code aan te raken. Staat er niets of nog de
 * voorbeeldwaarde, dan meet een tijdlijn gewoon niets.
 *
 * De project API key (begint met phc_) is openbaar: hij kan alleen gegevens
 * versturen, niet uitlezen. Hij mag dus in de gepubliceerde pagina staan.
 */
export const POSTHOG_KEY: string = import.meta.env.VITE_POSTHOG_KEY || 'phc_yAm6qJAgzES57J92XkmJjtiPsf5XwAVS3hNgdLwkg7mb'

/** De EU-server van PostHog. */
export const POSTHOG_HOST: string = import.meta.env.VITE_POSTHOG_HOST || 'https://eu.i.posthog.com'

/** De meetmomenten, in seconden dat de tijdlijn echt in beeld was. */
export const MOMENTEN = [15, 60] as const
