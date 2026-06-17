<script lang="ts">
  import ButtonContextMenu from '$lib/components/shared-components/context-menu/button-context-menu.svelte';
  import UserPageLayout from '$lib/components/layouts/user-page-layout.svelte';
  import ArchiveAction from '$lib/components/timeline/actions/ArchiveAction.svelte';
  import ChangeDate from '$lib/components/timeline/actions/ChangeDateAction.svelte';
  import ChangeDescription from '$lib/components/timeline/actions/ChangeDescriptionAction.svelte';
  import ChangeLocation from '$lib/components/timeline/actions/ChangeLocationAction.svelte';
  import CreateSharedLink from '$lib/components/timeline/actions/CreateSharedLinkAction.svelte';
  import DeleteAssets from '$lib/components/timeline/actions/DeleteAssetsAction.svelte';
  import DownloadAction from '$lib/components/timeline/actions/DownloadAction.svelte';
  import FavoriteAction from '$lib/components/timeline/actions/FavoriteAction.svelte';
  import PublishAction from '$lib/components/timeline/actions/PublishAction.svelte';
  import SelectAllAssets from '$lib/components/timeline/actions/SelectAllAction.svelte';
  import SetVisibilityAction from '$lib/components/timeline/actions/SetVisibilityAction.svelte';
  import TagAction from '$lib/components/timeline/actions/TagAction.svelte';
  import SearchPeopleSection from '$lib/components/shared-components/search-bar/search-people-section.svelte';
  import AssetSelectControlBar from '$lib/components/timeline/AssetSelectControlBar.svelte';
  import Timeline from '$lib/components/timeline/Timeline.svelte';
  import { AssetAction, MediaType } from '$lib/constants';
  import { assetMultiSelectManager } from '$lib/managers/asset-multi-select-manager.svelte';
  import { TimelineManager } from '$lib/managers/timeline-manager/timeline-manager.svelte';
  import { getAssetBulkActions } from '$lib/services/asset.service';
  import { mediaFilterStore } from '$lib/stores/media-filter.svelte';
  import { preferences } from '$lib/stores/user.store';
  import { handleError } from '$lib/utils/handle-error';
  import { AssetVisibility, getAllPeople, getAllTags, type TagResponseDto } from '@immich/sdk';
  import { ActionButton, Button, CommandPaletteDefaultProvider, Icon, Text } from '@immich/ui';
  import { mdiChevronDown, mdiChevronRight, mdiClose, mdiDotsVertical, mdiTagMultipleOutline } from '@mdi/js';
  import { onMount } from 'svelte';
  import { t } from 'svelte-i18n';
  import { SvelteSet } from 'svelte/reactivity';

  type TagNode = { id: string; label: string; value: string; children: TagNode[] };

  let roots = $state<TagNode[]>([]);
  const selected = new SvelteSet<string>();
  const expanded = new SvelteSet<string>();
  const selectedPeople = new SvelteSet<string>();

  // Tag-Suche: filtert den Tag-Baum im Panel (Label oder voller Pfad), nicht die Assets.
  let tagSearch = $state('');
  const tagSearchActive = $derived(tagSearch.trim().length > 0);

  let timelineManager = $state<TimelineManager>() as TimelineManager;

  // Freitext-Suche (Beschreibung + Dateiname), debounced: Eingabe -> nach 400ms in searchTerm.
  let searchInput = $state('');
  let searchTerm = $state('');
  let searchTimer: ReturnType<typeof setTimeout> | undefined;
  const onSearchInput = () => {
    clearTimeout(searchTimer);
    searchTimer = setTimeout(() => (searchTerm = searchInput.trim()), 400);
  };

  // Default: nichts ausgewählt = alle Bilder. Tags UND Personen UND Freitext verengen (alles UND-verknüpft).
  const options = $derived({
    visibility: AssetVisibility.Timeline,
    withStacked: true,
    tagIds: selected.size > 0 ? [...selected] : undefined,
    personIds: selectedPeople.size > 0 ? [...selectedPeople] : undefined,
    assetType: mediaFilterStore.assetType,
    searchTerm: searchTerm || undefined,
  });

  // id -> Label/Name für die aktiven-Filter-Chips
  let peopleById = $state(new Map<string, string>());
  const tagLabelById = $derived.by(() => {
    const m = new Map<string, string>();
    const walk = (nodes: TagNode[]) => {
      for (const n of nodes) {
        m.set(n.id, n.label);
        walk(n.children);
      }
    };
    walk(roots);
    return m;
  });
  const mediaLabel = $derived(
    mediaFilterStore.value === MediaType.Image
      ? 'nur Bilder'
      : mediaFilterStore.value === MediaType.Video
        ? 'nur Filme'
        : 'Bilder und Filme',
  );

  const buildTree = (tags: TagResponseDto[]): TagNode[] => {
    const byId = new Map<string, TagNode & { parentId: string | null }>();
    for (const tag of tags) {
      byId.set(tag.id, {
        id: tag.id,
        value: tag.value,
        label: tag.value.split('/').pop() ?? tag.value,
        parentId: tag.parentId ?? null,
        children: [],
      });
    }
    const top: TagNode[] = [];
    for (const node of byId.values()) {
      if (node.parentId && byId.has(node.parentId)) {
        byId.get(node.parentId)!.children.push(node);
      } else {
        top.push(node);
      }
    }
    // Numerische Labels (z. B. Jahrestag "1.", "2." … "50.") numerisch statt lexikografisch sortieren,
    // damit "10." nicht vor "2." landet. Führende Ganzzahl zählt; sonst alphabetisch.
    const numPrefix = (s: string): number | null => {
      const m = /^\s*(\d+)\s*\.?\s*$/.exec(s);
      return m ? Number(m[1]) : null;
    };
    const sortRec = (nodes: TagNode[]) => {
      nodes.sort((a, b) => {
        const na = numPrefix(a.label);
        const nb = numPrefix(b.label);
        if (na !== null && nb !== null) {
          return na - nb;
        }
        return a.label.localeCompare(b.label);
      });
      for (const n of nodes) {
        sortRec(n.children);
      }
    };
    sortRec(top);
    return top;
  };

  // Baum nach Suchbegriff filtern: Treffer im Label/Pfad behalten; passt ein Knoten selbst,
  // bleiben alle seine Kinder sichtbar (zum Weiterauswählen), sonst nur die passenden Zweige.
  const filterTree = (nodes: TagNode[], q: string): TagNode[] => {
    const ql = q.trim().toLowerCase();
    if (!ql) {
      return nodes;
    }
    const rec = (node: TagNode): TagNode | null => {
      const selfMatch = node.label.toLowerCase().includes(ql) || node.value.toLowerCase().includes(ql);
      const kids = node.children.map((c) => rec(c)).filter((c): c is TagNode => c !== null);
      if (selfMatch) {
        return node;
      }
      if (kids.length > 0) {
        return { ...node, children: kids };
      }
      return null;
    };
    return nodes.map((n) => rec(n)).filter((n): n is TagNode => n !== null);
  };
  const visibleRoots = $derived(filterTree(roots, tagSearch));

  onMount(async () => {
    try {
      roots = buildTree(await getAllTags());
      for (const r of roots) {
        if (r.children.length > 0) {
          expanded.add(r.id);
        }
      }
      const ppl = await getAllPeople({ withHidden: false });
      peopleById = new Map(ppl.people.map((p) => [p.id, p.name || 'Unbenannt']));
    } catch (error) {
      handleError(error, 'Tags konnten nicht geladen werden.');
    }
  });

  const toggleSelected = (id: string) => (selected.has(id) ? selected.delete(id) : selected.add(id));
  const toggleExpanded = (id: string) => (expanded.has(id) ? expanded.delete(id) : expanded.add(id));

  const handleSetVisibility = (assetIds: string[]) => {
    timelineManager.removeAssets(assetIds);
    assetMultiSelectManager.clear();
  };
</script>

{#snippet tagRow(node: TagNode, depth: number)}
  <div class="flex items-center gap-1" style="padding-inline-start: {depth * 1}rem">
    {#if node.children.length > 0}
      <button
        type="button"
        class="flex h-5 w-5 items-center justify-center rounded hover:bg-gray-200 dark:hover:bg-gray-700"
        onclick={() => toggleExpanded(node.id)}
        aria-label="Auf-/zuklappen"
      >
        <Icon icon={expanded.has(node.id) || tagSearchActive ? mdiChevronDown : mdiChevronRight} size="1.1em" />
      </button>
    {:else}
      <span class="w-5"></span>
    {/if}
    <label
      class="flex flex-1 cursor-pointer items-center gap-2 rounded px-1 py-1 hover:bg-gray-100 dark:hover:bg-gray-800"
    >
      <input
        type="checkbox"
        class="size-4 accent-primary"
        checked={selected.has(node.id)}
        onchange={() => toggleSelected(node.id)}
      />
      <span class="text-sm">{node.label}</span>
    </label>
  </div>
  {#if node.children.length > 0 && (expanded.has(node.id) || tagSearchActive)}
    {#each node.children as child (child.id)}
      {@render tagRow(child, depth + 1)}
    {/each}
  {/if}
{/snippet}

<UserPageLayout title="Nach Tags filtern">
  <div class="flex h-full gap-2">
    <!-- Tag-Filter-Panel -->
    <aside
      class="hidden w-64 shrink-0 overflow-y-auto immich-scrollbar border-e border-gray-200 pe-2 dark:border-gray-700 md:block"
    >
      <div class="flex items-center justify-between gap-2 ps-1 pb-2">
        <Text size="small" color="secondary">Filter</Text>
        {#if selected.size > 0 || selectedPeople.size > 0}
          <Button
            size="tiny"
            variant="ghost"
            color="secondary"
            onclick={() => {
              selected.clear();
              selectedPeople.clear();
            }}
          >
            Zurücksetzen ({selected.size + selectedPeople.size})
          </Button>
        {/if}
      </div>

      <!-- Tag-Suche: filtert die Tag-Liste (Label/Pfad) – nicht die Assets -->
      <div class="relative mb-2 ps-1">
        <input
          type="search"
          bind:value={tagSearch}
          placeholder="Tag suchen …"
          class="w-full rounded-lg border border-gray-300 bg-white px-3 py-1.5 text-sm focus:border-primary focus:outline-none dark:border-gray-700 dark:bg-gray-900"
        />
      </div>

      {#if roots.length === 0}
        <Text size="small" color="secondary" class="ps-2">Keine Tags vorhanden.</Text>
      {:else if visibleRoots.length === 0}
        <Text size="small" color="secondary" class="ps-2">Keine passenden Tags.</Text>
      {:else}
        {#each visibleRoots as node (node.id)}
          {@render tagRow(node, 0)}
        {/each}
      {/if}
    </aside>

    <!-- Ergebnisse als Timeline (mit Datums-Scrubber) -->
    <div class="flex flex-1 flex-col">
      <!-- Freitext-Suche (Beschreibung + Dateiname) – UND-verknüpft mit Tags/Personen -->
      <div class="mb-2">
        <input
          type="search"
          bind:value={searchInput}
          oninput={onSearchInput}
          placeholder="Freitext suchen (Beschreibung / Dateiname) …"
          class="w-full rounded-lg border border-gray-300 bg-white px-3 py-2 text-sm focus:border-primary focus:outline-none dark:border-gray-700 dark:bg-gray-900"
        />
      </div>

      <!-- Personen-Filter (verhält sich wie Tags: alles UND-verknüpft) -->
      <div class="mb-2 border-b border-gray-200 pb-1 dark:border-gray-700">
        <SearchPeopleSection {selectedPeople} />
      </div>

      <div class="flex flex-wrap items-center gap-1.5 pb-2 ps-1">
        <Icon icon={mdiTagMultipleOutline} size="1.2em" />
        <Text size="small" color="secondary">{mediaLabel}</Text>
        {#if selected.size === 0 && selectedPeople.size === 0}
          <Text size="small" color="secondary">– alle (Tags/Personen zum Filtern wählen, mehrere = UND)</Text>
        {:else}
          <Text size="small" color="secondary">– gefiltert, alle erfüllt:</Text>
          {#each [...selected] as id (id)}
            <button
              type="button"
              class="flex items-center gap-1 rounded-full bg-primary/15 px-2 py-0.5 text-xs text-primary hover:bg-primary/25"
              onclick={() => selected.delete(id)}
              title="Tag-Filter entfernen"
            >
              {tagLabelById.get(id) ?? '…'}
              <Icon icon={mdiClose} size="0.9em" />
            </button>
          {/each}
          {#each [...selectedPeople] as id (id)}
            <button
              type="button"
              class="flex items-center gap-1 rounded-full bg-gray-200 px-2 py-0.5 text-xs hover:bg-gray-300 dark:bg-gray-700 dark:hover:bg-gray-600"
              onclick={() => selectedPeople.delete(id)}
              title="Personen-Filter entfernen"
            >
              {peopleById.get(id) ?? 'Person'}
              <Icon icon={mdiClose} size="0.9em" />
            </button>
          {/each}
        {/if}
      </div>

      <section class="flex-1 overflow-auto immich-scrollbar">
        <Timeline
          enableRouting={true}
          bind:timelineManager
          {options}
          assetInteraction={assetMultiSelectManager}
          removeAction={AssetAction.UNARCHIVE}
        />
      </section>
    </div>
  </div>
</UserPageLayout>

{#if assetMultiSelectManager.selectionActive}
  <div class="fixed top-0 start-0 w-full z-2">
    <AssetSelectControlBar>
      {@const Actions = getAssetBulkActions($t)}
      <CommandPaletteDefaultProvider name={$t('assets')} actions={Object.values(Actions)} />
      <CreateSharedLink />
      <SelectAllAssets {timelineManager} assetInteraction={assetMultiSelectManager} />
      <!-- LikFoto: prominent veröffentlichen -->
      <PublishAction />
      <ActionButton action={Actions.AddToAlbum} />
      <FavoriteAction
        removeFavorite={assetMultiSelectManager.isAllFavorite}
        onFavorite={(ids, isFavorite) => timelineManager.update(ids, (asset) => (asset.isFavorite = isFavorite))}
      />
      <ButtonContextMenu icon={mdiDotsVertical} title={$t('menu')}>
        <DownloadAction menuItem />
        <ChangeDate menuItem />
        <ChangeDescription menuItem />
        <ChangeLocation menuItem />
        <ArchiveAction
          menuItem
          onArchive={(ids, visibility) => timelineManager.update(ids, (asset) => (asset.visibility = visibility))}
        />
        {#if $preferences.tags.enabled}
          <TagAction menuItem />
        {/if}
        <PublishAction menuItem unpublish />
        <DeleteAssets
          menuItem
          onAssetDelete={(assetIds) => timelineManager.removeAssets(assetIds)}
          onUndoDelete={(assets) => timelineManager.upsertAssets(assets)}
        />
        <SetVisibilityAction menuItem onVisibilitySet={handleSetVisibility} />
      </ButtonContextMenu>
    </AssetSelectControlBar>
  </div>
{/if}
