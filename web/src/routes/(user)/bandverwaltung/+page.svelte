<script lang="ts">
  // LikFoto: Bandverwaltung (HSM/Tape). Kennzahlen sind echt (Endpoint /api/hsm/stats),
  // Auslagern + Operator-Meldungen sind Platzhalter bis der Sidecar steht.
  import UserPageLayout from '$lib/components/layouts/user-page-layout.svelte';
  import { getByteUnitString } from '$lib/utils/byte-units';
  import { handleError } from '$lib/utils/handle-error';
  import { Button, Icon, Text } from '@immich/ui';
  import {
    mdiAlertCircleOutline,
    mdiArchiveArrowDownOutline,
    mdiContentSaveMoveOutline,
    mdiFilmstrip,
    mdiHarddisk,
    mdiInformationOutline,
    mdiRefresh,
    mdiTrayArrowUp,
  } from '@mdi/js';
  import { onMount } from 'svelte';
  import type { PageData } from './$types';

  type HsmStats = {
    filmPath: string;
    diskTotalBytes: number;
    diskUsedBytes: number;
    diskAvailableBytes: number;
    videoCount: number;
    videoBytes: number;
    offloadedCount: number;
    offloadedBytes: number;
    offloadableCount: number;
    offloadableBytes: number;
    tapeCapacityBytes: number;
    fillsAtLeastOneTape: boolean;
    estimatedTapes: number;
    sidecarConnected: boolean;
  };
  type OperatorAction = { id: string; kind: string; message: string; createdAt: string };

  interface Props {
    data: PageData;
  }
  let { data }: Props = $props();

  let stats = $state<HsmStats | undefined>();
  let actions = $state<OperatorAction[]>([]);
  let loading = $state(true);
  let offloadBusy = $state(false);
  let offloadMsg = $state<string | undefined>();

  const diskPct = $derived(
    stats && stats.diskTotalBytes > 0 ? Math.round((stats.diskUsedBytes / stats.diskTotalBytes) * 100) : 0,
  );
  const tapePct = $derived(
    stats && stats.tapeCapacityBytes > 0
      ? Math.min(100, Math.round((stats.offloadableBytes / stats.tapeCapacityBytes) * 100))
      : 0,
  );

  const loadStats = async () => {
    const res = await fetch('/api/hsm/stats', { credentials: 'include' });
    if (!res.ok) {
      throw new Error(`HTTP ${res.status}`);
    }
    stats = await res.json();
    const ares = await fetch('/api/hsm/operator-actions', { credentials: 'include' });
    if (ares.ok) {
      actions = (await ares.json()).actions ?? [];
    }
  };

  onMount(async () => {
    try {
      await loadStats();
    } catch (error) {
      handleError(error, 'Bandverwaltung konnte nicht geladen werden.');
    } finally {
      loading = false;
    }
  });

  const refresh = async () => {
    loading = true;
    try {
      await loadStats();
    } catch (error) {
      handleError(error, 'Aktualisieren fehlgeschlagen.');
    } finally {
      loading = false;
    }
  };

  const triggerOffload = async () => {
    offloadBusy = true;
    offloadMsg = undefined;
    try {
      const res = await fetch('/api/hsm/offload', { method: 'POST', credentials: 'include' });
      const body = await res.json();
      offloadMsg = body.message ?? 'Unbekannte Antwort vom Server.';
    } catch (error) {
      handleError(error, 'Auslagern konnte nicht angestoßen werden.');
    } finally {
      offloadBusy = false;
    }
  };
</script>

{#snippet stat(icon: string, title: string, value: string, sub: string)}
  <div class="flex flex-col gap-3 rounded-3xl bg-subtle p-5 text-primary">
    <div class="flex place-items-center gap-3">
      <Icon {icon} size="28" />
      <Text size="large" fontWeight="medium">{title}</Text>
    </div>
    <div class="font-mono text-2xl font-medium">{value}</div>
    <Text size="small" color="secondary">{sub}</Text>
  </div>
{/snippet}

<UserPageLayout title={data.meta.title}>
  {#snippet buttons()}
    <Button size="small" variant="ghost" leadingIcon={mdiRefresh} onclick={refresh} disabled={loading}>
      Aktualisieren
    </Button>
  {/snippet}

  <div class="mx-auto mt-4 flex w-full max-w-5xl flex-col gap-6 px-4">
    {#if loading && !stats}
      <Text color="secondary">Lädt …</Text>
    {:else if stats}
      <!-- Operator-Meldungen (ganz oben: wichtigste Info / nächste Schritte) -->
      <div class="flex flex-col gap-3 rounded-3xl bg-subtle p-5 text-primary">
        <div class="flex items-center gap-3">
          <Icon icon={mdiAlertCircleOutline} size="24" />
          <Text fontWeight="medium">Meldungen / nächste Schritte</Text>
        </div>
        {#if actions.length === 0}
          <div class="flex items-center gap-2">
            <Icon icon={mdiInformationOutline} size="20" />
            <Text size="small" color="secondary">Keine offenen Meldungen.</Text>
          </div>
        {:else}
          <ul class="flex flex-col gap-2">
            {#each actions as action (action.id)}
              <li class="flex items-start gap-2">
                <Icon icon={mdiAlertCircleOutline} size="20" />
                <Text size="small">{action.message}</Text>
              </li>
            {/each}
          </ul>
        {/if}
      </div>

      <!-- Kennzahlen -->
      <div class="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {@render stat(
          mdiHarddisk,
          'Belegter Platz',
          getByteUnitString(stats.diskUsedBytes),
          `von ${getByteUnitString(stats.diskTotalBytes)} · ${getByteUnitString(stats.diskAvailableBytes)} frei`,
        )}
        {@render stat(
          mdiFilmstrip,
          'Videos gesamt',
          stats.videoCount.toLocaleString('de-DE'),
          getByteUnitString(stats.videoBytes),
        )}
        {@render stat(
          mdiArchiveArrowDownOutline,
          'Ausgelagert',
          stats.offloadedCount.toLocaleString('de-DE'),
          stats.offloadedCount === 0 ? 'noch nichts ausgelagert' : getByteUnitString(stats.offloadedBytes),
        )}
        {@render stat(
          mdiTrayArrowUp,
          'Auslagerbar',
          stats.offloadableCount.toLocaleString('de-DE'),
          getByteUnitString(stats.offloadableBytes),
        )}
      </div>

      <!-- Disk-Belegung -->
      <div class="flex flex-col gap-2 rounded-3xl bg-subtle p-5 text-primary">
        <div class="flex items-center justify-between">
          <Text fontWeight="medium">Filmarchiv-Belegung</Text>
          <Text size="small" color="secondary">{diskPct}%</Text>
        </div>
        <div class="h-3 w-full overflow-hidden rounded-full bg-gray-200 dark:bg-gray-700">
          <div class="h-3 rounded-full bg-primary" style="width: {diskPct}%"></div>
        </div>
        <Text size="small" color="secondary">{stats.filmPath}</Text>
      </div>

      <!-- Band-Füllung -->
      <div class="flex flex-col gap-2 rounded-3xl bg-subtle p-5 text-primary">
        <div class="flex items-center justify-between">
          <Text fontWeight="medium">Reicht das für ein Band?</Text>
          <Text size="small" color="secondary">
            Band-Kapazität: {getByteUnitString(stats.tapeCapacityBytes)} (LTO-9)
          </Text>
        </div>
        <div class="h-3 w-full overflow-hidden rounded-full bg-gray-200 dark:bg-gray-700">
          <div class="h-3 rounded-full bg-primary" style="width: {tapePct}%"></div>
        </div>
        {#if stats.fillsAtLeastOneTape}
          <Text size="small" color="secondary">
            Auslagerbar: {getByteUnitString(stats.offloadableBytes)} → reicht für ~{stats.estimatedTapes} Band{stats.estimatedTapes === 1 ? '' : 'änder'}.
          </Text>
        {:else}
          <Text size="small" color="secondary">
            Auslagerbar: {getByteUnitString(stats.offloadableBytes)} → noch kein volles Band.
          </Text>
        {/if}
      </div>

      <!-- Aktionen -->
      <div class="flex flex-col gap-3 rounded-3xl bg-subtle p-5 text-primary">
        <div class="flex items-center gap-3">
          <Icon icon={mdiContentSaveMoveOutline} size="24" />
          <Text fontWeight="medium">Auslagern</Text>
          {#if !stats.sidecarConnected}
            <span class="rounded-full bg-warning-50 px-2 py-0.5 text-xs text-warning">Sidecar nicht verbunden</span>
          {/if}
        </div>
        <Text size="small" color="secondary">
          Startet einen Auslagerungslauf (älteste Filme → 2× auf LTFS-Band → Lowres → Original löschen).
          Solange der Sidecar nicht steht, ist die Aktion ein Platzhalter.
        </Text>
        <div class="flex items-center gap-3">
          <Button leadingIcon={mdiTrayArrowUp} onclick={triggerOffload} loading={offloadBusy}>
            Auslagern anstoßen
          </Button>
          {#if offloadMsg}
            <Text size="small" color="secondary">{offloadMsg}</Text>
          {/if}
        </div>
      </div>

    {/if}
  </div>
</UserPageLayout>
