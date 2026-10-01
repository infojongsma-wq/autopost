/**
 * Publiceren naar een map, rechtstreeks vanuit de browser.
 *
 * De eenvoudigste route naar de site die geen server nodig heeft: ICT zet een
 * netwerkmap klaar die door de webserver wordt geserveerd (en op de
 * redactie-pc's als schijf is gekoppeld), de redacteur wijst die map één keer
 * aan, en daarna schrijft de knop Publiceren het bestand er rechtstreeks in.
 *
 * Dit leunt op de File System Access API: Chrome en Edge hebben hem, Firefox
 * en Safari niet. Daar valt de editor terug op downloaden — hetzelfde bestand,
 * alleen zet iemand het dan met de hand in de map.
 */

/* De API zit nog niet in de standaard TypeScript-bibliotheek; dit is het
 * stukje dat we gebruiken, niet meer. */
interface SchrijfStroom {
  write(data: string): Promise<void>
  close(): Promise<void>
}
interface BestandGreep {
  createWritable(): Promise<SchrijfStroom>
}
export interface MapGreep {
  readonly name: string
  getFileHandle(naam: string, opties?: { create?: boolean }): Promise<BestandGreep>
  queryPermission?(opties?: { mode?: string }): Promise<PermissionState>
  requestPermission?(opties?: { mode?: string }): Promise<PermissionState>
}
declare global {
  interface Window {
    showDirectoryPicker?(opties?: { mode?: string; id?: string }): Promise<MapGreep>
  }
}

export function kanInMapPubliceren(): boolean {
  return typeof window.showDirectoryPicker === 'function'
}

/** Er zijn twee mappen met elk hun eigen rol: de publieke tijdlijnenmap en de
 *  werkmap voor onafgemaakte dossiers. Zelfde mechanisme, aparte keuze. */
export type MapDoel = 'publicatie' | 'werkmap'

/* 'map' is de sleutel van vóór de werkmap bestond; hernoemen zou ieders
 * onthouden publicatiemap kwijtmaken. */
const SLEUTELS: Record<MapDoel, string> = { publicatie: 'map', werkmap: 'werkmap' }

/* Binnen één sessie hoeft IndexedDB er maar één keer aan te pas te komen; en
 * in omgevingen waar een mapgreep niet te bewaren is (tests, afgeschermde
 * browsers) onthoudt dit de keuze tenminste tot de pagina sluit. */
const cache: Partial<Record<MapDoel, MapGreep>> = {}

/** De uitkomst zegt wat er gebeurd is; 'geannuleerd' is geen fout. */
export type PublicatieUitkomst =
  | { ok: true; map: string }
  | { ok: false; reden: 'geannuleerd' }
  | { ok: false; reden: 'geweigerd' }
  | { ok: false; reden: 'mislukt'; detail: string }

/**
 * Schrijft het bestand in de publicatiemap. Zonder onthouden map (of als de
 * toestemming is vervallen en opnieuw vragen niets oplevert) verschijnt de
 * mapkiezer; de keuze wordt onthouden voor de volgende keer.
 */
export function publiceerInMap(
  bestandsnaam: string,
  inhoud: string,
): Promise<PublicatieUitkomst> {
  return schrijfInMap('publicatie', bestandsnaam, inhoud)
}

export function bewaarInWerkmap(
  bestandsnaam: string,
  inhoud: string,
): Promise<PublicatieUitkomst> {
  return schrijfInMap('werkmap', bestandsnaam, inhoud)
}

async function schrijfInMap(
  doel: MapDoel,
  bestandsnaam: string,
  inhoud: string,
): Promise<PublicatieUitkomst> {
  let map = await onthoudenMap(doel)
  if (map && !(await magSchrijven(map))) map = null

  if (!map) {
    try {
      map = await window.showDirectoryPicker!({ mode: 'readwrite', id: doel })
    } catch (e) {
      // Wegklikken van de kiezer is een keuze, geen storing.
      if ((e as { name?: string } | null)?.name === 'AbortError') {
        return { ok: false, reden: 'geannuleerd' }
      }
      return { ok: false, reden: 'mislukt', detail: String(e) }
    }
    cache[doel] = map
    await bewaarMap(doel, map)
  }

  try {
    const bestand = await map.getFileHandle(bestandsnaam, { create: true })
    const stroom = await bestand.createWritable()
    await stroom.write(inhoud)
    await stroom.close()
    return { ok: true, map: map.name }
  } catch (e) {
    if ((e as { name?: string } | null)?.name === 'NotAllowedError') {
      return { ok: false, reden: 'geweigerd' }
    }
    return { ok: false, reden: 'mislukt', detail: String(e) }
  }
}

/** De naam van de onthouden map, voor op de knop. Null = nog geen map gekozen. */
export async function onthoudenMapNaam(doel: MapDoel = 'publicatie'): Promise<string | null> {
  const map = await onthoudenMap(doel)
  return map?.name ?? null
}

export async function vergeetMap(doel: MapDoel = 'publicatie'): Promise<void> {
  delete cache[doel]
  try {
    const db = await openDb()
    await new Promise<void>((klaar, mis) => {
      const t = db.transaction(STORE, 'readwrite')
      t.objectStore(STORE).delete(SLEUTELS[doel])
      t.oncomplete = () => klaar()
      t.onerror = () => mis(t.error)
    })
    db.close()
  } catch {
    /* geen opslag, dus ook niets te vergeten */
  }
}

/**
 * Een browser laat een eerder gegeven maptoestemming vervallen bij het
 * afsluiten; opnieuw vragen mag alleen vanuit een klik — en publiceren ís een
 * klik, dus dat komt uit.
 */
async function magSchrijven(map: MapGreep): Promise<boolean> {
  try {
    if ((await map.queryPermission?.({ mode: 'readwrite' })) === 'granted') return true
    return (await map.requestPermission?.({ mode: 'readwrite' })) === 'granted'
  } catch {
    return false
  }
}

/* De gekozen map overleeft het sluiten van de browser alleen via IndexedDB;
 * localStorage kan geen mapgreep bewaren. Lukt het bewaren niet, dan werkt
 * alles nog — de kiezer verschijnt dan gewoon elke keer opnieuw. */
const DB = 'tijdlijn-editor'
const STORE = 'publicatie'

function openDb(): Promise<IDBDatabase> {
  return new Promise((klaar, mis) => {
    const verzoek = indexedDB.open(DB, 1)
    verzoek.onupgradeneeded = () => {
      if (!verzoek.result.objectStoreNames.contains(STORE)) {
        verzoek.result.createObjectStore(STORE)
      }
    }
    verzoek.onsuccess = () => klaar(verzoek.result)
    verzoek.onerror = () => mis(verzoek.error)
  })
}

async function onthoudenMap(doel: MapDoel): Promise<MapGreep | null> {
  if (cache[doel]) return cache[doel]!
  try {
    const db = await openDb()
    const map = await new Promise<MapGreep | null>((klaar, mis) => {
      const t = db.transaction(STORE, 'readonly')
      const v = t.objectStore(STORE).get(SLEUTELS[doel])
      v.onsuccess = () => klaar((v.result as MapGreep | undefined) ?? null)
      v.onerror = () => mis(v.error)
    })
    db.close()
    if (map) cache[doel] = map
    return map
  } catch {
    return null
  }
}

async function bewaarMap(doel: MapDoel, map: MapGreep): Promise<void> {
  try {
    const db = await openDb()
    await new Promise<void>((klaar, mis) => {
      const t = db.transaction(STORE, 'readwrite')
      t.objectStore(STORE).put(map, SLEUTELS[doel])
      t.oncomplete = () => klaar()
      t.onerror = () => mis(t.error)
    })
    db.close()
  } catch {
    /* niet te bewaren (bijvoorbeeld in een test); de sessiecache vangt het op */
  }
}

/* Het adres van de tijdlijnenmap op de site — wat ICT eraan gekoppeld heeft.
 * Gewone tekst, dus localStorage volstaat. */
const ADRES_SLEUTEL = 'tijdlijn-editor:publicatieadres'

export function leesPublicatieadres(): string {
  try {
    return localStorage.getItem(ADRES_SLEUTEL) ?? ''
  } catch {
    return ''
  }
}

export function bewaarPublicatieadres(adres: string): void {
  try {
    localStorage.setItem(ADRES_SLEUTEL, adres.trim())
  } catch {
    /* dan onthoudt de browser het niet; het veld blijft gewoon werken */
  }
}


/* Wie geen werkmap wil, kiest één keer 'altijd downloaden'; daarna vraagt
 * Opslaan niets meer. Terugdraaien kan in het venster Opslaan als…. */
const VOORKEUR_SLEUTEL = 'tijdlijn-editor:opslagvoorkeur'

export function leesOpslagVoorkeur(): 'vraag' | 'download' {
  try {
    return localStorage.getItem(VOORKEUR_SLEUTEL) === 'download' ? 'download' : 'vraag'
  } catch {
    return 'vraag'
  }
}

export function bewaarOpslagVoorkeur(voorkeur: 'vraag' | 'download'): void {
  try {
    if (voorkeur === 'vraag') localStorage.removeItem(VOORKEUR_SLEUTEL)
    else localStorage.setItem(VOORKEUR_SLEUTEL, voorkeur)
  } catch {
    /* dan vraagt hij het gewoon nog eens */
  }
}
