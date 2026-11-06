// Erfundene Testfolge für Tests und Demo (CORTEX_LAGEBILD=mock). Keine echten Meldungen.

export const BEISPIEL: unknown = {
  schema: 3,
  date: '2026-11-05',
  generated: '2026-11-05T07:40:00+01:00',
  note: 'Erfundene Testfolge für Cortex. Keine echten Meldungen.',
  episode: 7,
  tone: 'assistent',
  categories: [
    {
      id: 'geopolitik',
      name: 'Geopolitik & Sicherheit',
      color: '#ff7a3d',
    },
    {
      id: 'wirtschaft',
      name: 'Wirtschaft & Märkte',
      color: '#2fb67c',
    },
    {
      id: 'ki',
      name: 'KI & Technologie',
      color: '#5b8cff',
    },
  ],
  stories: [
    {
      id: 'nordland',
      category: 'geopolitik',
      topic: 'Europa',
      relevance: 5,
      format: 'fokus',
      country: 'XNL',
      label: 'NORDLAND',
      flag: '🏳️',
      lon: 18,
      lat: 60,
      zoom: 6,
      headline: '[Nordland]: Recherche deckt [geheime] Verträge auf',
      brief:
        'Eine Zeitung in Nordland hat Verträge zwischen dem Verkehrsministerium und einer Baufirma veröffentlicht. Die Regierung bestätigt die Echtheit, bestreitet aber Absprachen.',
      figure: {
        value: 2.4,
        dec: 1,
        suffix: ' Mrd. €',
        label: 'Volumen der Verträge',
      },
      source: {
        name: 'Nordland Zeitung',
        url: 'https://example.org/nordland/vertraege',
        date: '2026-11-05',
      },
      sources: [
        {
          name: 'Nordland Zeitung',
          url: 'https://example.org/nordland/vertraege',
          date: '2026-11-05',
        },
        {
          name: 'Beispiel-Rundfunk',
          url: 'https://example.com/hintergrund/nordland',
          date: '2026-11-04',
        },
      ],
      short: 'Verträge in Nordland',
      facts: [
        {
          id: 'A1',
          text: 'Die Nordland Zeitung hat 40 Seiten Verträge zwischen dem Verkehrsministerium und der Firma Baukraft veröffentlicht.',
          kind: 'kern',
          source: 0,
        },
        {
          id: 'A2',
          text: 'Die Verträge haben ein Volumen von 2,4 Milliarden Euro.',
          kind: 'zahl',
          source: 0,
        },
        {
          id: 'A3',
          text: 'Die Regierung bestätigt die Echtheit der Dokumente, bestreitet aber Absprachen.',
          kind: 'position',
          source: 0,
        },
        {
          id: 'A4',
          text: 'Das Parlament will am 12. November über einen Untersuchungsausschuss abstimmen.',
          kind: 'ausblick',
          source: 0,
        },
        {
          id: 'H1',
          text: 'Die Firma Baukraft hatte 2024 die Ausschreibung für die Nordbahn gewonnen.',
          kind: 'hintergrund',
          source: 1,
        },
        {
          id: 'H2',
          text: 'Der Rechnungshof hatte schon im Frühjahr fehlende Vergleichsangebote bemängelt.',
          kind: 'hintergrund',
          source: 1,
        },
      ],
      background: {
        facts: ['H1', 'H2'],
      },
      timeline: [
        {
          date: '2024-03-01',
          label: 'Baukraft gewinnt die Ausschreibung',
          facts: ['H1'],
        },
        {
          date: '2026-04-15',
          label: 'Rechnungshof bemängelt fehlende Angebote',
          facts: ['H2'],
        },
        {
          date: '2026-11-05',
          label: 'Zeitung veröffentlicht die Verträge',
          facts: ['A1'],
        },
        {
          date: '2026-11-12',
          label: 'Abstimmung über Untersuchungsausschuss',
          facts: ['A4'],
        },
      ],
      actors: [
        {
          name: 'Verkehrsministerium',
          role: 'Regierung',
          position: 'bestreitet Absprachen',
          facts: ['A3'],
        },
        {
          name: 'Nordland Zeitung',
          role: 'Presse',
          position: 'hat die Verträge veröffentlicht',
          facts: ['A1'],
        },
      ],
      deadline: {
        date: '2026-11-12',
        label: 'Abstimmung im Parlament',
        facts: ['A4'],
      },
    },
    {
      id: 'chips',
      category: 'wirtschaft',
      topic: 'Wirtschaft',
      relevance: 3,
      format: 'meldung',
      country: 'XSL',
      label: 'SÜDLAND',
      flag: '🏳️',
      lon: 10,
      lat: 45,
      zoom: 6,
      headline: '[Chipwerk] in Südland [verschoben]',
      brief: 'Der Bau eines Chipwerks in Südland verzögert sich um ein Jahr. Grund sind laut Betreiber höhere Baukosten.',
      source: {
        name: 'Beispiel-Wirtschaft',
        url: 'https://example.net/chipwerk',
        date: '2026-11-05',
      },
      short: 'Chipwerk verschoben',
      facts: [
        {
          id: 'B1',
          text: 'Der Bau des Chipwerks in Südland beginnt ein Jahr später als geplant.',
        },
        {
          id: 'B2',
          text: 'Der Betreiber nennt höhere Baukosten als Grund.',
        },
      ],
      comparison: {
        label: 'Geplante Kosten',
        unit: ' Mrd. €',
        dec: 0,
        items: [
          {
            label: '2025',
            value: 8,
          },
          {
            label: 'jetzt',
            value: 11,
          },
        ],
        facts: ['B2'],
      },
    },
    {
      id: 'ki-regeln',
      category: 'ki',
      topic: 'KI-Regulierung',
      relevance: 2,
      format: 'kurz',
      headline: 'Neue [KI-Leitlinien] für Schulen',
      brief: 'Das Bildungsministerium von Westland hat Leitlinien für KI im Unterricht veröffentlicht.',
      source: {
        name: 'Beispiel-Bildung',
        url: 'https://example.edu/ki-leitlinien',
        date: '2026-11-04',
      },
      short: 'KI an Schulen',
      facts: [
        {
          id: 'C1',
          text: 'Westland hat Leitlinien für KI im Unterricht veröffentlicht.',
        },
      ],
    },
  ],
  script: [
    {
      role: 'LEITUNG',
      text: 'Guten Morgen. Heute: Verträge in Nordland, ein Chipwerk, KI an Schulen.',
      kind: 'begruessung',
    },
    {
      role: 'LAGE',
      text: 'Eine Zeitung in Nordland hat Verträge über 2,4 Milliarden Euro veröffentlicht.',
      story: 'nordland',
      kind: 'fakt',
      facts: ['A1', 'A2'],
    },
  ],
  meta: {
    model: 'test',
    costUsd: 0,
  },
};
