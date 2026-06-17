// LikFoto HSM (Tape/Bandverwaltung) — Response-DTOs
// Liefert die Kennzahlen für die Immich-Seite „Bandverwaltung". Schreibende Aktionen
// (Auslagern, Operator-Meldungen) sind aktuell Platzhalter, bis der Sidecar steht.

export class HsmStatsResponseDto {
  /** Pfad des Filmarchivs, dessen Belegung gemessen wird. */
  filmPath!: string;

  // Disk-Belegung des Filmarchivs (df)
  diskTotalBytes!: number;
  diskUsedBytes!: number;
  diskAvailableBytes!: number;

  // Video-Bestand in der externen Library (auf Disk)
  videoCount!: number;
  videoBytes!: number;

  // Bereits ausgelagert (Tag „Original auf Band"); Bytes = aktuelle Disk-Größe (Lowres)
  offloadedCount!: number;
  offloadedBytes!: number;

  // Noch auslagerbar (Video, noch nicht ausgelagert)
  offloadableCount!: number;
  offloadableBytes!: number;

  // Band-Kontext (LTO-9)
  tapeCapacityBytes!: number;
  fillsAtLeastOneTape!: boolean;
  estimatedTapes!: number;

  /** Ist der Tape-Sidecar erreichbar? (Aktionen erst dann verfügbar.) */
  sidecarConnected!: boolean;
}

export class HsmOperatorActionDto {
  id!: string;
  kind!: string;
  message!: string;
  createdAt!: string;
}

export class HsmOperatorActionsResponseDto {
  actions!: HsmOperatorActionDto[];
}

export class HsmOffloadResponseDto {
  accepted!: boolean;
  message!: string;
}
