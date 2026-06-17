// LikFoto HSM (Tape/Bandverwaltung) — Controller
// /api/hsm/* : Kennzahlen (read-only) + Platzhalter für Auslagern/Operator-Meldungen.

import { Controller, Get, Post } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { Endpoint, HistoryBuilder } from 'src/decorators';
import {
  HsmOffloadResponseDto,
  HsmOperatorActionsResponseDto,
  HsmStatsResponseDto,
} from 'src/dtos/hsm.dto';
import { ApiTag } from 'src/enum';
import { Authenticated } from 'src/middleware/auth.guard';
import { HsmService } from 'src/services/hsm.service';

@ApiTags(ApiTag.Server)
@Controller('hsm')
export class HsmController {
  constructor(private service: HsmService) {}

  @Get('stats')
  @Authenticated({ admin: true })
  @Endpoint({
    summary: 'Get HSM/tape statistics',
    description: 'Retrieve tape archive statistics (disk usage, offloaded vs. offloadable video).',
    history: new HistoryBuilder().added('v1').beta('v1').stable('v2'),
  })
  getHsmStats(): Promise<HsmStatsResponseDto> {
    return this.service.getStats();
  }

  @Get('operator-actions')
  @Authenticated({ admin: true })
  @Endpoint({
    summary: 'Get pending operator actions',
    description: 'Retrieve pending operator actions (e.g. tape change requests). Placeholder until the sidecar is built.',
    history: new HistoryBuilder().added('v1').beta('v1').stable('v2'),
  })
  getHsmOperatorActions(): Promise<HsmOperatorActionsResponseDto> {
    return this.service.getOperatorActions();
  }

  @Post('offload')
  @Authenticated({ admin: true })
  @Endpoint({
    summary: 'Trigger an offload run',
    description: 'Start a tape offload session. Placeholder until the sidecar is built.',
    history: new HistoryBuilder().added('v1').beta('v1').stable('v2'),
  })
  triggerHsmOffload(): Promise<HsmOffloadResponseDto> {
    return this.service.triggerOffload();
  }
}
