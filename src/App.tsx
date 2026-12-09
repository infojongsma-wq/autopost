import { useCallback, useEffect, useRef, useState } from 'react'
import type { Card, Settings, Theme, TimelineDoc } from './model/types'
import {
  emptyCard,
  emptyDoc,
  orderedCards,
  verplaatsKaart,
  voegKaartToe,
  zetVolgorde,
} from './model/doc'
import { useHistory, MAX_STEPS } from './model/history'
import {
  autosave,
  clearAutosave,
  loadAutosave,
  openFromFile,
  bewaarBestand,
  safeFileName,
  saveToFile,
} from './model/storage'
import { demoDoc } from './model/demo'
import { embedCode, maakEmbed } from './model/embed'
import {
  bewaarInWerkmap,
  bewaarOpslagVoorkeur,
  bewaarPublicatieadres,
  kanInMapPubliceren,
  leesOpslagVoorkeur,
  leesPublicatieadres,
  onthoudenMapNaam,
  publiceerInMap,
  vergeetMap,
} from './model/publicatie'
import { CardList } from './ui/CardList'
import { CardForm } from './ui/CardForm'
import { SettingsPanel } from './ui/SettingsPanel'
import { CardStylePanel } from './ui/CardStylePanel'
import { Preview } from './ui/Preview'
import { Player } from './player/Player'
import { Button } from './ui/controls'
import { HulpInhoud } from './ui/Help'
import './styles/app.css'

/** Invoervelden zonder eigen ongedaan-maken; daar mag Ctrl+Z van ons zijn. */
const GEEN_TEKSTVELD = new Set([
  'range',
  'checkbox',
  'radio',
  'button',
  'submit',
  'reset',
  'color',
  'file',
  'image',
])

type Tab = 'inhoud' | 'kaart' | 'tijdlijn'

export function App() {
  const bewaard = useRef(loadAutosave()).current
  const history = useHistory<TimelineDoc>(bewaard ?? emptyDoc())
  const doc = history.value

  const [selectedId, setSelectedId] = useState<string | null>(
    () => (bewaard?.cards[0]?.id ?? null),
  )
  const [tab, setTab] = useState<Tab>('inhoud')
  const [bekijk, setBekijk] = useState(false)
  const [help, setHelp] = useState(false)
  /** Het gebouwde embed-bestand; null = dialoog dicht. */
  const [embed, setEmbed] = useState<{ bestandsnaam: string; html: string } | null>(null)
  /** Wat er met het bestand gebeurd is: in de map gezet, gedownload, of fout. */
  const [embedStatus, setEmbedStatus] = useState<string | null>(null)
  /** De naam van de onthouden publicatiemap, voor op de knop. */
  const [mapNaam, setMapNaam] = useState<string | null>(null)
  /** Het adres van de tijdlijnenmap op de site; maakt de iframe-code af. */
  const [basisUrl, setBasisUrl] = useState(() => leesPublicatieadres())
  /** Het document dat op een plek wacht: de keuzedialoog voor het opslaan. */
  const [opslaanKeuze, setOpslaanKeuze] = useState<TimelineDoc | null>(null)
  /** Waar Opslaan op dit moment heen gaat, voor de voetnoot in Opslaan als…. */
  const [opslagInfo, setOpslagInfo] = useState<string | null>(null)
  /** Vraagt om een naam. Onthoudt wat er daarna moet gebeuren, zodat 'Opslaan'
   *  op een naamloze tijdlijn niet doodloopt maar eerst de naam vraagt en dan
   *  alsnog opslaat. */
  const [vraagNaam, setVraagNaam] = useState<'opslaan' | 'embed' | null>(null)
  const [naamInvoer, setNaamInvoer] = useState('')
  const [melding, setMelding] = useState<string | null>(null)
  const bestandRef = useRef<HTMLInputElement>(null)
  // Eén melding over mislukt bewaren is genoeg; hem elke wijziging herhalen
  // maakt de editor onbruikbaar.
  const opslagGemeld = useRef(false)
  const opruimen = useRef<(() => void) | null>(null)

  // Tussentijds bewaren, maar niet bij elke toetsaanslag: het document bevat de
  // foto's als tekst, dus het omzetten kost bij een vol dossier al gauw een paar
  // megabyte werk. Ruim wachten en het dan in een rustig moment doen houdt het
  // typen soepel. Mislukt het, dan melden we het één keer en blijven we het niet
  // elke ronde herhalen.
  useEffect(() => {
    const bewaar = () => {
      const resultaat = autosave(doc)
      if (resultaat.ok) {
        opslagGemeld.current = false
      } else if (!opslagGemeld.current) {
        opslagGemeld.current = true
        setMelding(resultaat.reason)
      }
    }

    const timer = setTimeout(() => {
      if (typeof requestIdleCallback === 'function') {
        const idle = requestIdleCallback(bewaar, { timeout: 2000 })
        opruimen.current = () => cancelIdleCallback(idle)
      } else {
        bewaar()
      }
    }, 1500)

    return () => {
      clearTimeout(timer)
      opruimen.current?.()
      opruimen.current = null
    }
  }, [doc])

  const selected =
    doc.cards.find((c) => c.id === selectedId) ?? orderedCards(doc)[0] ?? null

  /**
   * De voorvertoning kiest een andere kaart. Stond de cursor in een veld van
   * het bewerkpaneel, dan gaat hij naar hetzelfde veld van de nieuwe kaart —
   * anders verdwijnt hij met het oude formulier en loopt wat je daarna typt
   * stilletjes in het niets.
   */
  const paneelRef = useRef<HTMLDivElement>(null)
  const veldNaWissel = useRef<string | null>(null)
  const huidigeSelectie = useRef<string | null>(null)
  huidigeSelectie.current = selected?.id ?? null
  const volgVoorvertoning = useCallback((id: string) => {
    if (id === huidigeSelectie.current) return
    const actief = document.activeElement
    if (actief instanceof HTMLElement && paneelRef.current?.contains(actief)) {
      veldNaWissel.current = actief.closest('.fld')?.querySelector('.fld-label')?.textContent ?? ''
    }
    setSelectedId(id)
  }, [])
  useEffect(() => {
    const label = veldNaWissel.current
    const paneel = paneelRef.current
    if (label === null || !paneel) return
    veldNaWissel.current = null
    const veld = Array.from(paneel.querySelectorAll('.fld')).find(
      (f) => f.querySelector('.fld-label')?.textContent === label,
    )
    const doel = veld?.querySelector<HTMLElement>('input, textarea, select, [contenteditable]') ?? paneel
    doel.focus({ preventScroll: true })
  }, [selected?.id])

  const patchCard = useCallback(
    (patch: Partial<Card>, label?: string) => {
      if (!selected) return
      // Een patch die niets verandert — de blur van een tekstveld, een klik op
      // een al gekozen optie — hoort geen geschiedenis-stap te worden: die
      // stap is leeg én gooit de redo-stapel weg.
      if (Object.keys(patch).every((k) => Object.is(patch[k as keyof Card], selected[k as keyof Card]))) {
        return
      }
      history.set(
        (huidig) => ({
          ...huidig,
          cards: huidig.cards.map((c) => (c.id === selected.id ? { ...c, ...patch } : c)),
        }),
        label ? `${selected.id}:${label}` : undefined,
      )
    },
    [history, selected],
  )

  /** Een melding die vanzelf weer weggaat; voor successen, niet voor fouten. */
  const flits = useCallback((tekst: string) => {
    setMelding(tekst)
    setTimeout(() => setMelding((huidig) => (huidig === tekst ? null : huidig)), 5000)
  }, [])

  const voegToe = useCallback(() => {
    const kaart = emptyCard(doc.cards.length === 0 ? 'title' : 'image-text')
    const na = selected?.id ?? null
    history.set((huidig) => voegKaartToe(huidig, kaart, na))
    setSelectedId(kaart.id)
    setTab('inhoud')
  }, [history, doc.cards.length, selected])

  const verwijder = useCallback(
    (id: string) => {
      const kaart = doc.cards.find((c) => c.id === id)
      const naam = kaart?.title?.trim()
      const zeker = window.confirm(
        naam
          ? `"${naam}" verwijderen?\n\nJe kunt dit ongedaan maken met Ctrl+Z.`
          : 'Deze kaart verwijderen?\n\nJe kunt dit ongedaan maken met Ctrl+Z.',
      )
      if (!zeker) return
      // De buurkaart wordt geselecteerd, niet de eerste: anders springt de
      // voorvertoning na elke verwijdering terug naar het begin.
      const volgorde = orderedCards(doc)
      const plek = volgorde.findIndex((c) => c.id === id)
      const buur = volgorde[plek + 1] ?? volgorde[plek - 1] ?? null
      history.set((huidig) => ({ ...huidig, cards: huidig.cards.filter((c) => c.id !== id) }))
      if (selected?.id === id) setSelectedId(buur?.id ?? null)
    },
    [history, doc, selected],
  )

  /** Slepen in de lijst. De eerste keer zet dat de eigen volgorde aan; dat
   *  verdient een woord uitleg, anders lijkt de datum ineens niets meer te doen. */
  const verplaats = useCallback(
    (id: string, naar: number) => {
      const wasDatum = doc.settings.order !== 'manual'
      history.set((huidig) => verplaatsKaart(huidig, id, naar))
      // De verplaatste kaart wordt de geselecteerde: zo laat de voorvertoning
      // meteen zien waar hij in het verhaal terechtkwam.
      setSelectedId(id)
      if (wasDatum) {
        flits('Eigen volgorde: de kaarten staan nu waar jij ze neerzet. Met ‘Op datum zetten’ boven de lijst gaat alles terug op datum.')
      }
    },
    [history, doc.settings.order, flits],
  )

  const kiesVolgorde = useCallback(
    (keuze: 'asc' | 'desc' | 'manual') => {
      if (zetVolgorde(doc, keuze) === doc) return
      history.set((huidig) => zetVolgorde(huidig, keuze))
    },
    [history, doc],
  )

  const patchSettings = useCallback(
    (patch: Partial<Settings>) => {
      if (Object.keys(patch).every((k) => Object.is(patch[k as keyof Settings], doc.settings[k as keyof Settings]))) {
        return
      }
      history.set((huidig) => ({ ...huidig, settings: { ...huidig.settings, ...patch } }))
    },
    [history, doc.settings],
  )

  const patchTheme = useCallback(
    (patch: Partial<Theme>) => {
      if (Object.keys(patch).every((k) => Object.is(patch[k as keyof Theme], doc.theme[k as keyof Theme]))) {
        return
      }
      // Label per veld: schuiven binnen één kleur voegt samen, maar een
      // wijziging van accent en daarna achtergrond blijven aparte stappen.
      history.set(
        (huidig) => ({ ...huidig, theme: { ...huidig.theme, ...patch } }),
        `kleur:${Object.keys(patch).sort().join(',')}`,
      )
    },
    [history, doc.theme],
  )

  const nieuw = useCallback(() => {
    if (doc.cards.length > 0 && !window.confirm('Nieuwe tijdlijn beginnen? Niet-opgeslagen werk gaat verloren.')) {
      return
    }
    clearAutosave()
    history.reset(emptyDoc())
    setSelectedId(null)
    setMelding(null)
  }, [history, doc.cards.length])

  const laadVoorbeeld = useCallback(async () => {
    if (doc.cards.length > 0 && !window.confirm('Het voorbeelddossier laden? Je huidige tijdlijn wordt vervangen.')) {
      return
    }
    try {
      // Het voorbeeld staat als bestand naast de app en wordt pas hier
      // opgehaald; zie demoDoc().
      const voorbeeld = await demoDoc()
      history.reset(voorbeeld)
      setSelectedId(voorbeeld.cards[0]?.id ?? null)
      setMelding(null)
    } catch {
      setMelding('Het voorbeelddossier kon niet geladen worden.')
    }
  }, [history, doc.cards.length])

  const open = useCallback(
    async (file: File | undefined) => {
      if (!file) return
      try {
        const geladen = await openFromFile(file)
        history.reset(geladen)
        setSelectedId(geladen.cards[0]?.id ?? null)
        setMelding(null)
      } catch (e) {
        setMelding(e instanceof Error ? e.message : 'Dit bestand kon niet geopend worden.')
      } finally {
        if (bestandRef.current) bestandRef.current.value = ''
      }
    },
    [history],
  )

  /**
   * Opslaan: in de werkmap als die gekozen is, anders eerst vragen waar.
   * Wie 'altijd downloaden' koos, of een browser zonder mapondersteuning
   * gebruikt, krijgt gewoon de download van altijd.
   */
  const slaOp = useCallback(
    async (welk: TimelineDoc) => {
      if (!kanInMapPubliceren() || leesOpslagVoorkeur() === 'download') {
        await saveToFile(welk)
        return
      }
      const bekend = await onthoudenMapNaam('werkmap').catch(() => null)
      if (!bekend) {
        setOpslaanKeuze(welk)
        return
      }
      const naam = safeFileName(welk.name) + '.tijdlijn.json'
      const uitkomst = await bewaarInWerkmap(naam, JSON.stringify(welk, null, 2))
      if (uitkomst.ok) {
        flits(`Opgeslagen in de map “${uitkomst.map}” als ${naam}.`)
      } else if (uitkomst.reden !== 'geannuleerd') {
        // De werkmap weigerde; het werk mag daar niet op wachten.
        await saveToFile(welk)
        setMelding('Opslaan in de werkmap lukte niet; het bestand is gedownload.')
      }
    },
    [flits],
  )

  /** De keuze uit de dialoog: werkmap aanwijzen, of (voortaan) downloaden. */
  const kiesWerkmap = useCallback(async () => {
    const welk = opslaanKeuze
    if (!welk) return
    const naam = safeFileName(welk.name) + '.tijdlijn.json'
    const uitkomst = await bewaarInWerkmap(naam, JSON.stringify(welk, null, 2))
    if (uitkomst.ok) {
      setOpslaanKeuze(null)
      flits(`Opgeslagen in de map “${uitkomst.map}” als ${naam}.`)
    } else if (uitkomst.reden !== 'geannuleerd') {
      setOpslaanKeuze(null)
      await saveToFile(welk)
      setMelding('Opslaan in de werkmap lukte niet; het bestand is gedownload.')
    }
    // Geannuleerd: de kiezer weggeklikt; de dialoog blijft staan.
  }, [opslaanKeuze, flits])

  const kiesDownload = useCallback(
    async (voortaan: boolean) => {
      const welk = opslaanKeuze
      if (!welk) return
      if (voortaan) bewaarOpslagVoorkeur('download')
      setOpslaanKeuze(null)
      await saveToFile(welk)
    },
    [opslaanKeuze],
  )

  /** Waar gaat Opslaan nu heen? Voor de voetnoot in Opslaan als…. */
  const vernieuwOpslagInfo = useCallback(async () => {
    if (!kanInMapPubliceren()) return setOpslagInfo(null)
    if (leesOpslagVoorkeur() === 'download') return setOpslagInfo('je downloads')
    const naam = await onthoudenMapNaam('werkmap').catch(() => null)
    setOpslagInfo(naam ? `de map “${naam}”` : 'een plek die bij het opslaan wordt gevraagd')
  }, [])

  const wijzigOpslag = useCallback(async () => {
    await vergeetMap('werkmap')
    bewaarOpslagVoorkeur('vraag')
    void vernieuwOpslagInfo()
  }, [vernieuwOpslagInfo])

  /**
   * Exporteert de tijdlijn als embed en laat daarna zien hoe je hem plaatst.
   * De iframe-code erbij, want zonder die regel heeft het bestand geen nut en
   * gaat de redacteur hem toch ergens opzoeken.
   */
  const exporteer = useCallback(
    async (welk: TimelineDoc = doc) => {
      try {
        // Het bestand wordt hier alvast gebouwd; de dialoog kiest daarna wat
        // ermee gebeurt — in de map zetten of downloaden.
        const gebouwd = await maakEmbed(welk)
        setEmbedStatus(null)
        setEmbed(gebouwd)
        setMapNaam(await onthoudenMapNaam().catch(() => null))
      } catch (e) {
        setMelding(e instanceof Error ? e.message : 'Het exporteren is niet gelukt.')
      }
    },
    [doc],
  )

  const publiceer = useCallback(async () => {
    if (!embed) return
    const uitkomst = await publiceerInMap(embed.bestandsnaam, embed.html)
    if (uitkomst.ok) {
      setMapNaam(uitkomst.map)
      setEmbedStatus(`Staat in de map “${uitkomst.map}” als ${embed.bestandsnaam}.`)
    } else if (uitkomst.reden === 'geweigerd') {
      setEmbedStatus('De browser kreeg geen toestemming om in de map te schrijven. Kies de map opnieuw, of download het bestand.')
    } else if (uitkomst.reden === 'mislukt') {
      setEmbedStatus('Het schrijven in de map is niet gelukt. Download het bestand als uitweg.')
    }
    // Geannuleerd: de kiezer weggeklikt. Dat is een keuze, geen melding waard.
  }, [embed])

  const downloadEmbed = useCallback(async () => {
    if (!embed) return
    await bewaarBestand(embed.bestandsnaam, embed.html, 'text/html')
    setEmbedStatus(`${embed.bestandsnaam} staat in je downloads.`)
  }, [embed])

  const andereMap = useCallback(async () => {
    await vergeetMap()
    setMapNaam(null)
  }, [])

  /** Opent de naamvraag; met een naam die er al is als beginwaarde. */
  const vraag = useCallback(
    (waarvoor: 'opslaan' | 'embed') => {
      setNaamInvoer(doc.name)
      setVraagNaam(waarvoor)
      if (waarvoor === 'opslaan') void vernieuwOpslagInfo()
    },
    [doc.name, vernieuwOpslagInfo],
  )

  /**
   * Opslaan of exporteren, maar nooit zonder naam.
   *
   * De naam staat in de balk bovenaan en bepaalt hoe het bestand gaat heten.
   * Wie hem overslaat kreeg een bestand dat 'tijdlijn' heette, en na drie
   * dossiers weet niemand meer welke welke is.
   */
  const bewaarOfVraag = useCallback(
    (waarvoor: 'opslaan' | 'embed') => {
      if (!doc.name.trim()) {
        vraag(waarvoor)
        return
      }
      if (waarvoor === 'embed') void exporteer()
      else void slaOp(doc)
    },
    [doc, vraag, exporteer, slaOp],
  )

  /** De naam vastleggen en doen waar het om begonnen was. Het bijgewerkte
   *  document gaat expliciet mee: de opgeslagen versie in `doc` loopt hier nog
   *  een tekening achter. */
  const bevestigNaam = useCallback(() => {
    const naam = naamInvoer.trim()
    if (!naam) return
    // Alleen een stap in de geschiedenis als er echt iets verandert; een
    // lege stap wist de opnieuw-stapel en dat merk je pas als Ctrl+Shift+Z
    // niets meer doet.
    const bijgewerkt = naam === doc.name ? doc : { ...doc, name: naam }
    if (bijgewerkt !== doc) history.set(() => bijgewerkt, 'naam')
    const waarvoor = vraagNaam
    setVraagNaam(null)
    if (waarvoor === 'embed') void exporteer(bijgewerkt)
    else if (waarvoor === 'opslaan') void slaOp(bijgewerkt)
  }, [naamInvoer, doc, history, vraagNaam, exporteer, slaOp])

  const codeRef = useRef<HTMLTextAreaElement>(null)
  const [gekopieerd, setGekopieerd] = useState(false)
  /** Terugvalmelding bij het kopiëren; in de dialoog zelf, want de banner
   *  bovenaan ligt achter de dialoogwaas en is dan onleesbaar én onklikbaar. */
  const [kopieerHint, setKopieerHint] = useState<string | null>(null)

  /**
   * De code naar het klembord.
   *
   * `navigator.clipboard` bestaat alleen op https en op localhost. Draait de
   * editor straks op een intern adres zonder certificaat, dan is hij er niet en
   * deed de knop stilletjes niets. Dan selecteren we de tekst, zodat Ctrl+C het
   * alsnog doet en zichtbaar is wat er gebeurt.
   */
  const kopieer = useCallback(async () => {
    const tekst = codeRef.current?.value ?? ''
    try {
      if (!navigator.clipboard) throw new Error('geen klembord')
      await navigator.clipboard.writeText(tekst)
      setGekopieerd(true)
      setTimeout(() => setGekopieerd(false), 2000)
    } catch {
      codeRef.current?.select()
      setKopieerHint('Kopiëren kan hier niet automatisch. De code is geselecteerd — druk op Ctrl+C.')
    }
  }, [])

  const volledigRef = useRef<HTMLDivElement>(null)
  const bekijkKnopRef = useRef<HTMLButtonElement>(null)
  const embedRef = useRef<HTMLDivElement>(null)
  const embedKnopRef = useRef<HTMLButtonElement>(null)
  const naamRef = useRef<HTMLDivElement>(null)
  const helpRef = useRef<HTMLDivElement>(null)
  const keuzeRef = useRef<HTMLDivElement>(null)
  const helpKnopRef = useRef<HTMLButtonElement>(null)
  const naamVeldRef = useRef<HTMLInputElement>(null)
  const opslaanKnopRef = useRef<HTMLButtonElement>(null)

  useDialoog(bekijk, volledigRef, () => setBekijk(false), bekijkKnopRef)
  useDialoog(
    embed !== null,
    embedRef,
    () => {
      setEmbed(null)
      setKopieerHint(null)
    },
    embedKnopRef,
  )
  useDialoog(vraagNaam !== null, naamRef, () => setVraagNaam(null), opslaanKnopRef)
  useDialoog(help, helpRef, () => setHelp(false), helpKnopRef)
  useDialoog(opslaanKeuze !== null, keuzeRef, () => setOpslaanKeuze(null), opslaanKnopRef)

  // Sneltoetsen. Niet onderscheppen terwijl iemand in een tekstveld typt —
  // daar heeft de browser zijn eigen ongedaan-maken.
  useEffect(() => {
    const opToets = (e: KeyboardEvent) => {
      const mod = e.metaKey || e.ctrlKey
      if (!mod) return
      const doel = e.target as HTMLElement | null
      // Alleen in een véld waar je tekst typt houdt de browser zijn eigen
      // ongedaan-maken bij; daar moeten we van afblijven. Een schuifregelaar of
      // een selectievakje is ook een <input>, maar heeft dat niet — daar deed
      // Ctrl+Z dus helemaal niets, precies op het moment dat je het nodig hebt.
      const inTekstveld =
        doel?.isContentEditable === true ||
        doel?.tagName === 'TEXTAREA' ||
        (doel?.tagName === 'INPUT' && !GEEN_TEKSTVELD.has((doel as HTMLInputElement).type))
      if (e.key.toLowerCase() === 'z' && !inTekstveld) {
        e.preventDefault()
        if (e.shiftKey) history.redo()
        else history.undo()
      }
      if (e.key.toLowerCase() === 's') {
        e.preventDefault()
        // Staat de naamvraag al open, dan zou opnieuw vragen het veld
        // terugzetten op de oude naam — en is wat je net typte weg.
        if (vraagNaam !== null) return
        if (e.shiftKey) vraag('opslaan')
        else bewaarOfVraag('opslaan')
      }
    }
    window.addEventListener('keydown', opToets)
    return () => window.removeEventListener('keydown', opToets)
  }, [history, doc, vraag, bewaarOfVraag, vraagNaam])

  return (
    <div className="shell">
      <header className="topbar">
        <span className="brand" aria-label="RTV Oost">
          oost
        </span>
        <input
          className="docname"
          value={doc.name}
          placeholder="Naam van de tijdlijn…"
          aria-label="Naam van de tijdlijn"
          title="Deze naam komt op het bestand te staan"
          onChange={(e) =>
            history.set((huidig) => ({ ...huidig, name: e.target.value }), 'naam')
          }
        />

        <div className="topbar-group">
          <Button onClick={history.undo} disabled={!history.canUndo} title={`Ongedaan maken (tot ${MAX_STEPS} stappen) — Ctrl+Z`}>
            ↩ Ongedaan
          </Button>
          <Button onClick={history.redo} disabled={!history.canRedo} title="Opnieuw — Ctrl+Shift+Z">
            ↪ Opnieuw
          </Button>
        </div>

        <div className="topbar-group topbar-right">
          <button
            type="button"
            className="btn btn-primary"
            ref={bekijkKnopRef}
            onClick={() => setBekijk(true)}
            title="De hele tijdlijn schermvullend, zoals het publiek hem ziet"
          >
            ▶ Bekijken
          </button>
          <button
            type="button"
            className="btn"
            ref={helpKnopRef}
            onClick={() => setHelp(true)}
            title="Gebruiksaanwijzing"
          >
            Help
          </button>
          <Button onClick={() => void laadVoorbeeld()} title="Vult de editor met het voorbeelddossier">
            Voorbeeld
          </Button>
          <Button onClick={nieuw}>Nieuw</Button>
          <Button onClick={() => bestandRef.current?.click()}>Openen</Button>
          <button
            type="button"
            className="btn"
            ref={embedKnopRef}
            onClick={() => bewaarOfVraag('embed')}
            title="Maakt één HTML-bestand dat je met een iframe op de site zet"
          >
            Embed
          </button>
          <Button onClick={() => vraag('opslaan')} title="Opslaan onder een andere naam — Ctrl+Shift+S">
            Opslaan als…
          </Button>
          <button
            type="button"
            className="btn btn-primary"
            ref={opslaanKnopRef}
            onClick={() => bewaarOfVraag('opslaan')}
            title="Ctrl+S"
          >
            Opslaan
          </button>
          <input
            ref={bestandRef}
            type="file"
            accept=".json,application/json"
            hidden
            onChange={(e) => void open(e.target.files?.[0])}
          />
        </div>
      </header>

      {melding && (
        <div className="banner" role="status">
          <span>{melding}</span>
          <button type="button" onClick={() => setMelding(null)} aria-label="Melding sluiten">
            ×
          </button>
        </div>
      )}

      {bekijk && (
        <div
          className="volledig"
          role="dialog"
          aria-modal="true"
          aria-label="Voorvertoning"
          ref={volledigRef}
          tabIndex={-1}
        >
          <div className="volledig-bar">
            <span className="volledig-naam">{doc.name}</span>
            {/* Esc werkt niet zolang de focus in een HTML-graphic staat: toetsen
                in dat afgeschermde kader bereiken de editor niet. De knop wel. */}
            <span className="volledig-hint">Zo ziet het publiek de tijdlijn — Esc of Sluiten om terug te gaan</span>
            <Button onClick={() => setBekijk(false)} title="Sluiten (Esc)">
              Sluiten
            </Button>
          </div>
          <div className="volledig-speler">
            {/* Zonder focusCardId: hier begin je bij het begin van het verhaal,
                niet bij de kaart die je toevallig aan het bewerken was. */}
            <Player doc={doc} />
          </div>
        </div>
      )}

      {opslaanKeuze !== null && (
        <div
          className="embed-waas"
          role="dialog"
          aria-modal="true"
          aria-label="Waar wil je opslaan?"
          ref={keuzeRef}
          tabIndex={-1}
        >
          <div className="embed-doos is-smal">
            <h2 className="embed-kop">Waar wil je opslaan?</h2>
            <p className="embed-uitleg">
              Eén bestand met alles erin, ook de foto's. In de werkmap kan een
              collega er later mee verder; de keuze wordt onthouden en daarna is
              opslaan één klik.
            </p>
            <div className="embed-acties">
              <Button onClick={() => void kiesWerkmap()} variant="primary">
                Kies de werkmap…
              </Button>
              <Button onClick={() => void kiesDownload(false)}>Download het bestand</Button>
            </div>
            <div className="embed-knoppen">
              <button
                type="button"
                className="embed-andere"
                onClick={() => void kiesDownload(true)}
              >
                voortaan altijd downloaden
              </button>
            </div>
          </div>
        </div>
      )}

      {help && (
        <div
          className="embed-waas"
          role="dialog"
          aria-modal="true"
          aria-label="Gebruiksaanwijzing"
          ref={helpRef}
          tabIndex={-1}
        >
          <div className="embed-doos hulp-doos">
            <h2 className="embed-kop">Gebruiksaanwijzing</h2>
            <HulpInhoud />
            <div className="embed-knoppen">
              <Button onClick={() => setHelp(false)} variant="primary" title="Sluiten (Esc)">
                Sluiten
              </Button>
            </div>
          </div>
        </div>
      )}

      {vraagNaam !== null && (
        <div
          className="embed-waas"
          role="dialog"
          aria-modal="true"
          aria-label="Naam van de tijdlijn"
          ref={naamRef}
          tabIndex={-1}
        >
          <div className="embed-doos is-smal">
            <h2 className="embed-kop">
              {vraagNaam === 'embed' ? 'Onder welke naam publiceren?' : 'Opslaan als…'}
            </h2>
            <p className="embed-uitleg">
              De naam komt boven in de balk te staan en bepaalt hoe het bestand gaat
              heten. Kies iets waaraan je het dossier over een half jaar herkent.
            </p>
            <input
              className="inp"
              ref={naamVeldRef}
              value={naamInvoer}
              placeholder="Bijvoorbeeld: Droogte in Overijssel"
              aria-label="Naam van de tijdlijn"
              autoFocus
              onChange={(e) => setNaamInvoer(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  e.preventDefault()
                  bevestigNaam()
                }
              }}
            />
            <p className="embed-bestandsnaam">
              Wordt opgeslagen als{' '}
              <code>
                {safeFileName(naamInvoer)}
                {vraagNaam === 'embed' ? '.html' : '.tijdlijn.json'}
              </code>
            </p>
            {vraagNaam === 'opslaan' && opslagInfo && (
              <p className="embed-hint-zacht">
                Opslaan gaat naar {opslagInfo}.{' '}
                <button type="button" className="embed-andere" onClick={() => void wijzigOpslag()}>
                  wijzig
                </button>
              </p>
            )}
            <div className="embed-knoppen">
              <Button onClick={() => setVraagNaam(null)} title="Sluiten (Esc)">
                Annuleren
              </Button>
              <Button onClick={bevestigNaam} variant="primary" disabled={!naamInvoer.trim()}>
                {vraagNaam === 'embed' ? 'Naam bewaren en exporteren' : 'Opslaan'}
              </Button>
            </div>
          </div>
        </div>
      )}

      {embed !== null && (
        <div
          className="embed-waas"
          role="dialog"
          aria-modal="true"
          aria-label="De tijdlijn op de site zetten"
          ref={embedRef}
          tabIndex={-1}
        >
          <div className="embed-doos">
            <h2 className="embed-kop">De tijdlijn op de site zetten</h2>
            <p className="embed-uitleg">
              In de tijdlijnenmap zetten is publiceren. Dezelfde naam nog eens
              publiceren vervangt de oude versie.
            </p>

            <div className="embed-acties">
              {kanInMapPubliceren() && (
                <Button onClick={() => void publiceer()} variant="primary">
                  {mapNaam ? `Zet in de map “${mapNaam}”` : 'Zet in de tijdlijnenmap…'}
                </Button>
              )}
              <Button onClick={() => void downloadEmbed()}>Download het bestand</Button>
              {mapNaam && (
                <button type="button" className="embed-andere" onClick={() => void andereMap()}>
                  andere map kiezen
                </button>
              )}
            </div>
            {embedStatus && <p className="embed-status">{embedStatus}</p>}

            <label className="embed-veld">
              <span>Adres van de tijdlijnenmap op de site</span>
              <input
                className="inp"
                value={basisUrl}
                placeholder="https://rtvoost.nl/tijdlijnen"
                onChange={(e) => {
                  setBasisUrl(e.target.value)
                  bewaarPublicatieadres(e.target.value)
                }}
              />
            </label>

            <textarea
              className="embed-code"
              readOnly
              rows={6}
              value={embedCode(doc, basisUrl)}
              ref={codeRef}
              aria-label="Code om in het artikel te plakken"
            />
            {kopieerHint && <p className="embed-hint-fout">{kopieerHint}</p>}
            <div className="embed-knoppen">
              <Button onClick={() => void kopieer()}>{gekopieerd ? 'Gekopieerd' : 'Kopieer de code'}</Button>
              <Button
                onClick={() => {
                  setEmbed(null)
                  setKopieerHint(null)
                }}
                variant="primary"
                title="Sluiten (Esc)"
              >
                Klaar
              </Button>
            </div>
          </div>
        </div>
      )}
      <div className="workspace">
        <aside className="panel panel-left">
          <CardList
            doc={doc}
            selectedId={selected?.id ?? null}
            onSelect={(id) => {
              setSelectedId(id)
              if (tab === 'tijdlijn') setTab('inhoud')
            }}
            onAdd={voegToe}
            onDelete={verwijder}
            onMove={verplaats}
            onSortByDate={() => kiesVolgorde(doc.settings.direction)}
          />
        </aside>

        <main className="stage">
          {/* Twee kanten op: kies je links een moment, dan springt de
              voorvertoning erheen; scrol je in de voorvertoning, dan volgt de
              selectie — en daarmee het bewerkpaneel — de kaart die in beeld
              staat. */}
          <Preview doc={doc} focusCardId={selected?.id ?? null} onActiveCard={volgVoorvertoning} />
        </main>

        <aside className="panel panel-right">
          {/* Bewust géén role=tablist: zonder tabpanel-koppeling en
              pijltjesbediening belooft dat patroon meer dan het waarmaakt. */}
          <div className="tabs" role="group" aria-label="Paneelkeuze">
            <button
              type="button"
              aria-pressed={tab === 'inhoud'}
              className={tab === 'inhoud' ? 'is-on' : ''}
              onClick={() => setTab('inhoud')}
              title="Wat er op deze kaart staat"
            >
              Inhoud
            </button>
            <button
              type="button"
              aria-pressed={tab === 'kaart'}
              className={tab === 'kaart' ? 'is-on' : ''}
              onClick={() => setTab('kaart')}
              title="Vormgeving van alleen deze kaart"
            >
              Kaart
            </button>
            <button
              type="button"
              aria-pressed={tab === 'tijdlijn'}
              className={tab === 'tijdlijn' ? 'is-on' : ''}
              onClick={() => setTab('tijdlijn')}
              title="Instellingen voor de hele tijdlijn"
            >
              Tijdlijn
            </button>
          </div>

          <div className="panel-scroll" ref={paneelRef} tabIndex={-1}>
            {tab === 'inhoud' &&
              (selected ? (
                // De sleutel dwingt een verse invulling af bij het wisselen van
                // kaart. Zonder dat blijven meldingen over een foto van de vorige
                // kaart staan bij de volgende.
                <CardForm
                  key={selected.id}
                  card={selected}
                  eigenVolgorde={doc.settings.order === 'manual'}
                  datumStandaard={doc.settings.datumInKaart}
                  onChange={patchCard}
                />
              ) : (
                <p className="panel-empty">Kies links een moment, of voeg er een toe.</p>
              ))}

            {tab === 'kaart' && (
              <CardStylePanel card={selected} theme={doc.theme} onChange={patchCard} />
            )}

            {tab === 'tijdlijn' && (
              <SettingsPanel
                settings={doc.settings}
                theme={doc.theme}
                onSettings={patchSettings}
                onTheme={patchTheme}
                onOrder={kiesVolgorde}
              />
            )}
          </div>
        </aside>
      </div>
    </div>
  )
}


/**
 * Een dialoog die zich gedraagt: focus erin bij openen, Tab blijft erbinnen,
 * Escape sluit, en de focus gaat bij het sluiten terug naar de knop die hem
 * opende. Zonder dat laatste belandt een toetsenbordgebruiker na Escape ergens
 * onderin de pagina en is hij de draad kwijt.
 */
function useDialoog(
  open: boolean,
  dialoogRef: React.RefObject<HTMLDivElement>,
  sluit: () => void,
  terugNaar: React.RefObject<HTMLElement>,
) {
  useEffect(() => {
    if (!open) return
    // Alleen focussen als de dialoog nog niets vasthoudt. Een veld met
    // autoFocus is dan al aan de beurt geweest — dat overschrijven betekent
    // dat je typt tegen een omhulling die niets met je toetsen doet.
    const dialoog = dialoogRef.current
    if (dialoog && !dialoog.contains(document.activeElement)) dialoog.focus()
    const opToets = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        sluit()
        return
      }
      if (e.key !== 'Tab') return
      const dialoog = dialoogRef.current
      if (!dialoog) return
      const focusbaar = dialoog.querySelectorAll<HTMLElement>(
        'button, [href], input, select, textarea, [tabindex]:not([tabindex="-1"])',
      )
      if (focusbaar.length === 0) return
      const eerste = focusbaar[0]
      const laatste = focusbaar[focusbaar.length - 1]
      const actief = document.activeElement
      if (e.shiftKey && (actief === eerste || actief === dialoog)) {
        e.preventDefault()
        laatste.focus()
      } else if (!e.shiftKey && actief === laatste) {
        e.preventDefault()
        eerste.focus()
      }
    }
    window.addEventListener('keydown', opToets)
    return () => {
      window.removeEventListener('keydown', opToets)
      terugNaar.current?.focus()
    }
    // De sluitfunctie wordt bij elke tekening opnieuw gemaakt; hem in de lijst
    // zetten zou de luisteraar elke keer opnieuw ophangen.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open])
}
