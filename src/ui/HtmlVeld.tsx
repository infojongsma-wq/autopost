import { useRef, useState } from 'react'
import type { HtmlGraphic } from '../model/types'
import { MAX_HTML_TEKENS } from '../model/doc'

interface Props {
  html: HtmlGraphic | null
  onChange: (html: HtmlGraphic | null) => void
}

/** Haalt de graphic iets van internet? Dan werkt hij alleen zolang die bron
 *  bestaat en de lezer online is — goed om te weten vóór publiceren. */
function externeBronnen(inhoud: string): string[] {
  const hosts = new Set<string>()
  const patronen = [
    /<script[^>]+src=["']?(https?:)?\/\/([^/"'\s>]+)/gi,
    /<link[^>]+href=["']?(https?:)?\/\/([^/"'\s>]+)/gi,
    /<(?:img|iframe|video|audio|source)[^>]+src=["']?(https?:)?\/\/([^/"'\s>]+)/gi,
    /url\(\s*["']?(https?:)?\/\/([^/"'\s)]+)/gi,
    /fetch\(\s*["'](https?:)?\/\/([^/"'\s]+)/gi,
  ]
  for (const patroon of patronen) {
    for (const m of inhoud.matchAll(patroon)) hosts.add(m[2])
  }
  return [...hosts].slice(0, 5)
}

const grootte = (tekens: number) =>
  tekens > 1_000_000 ? `${(tekens / 1_000_000).toFixed(1).replace('.', ',')} MB` : `${Math.max(1, Math.round(tekens / 1000))} kB`

/**
 * Het HTML-bestand van een interactieve graphic kiezen.
 *
 * Het bestand gaat in zijn geheel het document in, net als de foto's: de
 * tijdlijn heeft daarna geen losse bestanden meer nodig. Kiezen kan met de knop
 * of door het bestand op het vak te slepen.
 */
export function HtmlVeld({ html, onChange }: Props) {
  const invoer = useRef<HTMLInputElement>(null)
  const [fout, setFout] = useState<string | null>(null)
  const [boven, setBoven] = useState(false)

  const kies = async (bestand: File | undefined) => {
    if (!bestand) return
    setFout(null)
    try {
      if (bestand.size > MAX_HTML_TEKENS) {
        setFout(`Dit bestand is ${grootte(bestand.size)}; er past hooguit ${grootte(MAX_HTML_TEKENS)} in een tijdlijn.`)
        return
      }
      const inhoud = await bestand.text()
      // Een HTML-bestand mag html, head en body weglaten; de naam of het type
      // zegt genoeg. Alleen wat duidelijk geen tekst is, gaat terug.
      const heetHtml = /\.html?$/i.test(bestand.name) || bestand.type === 'text/html'
      const lijktHtml = /<!doctype html|<[a-z][a-z0-9-]*[\s>/]/i.test(inhoud)
      if (inhoud.includes('\u0000') || (!heetHtml && !lijktHtml)) {
        setFout('Dit lijkt geen HTML-bestand. Kies een bestand dat eindigt op .html.')
        return
      }
      onChange({ naam: bestand.name, inhoud })
    } catch {
      setFout('Dit bestand kon niet gelezen worden.')
    } finally {
      if (invoer.current) invoer.current.value = ''
    }
  }

  const extern = html ? externeBronnen(html.inhoud) : []

  return (
    <div
      className={`htmlveld ${boven ? 'is-boven' : ''}`}
      onDragOver={(e) => {
        e.preventDefault()
        setBoven(true)
      }}
      onDragLeave={() => setBoven(false)}
      onDrop={(e) => {
        e.preventDefault()
        setBoven(false)
        void kies(e.dataTransfer.files[0])
      }}
    >
      {html ? (
        <div className="htmlveld-bestand">
          <span className="htmlveld-icoon" aria-hidden="true">
            &lt;/&gt;
          </span>
          <span className="htmlveld-naam">
            <strong>{html.naam || 'graphic.html'}</strong>
            <span>{grootte(html.inhoud.length)}</span>
          </span>
        </div>
      ) : (
        <p className="htmlveld-leeg">Sleep een HTML-bestand hierheen, of kies er een.</p>
      )}

      <div className="htmlveld-knoppen">
        <button type="button" className="btn btn-quiet" onClick={() => invoer.current?.click()}>
          {html ? 'Vervang…' : 'Kies een HTML-bestand…'}
        </button>
        {html && (
          <button type="button" className="btn btn-danger" onClick={() => onChange(null)}>
            Verwijder
          </button>
        )}
      </div>

      <input
        ref={invoer}
        type="file"
        accept=".html,.htm,text/html"
        hidden
        onChange={(e) => void kies(e.target.files?.[0])}
      />

      {fout && (
        <p className="msg msg-warn" role="alert">
          {fout}
        </p>
      )}
      {extern.length > 0 && (
        <p className="msg msg-info">
          Deze graphic haalt onderdelen van internet ({extern.join(', ')}). Die doen het alleen zolang
          die bron bestaat en de lezer online is.
        </p>
      )}
    </div>
  )
}
