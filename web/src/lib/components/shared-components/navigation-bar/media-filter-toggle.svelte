<script lang="ts">
  import { MediaType } from '$lib/constants';
  import { mediaFilterStore } from '$lib/stores/media-filter.svelte';
  import { Icon } from '@immich/ui';
  import { mdiImageMultipleOutline, mdiMovieOutline, mdiSelectAll } from '@mdi/js';

  const options = [
    { value: MediaType.Image, label: 'Foto', icon: mdiImageMultipleOutline },
    { value: MediaType.Video, label: 'Film', icon: mdiMovieOutline },
    { value: MediaType.All, label: 'Beide', icon: mdiSelectAll },
  ] as const;
</script>

<!-- LikFoto: globaler Medientyp-Umschalter (Foto / Film / Beide) -->
<div
  role="radiogroup"
  aria-label="Medientyp"
  class="flex items-center gap-0.5 rounded-full border border-gray-300 dark:border-gray-700 p-0.5"
>
  {#each options as option (option.value)}
    {@const active = mediaFilterStore.value === option.value}
    <button
      type="button"
      role="radio"
      aria-checked={active}
      title={option.label}
      onclick={() => mediaFilterStore.set(option.value)}
      class="flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-medium transition-colors
        {active
        ? 'bg-primary text-light'
        : 'text-gray-600 dark:text-gray-300 hover:bg-gray-100 dark:hover:bg-gray-800'}"
    >
      <Icon icon={option.icon} size="1.1em" />
      <span class="hidden md:inline">{option.label}</span>
    </button>
  {/each}
</div>
