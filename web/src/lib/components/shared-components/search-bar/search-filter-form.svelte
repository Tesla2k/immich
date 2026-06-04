<script lang="ts">
  import SearchCameraSection from '$lib/components/shared-components/search-bar/search-camera-section.svelte';
  import SearchDateSection from '$lib/components/shared-components/search-bar/search-date-section.svelte';
  import SearchDisplaySection from '$lib/components/shared-components/search-bar/search-display-section.svelte';
  import SearchLocationSection from '$lib/components/shared-components/search-bar/search-location-section.svelte';
  import SearchMediaSection from '$lib/components/shared-components/search-bar/search-media-section.svelte';
  import SearchPeopleSection from '$lib/components/shared-components/search-bar/search-people-section.svelte';
  import SearchRatingsSection from '$lib/components/shared-components/search-bar/search-ratings-section.svelte';
  import SearchTagsSection from '$lib/components/shared-components/search-bar/search-tags-section.svelte';
  import SearchTextSection from '$lib/components/shared-components/search-bar/search-text-section.svelte';
  import { MediaType, QueryType, validQueryTypes } from '$lib/constants';
  import { preferences } from '$lib/stores/user.store';
  import type { SearchFilter } from '$lib/types';
  import { parseUtcDate } from '$lib/utils/date-time';
  import { AssetTypeEnum, AssetVisibility, type MetadataSearchDto, type SmartSearchDto } from '@immich/sdk';
  import type { DateTime } from 'luxon';
  import { SvelteSet } from 'svelte/reactivity';

  type Props = {
    searchQuery: MetadataSearchDto | SmartSearchDto;
    onSearch: (search: SmartSearchDto | MetadataSearchDto) => void;
    formId: string;
    /** Vollseiten-Layout: Sektionen in mehrspaltigem Raster über die ganze Breite */
    wide?: boolean;
  };

  let { searchQuery, onSearch, formId, wide = false }: Props = $props();

  const parseOptionalDate = (dateString?: DateTime) => (dateString ? parseUtcDate(dateString.toString()) : undefined);
  const toStartOfDayDate = (dateString: string) => parseUtcDate(dateString)?.startOf('day') || undefined;

  function withNullAsUndefined<T>(value: T | null) {
    return value === null ? undefined : value;
  }

  function storeQueryType(type: SearchFilter['queryType']) {
    localStorage.setItem('searchQueryType', type);
  }

  function defaultQueryType(): QueryType {
    const storedQueryType = localStorage.getItem('searchQueryType') as QueryType;
    return validQueryTypes.has(storedQueryType) ? storedQueryType : QueryType.SMART;
  }

  const asFilter = (searchQuery: SmartSearchDto | MetadataSearchDto): SearchFilter => {
    let query = '';
    if ('query' in searchQuery && searchQuery.query) {
      query = searchQuery.query;
    }
    if ('originalFileName' in searchQuery && searchQuery.originalFileName) {
      query = searchQuery.originalFileName;
    }

    return {
      query,
      ocr: searchQuery.ocr,
      queryType: defaultQueryType(),
      queryAssetId: 'queryAssetId' in searchQuery ? searchQuery.queryAssetId : undefined,
      personIds: new SvelteSet('personIds' in searchQuery ? searchQuery.personIds : []),
      tagIds:
        'tagIds' in searchQuery
          ? searchQuery.tagIds === null
            ? null
            : new SvelteSet(searchQuery.tagIds)
          : new SvelteSet(),
      location: {
        country: withNullAsUndefined(searchQuery.country),
        state: withNullAsUndefined(searchQuery.state),
        city: withNullAsUndefined(searchQuery.city),
      },
      camera: {
        make: withNullAsUndefined(searchQuery.make),
        model: withNullAsUndefined(searchQuery.model),
        lensModel: withNullAsUndefined(searchQuery.lensModel),
      },
      date: {
        takenAfter: searchQuery.takenAfter ? toStartOfDayDate(searchQuery.takenAfter) : undefined,
        takenBefore: searchQuery.takenBefore ? toStartOfDayDate(searchQuery.takenBefore) : undefined,
      },
      display: {
        isArchive: searchQuery.visibility === AssetVisibility.Archive,
        isFavorite: searchQuery.isFavorite ?? false,
        isNotInAlbum: 'isNotInAlbum' in searchQuery ? (searchQuery.isNotInAlbum ?? false) : false,
      },
      mediaType:
        searchQuery.type === AssetTypeEnum.Image
          ? MediaType.Image
          : searchQuery.type === AssetTypeEnum.Video
            ? MediaType.Video
            : MediaType.All,
      rating: searchQuery.rating,
    };
  };

  let filter: SearchFilter = $state(asFilter(searchQuery));

  const resetForm = () => {
    filter = {
      query: '',
      ocr: undefined,
      queryType: defaultQueryType(),
      personIds: new SvelteSet(),
      tagIds: new SvelteSet(),
      location: {},
      camera: {},
      date: {},
      display: {
        isArchive: false,
        isFavorite: false,
        isNotInAlbum: false,
      },
      mediaType: MediaType.All,
      rating: undefined,
    };
  };

  const search = () => {
    let type: AssetTypeEnum | undefined = undefined;
    if (filter.mediaType === MediaType.Image) {
      type = AssetTypeEnum.Image;
    } else if (filter.mediaType === MediaType.Video) {
      type = AssetTypeEnum.Video;
    }

    const query = filter.query || undefined;

    const payload: SmartSearchDto | MetadataSearchDto = {
      query: filter.queryType === 'smart' ? query : undefined,
      queryAssetId: filter.queryAssetId || undefined,
      ocr: filter.queryType === 'ocr' ? query : undefined,
      originalFileName: filter.queryType === 'metadata' ? query : undefined,
      description: filter.queryType === 'description' ? query : undefined,
      country: filter.location.country,
      state: filter.location.state,
      city: filter.location.city,
      make: filter.camera.make,
      model: filter.camera.model,
      lensModel: filter.camera.lensModel,
      takenAfter: parseOptionalDate(filter.date.takenAfter)?.startOf('day').toISO() || undefined,
      takenBefore: parseOptionalDate(filter.date.takenBefore)?.endOf('day').toISO() || undefined,
      visibility: filter.display.isArchive ? AssetVisibility.Archive : undefined,
      isFavorite: filter.display.isFavorite || undefined,
      isNotInAlbum: filter.display.isNotInAlbum || undefined,
      personIds: filter.personIds.size > 0 ? [...filter.personIds] : undefined,
      tagIds: filter.tagIds === null ? null : filter.tagIds.size > 0 ? [...filter.tagIds] : undefined,
      type,
      rating: filter.rating,
    };

    onSearch(payload);
  };

  const onreset = (event: Event) => {
    event.preventDefault();
    resetForm();
  };

  const onsubmit = (event: Event) => {
    event.preventDefault();
    storeQueryType(filter.queryType);
    search();
  };

  $effect(() => {
    storeQueryType(filter.queryType);
  });
</script>

<form id={formId} autocomplete="off" {onsubmit} {onreset}>
  {#if wide}
    <!-- Vollseiten-Layout: Sektionen mehrspaltig über die ganze Breite -->
    <div class="grid grid-cols-1 gap-x-8 gap-y-6 pb-2 lg:grid-cols-2 xl:grid-cols-3" tabindex="-1">
      <SearchPeopleSection bind:selectedPeople={filter.personIds} />
      <SearchTextSection bind:query={filter.query} bind:queryType={filter.queryType} />
      <SearchTagsSection bind:selectedTags={filter.tagIds} />
      <SearchLocationSection bind:filters={filter.location} />
      <SearchCameraSection bind:filters={filter.camera} />
      <SearchDateSection bind:filters={filter.date} />
      {#if $preferences?.ratings.enabled}
        <SearchRatingsSection bind:rating={filter.rating} />
      {/if}
      <SearchMediaSection bind:filteredMedia={filter.mediaType} />
      <SearchDisplaySection bind:filters={filter.display} />
    </div>
  {:else}
    <div class="flex flex-col gap-5 pb-2" tabindex="-1">
      <!-- PEOPLE -->
      <SearchPeopleSection bind:selectedPeople={filter.personIds} />

      <!-- TEXT -->
      <SearchTextSection bind:query={filter.query} bind:queryType={filter.queryType} />

      <!-- TAGS -->
      <SearchTagsSection bind:selectedTags={filter.tagIds} />

      <!-- LOCATION -->
      <SearchLocationSection bind:filters={filter.location} />

      <!-- CAMERA MODEL -->
      <SearchCameraSection bind:filters={filter.camera} />

      <!-- DATE RANGE -->
      <SearchDateSection bind:filters={filter.date} />

      <!-- RATING -->
      {#if $preferences?.ratings.enabled}
        <SearchRatingsSection bind:rating={filter.rating} />
      {/if}

      <div class="grid md:grid-cols-2 gap-x-5 gap-y-10">
        <!-- MEDIA TYPE (Film/Foto/Beide) -->
        <SearchMediaSection bind:filteredMedia={filter.mediaType} />

        <!-- DISPLAY OPTIONS -->
        <SearchDisplaySection bind:filters={filter.display} />
      </div>
    </div>
  {/if}
</form>
