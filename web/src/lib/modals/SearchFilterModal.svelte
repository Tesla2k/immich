<script lang="ts">
  import SearchFilterForm from '$lib/components/shared-components/search-bar/search-filter-form.svelte';
  import { generateId } from '$lib/utils/generate-id';
  import type { MetadataSearchDto, SmartSearchDto } from '@immich/sdk';
  import { Button, HStack, Modal, ModalBody, ModalFooter } from '@immich/ui';
  import { mdiTune } from '@mdi/js';
  import { t } from 'svelte-i18n';

  type Props = {
    searchQuery: MetadataSearchDto | SmartSearchDto;
    onClose: (search?: SmartSearchDto | MetadataSearchDto) => void;
  };

  let { searchQuery, onClose }: Props = $props();
  const formId = generateId();
</script>

<Modal icon={mdiTune} size="giant" title={$t('search_options')} {onClose}>
  <ModalBody>
    <SearchFilterForm {searchQuery} {formId} onSearch={(payload) => onClose(payload)} />
  </ModalBody>

  <ModalFooter>
    <HStack fullWidth>
      <Button shape="round" size="large" type="reset" color="secondary" fullWidth form={formId}
        >{$t('clear_all')}</Button
      >
      <Button shape="round" size="large" type="submit" fullWidth form={formId}>{$t('search')}</Button>
    </HStack>
  </ModalFooter>
</Modal>
