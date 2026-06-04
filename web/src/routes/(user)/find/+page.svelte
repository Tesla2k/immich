<script lang="ts">
  import GalleryViewer from '$lib/components/shared-components/gallery-viewer/gallery-viewer.svelte';
  import UserPageLayout from '$lib/components/layouts/user-page-layout.svelte';
  import SearchFilterForm from '$lib/components/shared-components/search-bar/search-filter-form.svelte';
  import { assetMultiSelectManager } from '$lib/managers/asset-multi-select-manager.svelte';
  import { featureFlagsManager } from '$lib/managers/feature-flags-manager.svelte';
  import type { Viewport } from '$lib/managers/timeline-manager/types';
  import { lang } from '$lib/stores/preferences.store';
  import { handleError } from '$lib/utils/handle-error';
  import { generateId } from '$lib/utils/generate-id';
  import {
    type AssetResponseDto,
    type MetadataSearchDto,
    searchAssets,
    searchSmart,
    type SmartSearchDto,
  } from '@immich/sdk';
  import { Button, HStack, Icon, LoadingSpinner } from '@immich/ui';
  import { mdiImageOffOutline } from '@mdi/js';
  import { t } from 'svelte-i18n';

  const formId = generateId();
  const searchQuery: MetadataSearchDto | SmartSearchDto = {};

  type SearchTerms = MetadataSearchDto & Pick<SmartSearchDto, 'query' | 'queryAssetId'>;

  const viewport: Viewport = $state({ width: 0, height: 0 });
  let searchResultsElement: HTMLElement | undefined = $state();

  let terms: SearchTerms = $state({});
  let hasSearched = $state(false);
  let nextPage = $state(0);
  let searchResultAssets: AssetResponseDto[] = $state([]);
  let isLoading = $state(false);

  const smartSearchEnabled = $derived(featureFlagsManager.value.smartSearch);

  const onSearch = (payload: SmartSearchDto | MetadataSearchDto) => {
    terms = payload;
    hasSearched = true;
    nextPage = 1;
    searchResultAssets = [];
    assetMultiSelectManager.clear();
    void loadNextPage(true);
  };

  const loadNextPage = async (force?: boolean) => {
    if (!nextPage || (isLoading && !force)) {
      return;
    }
    isLoading = true;

    const searchDto: SearchTerms = {
      page: nextPage,
      withExif: true,
      ...terms,
    };

    const useSmartSearch = smartSearchEnabled && (!!searchDto.query || !!searchDto.queryAssetId);

    try {
      const { assets } = useSmartSearch
        ? await searchSmart({ smartSearchDto: { ...searchDto, language: $lang } })
        : await searchAssets({ metadataSearchDto: searchDto });

      searchResultAssets.push(...assets.items);
      nextPage = Number(assets.nextPage) || 0;
    } catch (error) {
      handleError(error, $t('loading_search_results_failed'));
    } finally {
      isLoading = false;
    }
  };
</script>

<UserPageLayout title={$t('search')}>
  <div class="flex w-full flex-col gap-6 p-4">
    <!-- Suchfelder bleiben immer sichtbar, volle Breite -->
    <div class="w-full">
      <SearchFilterForm {searchQuery} {formId} {onSearch} wide />

      <HStack fullWidth class="mt-6">
        <Button shape="round" size="large" type="reset" color="secondary" fullWidth form={formId}>
          {$t('clear_all')}
        </Button>
        <Button shape="round" size="large" type="submit" fullWidth form={formId}>
          {$t('search')}
        </Button>
      </HStack>
    </div>

    <!-- Ergebnisse direkt darunter, kein Seitenwechsel -->
    {#if hasSearched}
      <hr class="border-gray-200 dark:border-gray-700" />

      <section
        class="w-full"
        bind:clientHeight={viewport.height}
        bind:clientWidth={viewport.width}
        bind:this={searchResultsElement}
      >
        {#if searchResultAssets.length > 0}
          <GalleryViewer
            bind:assets={searchResultAssets}
            assetInteraction={assetMultiSelectManager}
            onIntersected={loadNextPage}
            showArchiveIcon={true}
            {viewport}
            slidingWindowOffset={searchResultsElement?.offsetTop ?? 0}
          />
        {:else if !isLoading}
          <div class="flex min-h-[40vh] w-full place-content-center items-center dark:text-white">
            <div class="flex flex-col content-center items-center text-center">
              <Icon icon={mdiImageOffOutline} size="3.5em" />
              <p class="mt-5 text-3xl font-medium">{$t('no_results')}</p>
              <p class="text-base font-normal">{$t('no_results_description')}</p>
            </div>
          </div>
        {/if}

        {#if isLoading}
          <div class="flex justify-center py-16 items-center">
            <LoadingSpinner size="giant" />
          </div>
        {/if}
      </section>
    {/if}
  </div>
</UserPageLayout>
