<script lang="ts" module>
  // LikFoto: Tag, der ein Foto für den öffentlichen Coppermine-Export markiert.
  export const PUBLISH_TAG = 'Öffentlich';
</script>

<script lang="ts">
  import MenuOption from '$lib/components/shared-components/context-menu/menu-option.svelte';
  import { assetMultiSelectManager } from '$lib/managers/asset-multi-select-manager.svelte';
  import { eventManager } from '$lib/managers/event-manager.svelte';
  import { handleError } from '$lib/utils/handle-error';
  import { bulkTagAssets, untagAssets, upsertTags } from '@immich/sdk';
  import { IconButton, modalManager, toastManager } from '@immich/ui';
  import { mdiEarth, mdiEarthOff } from '@mdi/js';

  interface Props {
    menuItem?: boolean;
    /** true = Veröffentlichung zurücknehmen (Tag entfernen) */
    unpublish?: boolean;
  }

  let { menuItem = false, unpublish = false }: Props = $props();

  const text = unpublish ? 'Veröffentlichung zurücknehmen' : 'Veröffentlichen';
  const icon = unpublish ? mdiEarthOff : mdiEarth;

  const run = async () => {
    const assets = assetMultiSelectManager.ownedAssets;
    if (assets.length === 0) {
      return;
    }
    const assetIds = assets.map((asset) => asset.id);
    try {
      // Tag sicherstellen (idempotent, liefert Id egal ob neu oder vorhanden)
      const [tag] = await upsertTags({ tagUpsertDto: { tags: [PUBLISH_TAG] } });

      if (unpublish) {
        await untagAssets({ id: tag.id, bulkIdsDto: { ids: assetIds } });
        toastManager.success(`${assetIds.length} Bild(er) wieder offline genommen.`);
      } else {
        await bulkTagAssets({ tagBulkAssetsDto: { tagIds: [tag.id], assetIds } });
        toastManager.success(`${assetIds.length} Bild(er) zur Veröffentlichung markiert.`);
      }
      eventManager.emit('AssetsTag', assetIds);
      assetMultiSelectManager.clear();
    } catch (error) {
      handleError(error, unpublish ? 'Zurücknehmen fehlgeschlagen.' : 'Veröffentlichen fehlgeschlagen.');
    }
  };

  const onClick = () => {
    if (unpublish) {
      void modalManager
        .showDialog({
          title: 'Veröffentlichung zurücknehmen',
          prompt: `${assetMultiSelectManager.ownedAssets.length} Bild(er) wieder aus der öffentlichen Galerie entfernen?`,
        })
        .then((confirmed) => {
          if (confirmed) {
            void run();
          }
        });
    } else {
      void run();
    }
  };
</script>

{#if menuItem}
  <MenuOption {text} {icon} onClick={onClick} />
{:else}
  <IconButton shape="round" color="secondary" variant="ghost" aria-label={text} title={text} {icon} onclick={onClick} />
{/if}
