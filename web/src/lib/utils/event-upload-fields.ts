// LikFoto: zentrale Konfiguration für den Event-Upload.
//
// Die Tag-Struktur ist hier an EINER Stelle definiert und kann jederzeit angepasst
// werden (Feld umbenennen, hinzufügen, entfernen), ohne die Upload-Logik anzufassen.
//
// Pro Feld entsteht ein Tag-Pfad `<root>/<eingegebener Wert><valueSuffix>` (verschachtelt über "/").
// Beispiel: root "Jahr" + Wert "52" + valueSuffix " n.S." → Tag "Jahr/52 n.S.".
//
// Personen werden NICHT getaggt – die laufen über die Gesichtserkennung (Immich-Personen).

export type EventTagFieldType = 'text' | 'year';

export type EventTagField = {
  /** interner Schlüssel (eindeutig) */
  key: string;
  /** Beschriftung im Formular */
  label: string;
  /** Wurzel-Tag der Hierarchie, z. B. "Veranstaltung" */
  root: string;
  /** Eingabetyp: freier Text oder Jahr (numerische Tastatur) */
  type: EventTagFieldType;
  /** Pflichtfeld? */
  required?: boolean;
  /** Platzhalter-Text */
  placeholder?: string;
  /**
   * Automatisch an den eingegebenen Wert angehängtes Suffix für den Tag-Wert.
   * Hält die Schreibweise konsistent (Nutzer tippt nur "52", Tag wird "Jahr/52 n.S.").
   */
  valueSuffix?: string;
};

export const EVENT_TAG_FIELDS: EventTagField[] = [
  {
    key: 'event',
    label: 'Veranstaltung',
    root: 'Veranstaltung',
    type: 'text',
    required: true,
    placeholder: 'z. B. Schulausflug München',
  },
  {
    key: 'year',
    label: 'Jahr (n.S.)',
    root: 'Jahr',
    type: 'year',
    required: true,
    valueSuffix: ' n.S.',
    placeholder: 'z. B. 52',
  },
  {
    key: 'place',
    label: 'Ort',
    root: 'Ort',
    type: 'text',
    placeholder: 'z. B. München, Fischhaus',
  },
  {
    key: 'topic',
    label: 'Thema',
    root: 'Thema',
    type: 'text',
    placeholder: 'z. B. Lik-Bau, Ahnen',
  },
];
