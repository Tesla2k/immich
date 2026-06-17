// LikFoto HSM (Tape/Bandverwaltung) — Service
// Read-only Kennzahlen für die „Bandverwaltung"-Seite. Schreibende Aktionen sind
// Platzhalter (Sidecar noch nicht gebaut) -> sidecarConnected = false.

import { Injectable } from '@nestjs/common';
import { Kysely, sql } from 'kysely';
import { InjectKysely } from 'nestjs-kysely';
import {
  HsmOffloadResponseDto,
  HsmOperatorActionsResponseDto,
  HsmStatsResponseDto,
} from 'src/dtos/hsm.dto';
import { StorageRepository } from 'src/repositories/storage.repository';
import { DB } from 'src/schema';

// Konfigurierbar via Env, mit Defaults für die LikFoto-Installation (CT100).
const FILM_PATH = process.env.HSM_FILM_PATH || '/mnt/external/film';
// LTO-9 nativ ~18 TB (dezimal).
const TAPE_CAPACITY_BYTES = Number(process.env.HSM_TAPE_CAPACITY_BYTES) || 18_000_000_000_000;
// Tag, mit dem ausgelagerte Originale markiert werden.
const OFFLOADED_TAG = process.env.HSM_OFFLOADED_TAG || 'System/Original-auf-Band';

@Injectable()
export class HsmService {
  constructor(
    @InjectKysely() private db: Kysely<DB>,
    private storageRepository: StorageRepository,
  ) {}

  async getStats(): Promise<HsmStatsResponseDto> {
    // Disk-Belegung des Filmarchivs (df). Falls Pfad nicht gemountet: 0en.
    let diskTotal = 0;
    let diskUsed = 0;
    let diskAvailable = 0;
    try {
      const disk = await this.storageRepository.checkDiskUsage(FILM_PATH);
      diskTotal = disk.total;
      diskUsed = disk.total - disk.free;
      diskAvailable = disk.available;
    } catch {
      // Pfad nicht erreichbar – Belegung bleibt 0.
    }

    // Video-Bestand der externen Library (auf Disk).
    const videoRow = await sql<{ count: string; bytes: string }>`
      select count(*)::text as count,
             coalesce(sum(e."fileSizeInByte"), 0)::text as bytes
      from asset a
      left join asset_exif e on e."assetId" = a.id
      where a.type = 'VIDEO'
        and a."deletedAt" is null
        and a."libraryId" is not null
    `.execute(this.db);

    // Ausgelagerte Videos (Tag „Original auf Band").
    const offloadedRow = await sql<{ count: string; bytes: string }>`
      select count(*)::text as count,
             coalesce(sum(e."fileSizeInByte"), 0)::text as bytes
      from asset a
      join tag_asset ta on ta."assetId" = a.id
      join tag t on t.id = ta."tagId"
      left join asset_exif e on e."assetId" = a.id
      where a.type = 'VIDEO'
        and a."deletedAt" is null
        and a."libraryId" is not null
        and t.value = ${OFFLOADED_TAG}
    `.execute(this.db);

    const videoCount = Number(videoRow.rows[0]?.count ?? 0);
    const videoBytes = Number(videoRow.rows[0]?.bytes ?? 0);
    const offloadedCount = Number(offloadedRow.rows[0]?.count ?? 0);
    const offloadedBytes = Number(offloadedRow.rows[0]?.bytes ?? 0);

    const offloadableCount = Math.max(0, videoCount - offloadedCount);
    const offloadableBytes = Math.max(0, videoBytes - offloadedBytes);

    const dto = new HsmStatsResponseDto();
    dto.filmPath = FILM_PATH;
    dto.diskTotalBytes = diskTotal;
    dto.diskUsedBytes = diskUsed;
    dto.diskAvailableBytes = diskAvailable;
    dto.videoCount = videoCount;
    dto.videoBytes = videoBytes;
    dto.offloadedCount = offloadedCount;
    dto.offloadedBytes = offloadedBytes;
    dto.offloadableCount = offloadableCount;
    dto.offloadableBytes = offloadableBytes;
    dto.tapeCapacityBytes = TAPE_CAPACITY_BYTES;
    dto.fillsAtLeastOneTape = offloadableBytes >= TAPE_CAPACITY_BYTES;
    dto.estimatedTapes = TAPE_CAPACITY_BYTES > 0 ? Math.ceil(offloadableBytes / TAPE_CAPACITY_BYTES) : 0;
    dto.sidecarConnected = false; // bis der Sidecar gebaut ist
    return dto;
  }

  async getOperatorActions(): Promise<HsmOperatorActionsResponseDto> {
    // Platzhalter: kommt vom Sidecar (z. B. „Band X einlegen").
    const dto = new HsmOperatorActionsResponseDto();
    dto.actions = [];
    return dto;
  }

  async triggerOffload(): Promise<HsmOffloadResponseDto> {
    // Platzhalter: echte Auslagerung läuft später über den Sidecar (LTFS schreiben,
    // transkodieren, Original löschen). Hier bewusst noch keine Aktion.
    const dto = new HsmOffloadResponseDto();
    dto.accepted = false;
    dto.message = 'Sidecar nicht verbunden – Auslagerung ist noch nicht aktiv.';
    return dto;
  }
}
