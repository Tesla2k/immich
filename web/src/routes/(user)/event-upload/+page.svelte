<script lang="ts">
  import { goto } from '$app/navigation';
  import UserPageLayout from '$lib/components/layouts/user-page-layout.svelte';
  import { uploadManager } from '$lib/managers/upload-manager.svelte';
  import { Route } from '$lib/route';
  import { EVENT_TAG_FIELDS } from '$lib/utils/event-upload-fields';
  import { fileUploadHandler, openFilePicker } from '$lib/utils/file-uploader';
  import { handleError } from '$lib/utils/handle-error';
  import { bulkTagAssets, getAllTags, upsertTags } from '@immich/sdk';
  import { Button, Field, HStack, Icon, Input, Text } from '@immich/ui';
  import { mdiClose, mdiImagePlusOutline } from '@mdi/js';
  import { onMount } from 'svelte';

  const extensions = uploadManager.getExtensions();

  // Feldwerte (key → eingegebener Wert)
  let values = $state<Record<string, string>>(Object.fromEntries(EVENT_TAG_FIELDS.map((field) => [field.key, ''])));
  let files = $state<File[]>([]);
  let isUploading = $state(false);
  let isDragging = $state(false);
  // Vorschläge je Feld aus bereits vorhandenen Tags (gegen Tippfehler/Dubletten)
  let suggestions = $state<Record<string, string[]>>({});

  onMount(async () => {
    try {
      const tags = await getAllTags();
      const map: Record<string, string[]> = {};
      for (const field of EVENT_TAG_FIELDS) {
        const prefix = `${field.root}/`;
        map[field.key] = tags
          .filter((tag) => tag.value.startsWith(prefix))
          .map((tag) => tag.value.slice(prefix.length))
          .filter((value) => value && !value.includes('/')) // nur direkte Kinder
          // Suffix (z. B. " n.S.") für die Eingabe abstreifen, damit Wiederauswahl es nicht doppelt anhängt
          .map((value) =>
            field.valueSuffix && value.endsWith(field.valueSuffix)
              ? value.slice(0, -field.valueSuffix.length)
              : value,
          )
          .sort((a, b) => a.localeCompare(b));
      }
      suggestions = map;
    } catch {
      // Vorschläge sind optional – ohne sie funktioniert der Upload trotzdem.
    }
  });

  const dedupeAdd = (incoming: File[]) => {
    const seen = new Set(files.map((file) => `${file.name}-${file.size}`));
    files = [...files, ...incoming.filter((file) => !seen.has(`${file.name}-${file.size}`))];
  };

  const pickFiles = async () => {
    const picked = await openFilePicker({ multiple: true, extensions });
    dedupeAdd(picked);
  };

  const onDrop = (event: DragEvent) => {
    event.preventDefault();
    isDragging = false;
    dedupeAdd([...(event.dataTransfer?.files ?? [])]);
  };

  const removeFile = (target: File) => {
    files = files.filter((file) => file !== target);
  };

  const resetForm = () => {
    values = Object.fromEntries(EVENT_TAG_FIELDS.map((field) => [field.key, '']));
    files = [];
  };

  const canSubmit = $derived(
    files.length > 0 &&
      !isUploading &&
      EVENT_TAG_FIELDS.filter((field) => field.required).every((field) => values[field.key].trim().length > 0),
  );

  const submit = async () => {
    if (!canSubmit) {
      return;
    }
    isUploading = true;
    try {
      // 1) Fotos hochladen → Asset-IDs (inkl. erkannter Duplikate, damit auch die getaggt werden)
      const assetIds = await fileUploadHandler({ files });
      if (assetIds.length === 0) {
        handleError(new Error('no assets'), 'Es wurden keine Fotos hochgeladen.');
        return;
      }

      // 2) Tag-Pfade aus den befüllten Feldern bauen und anlegen (Hierarchie wird serverseitig erzeugt)
      const tagPaths = EVENT_TAG_FIELDS.map((field) => ({ field, value: values[field.key].trim() }))
        .filter((entry) => entry.value.length > 0)
        .map((entry) => `${entry.field.root}/${entry.value}${entry.field.valueSuffix ?? ''}`);

      if (tagPaths.length > 0) {
        const tags = await upsertTags({ tagUpsertDto: { tags: tagPaths } });
        await bulkTagAssets({ tagBulkAssetsDto: { tagIds: tags.map((tag) => tag.id), assetIds } });
      }

      resetForm();
      // Nach dem Upload zu den Fotos wechseln, damit man das Ergebnis sieht.
      await goto(Route.photos());
    } catch (error) {
      handleError(error, 'Upload fehlgeschlagen.');
    } finally {
      isUploading = false;
    }
  };
</script>

<UserPageLayout title="Event hochladen">
  <div class="mx-auto flex w-full max-w-5xl flex-col gap-6 p-4">
    <Text size="small" color="secondary">
      Veranstaltung, Jahr und Ort ausfüllen, Fotos hinzufügen – die Fotos werden hochgeladen und automatisch mit den
      passenden Tags versehen.
    </Text>

    <!-- Felder nebeneinander über die Breite -->
    <div class="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
      {#each EVENT_TAG_FIELDS as field (field.key)}
        <Field label={field.label} required={field.required}>
          <Input
            bind:value={values[field.key]}
            placeholder={field.placeholder}
            list={`event-suggestions-${field.key}`}
            inputmode={field.type === 'year' ? 'numeric' : undefined}
          />
          {#if suggestions[field.key]?.length}
            <datalist id={`event-suggestions-${field.key}`}>
              {#each suggestions[field.key] as suggestion (suggestion)}
                <option value={suggestion}></option>
              {/each}
            </datalist>
          {/if}
        </Field>
      {/each}
    </div>

    <!-- Großer Datei-Bereich: Drag & Drop oder Klick -->
    <div
      role="button"
      tabindex="0"
      ondrop={onDrop}
      ondragover={(event) => {
        event.preventDefault();
        isDragging = true;
      }}
      ondragleave={() => (isDragging = false)}
      onclick={pickFiles}
      onkeydown={(event) => (event.key === 'Enter' || event.key === ' ') && pickFiles()}
      class="flex min-h-64 cursor-pointer flex-col items-center justify-center gap-3 rounded-3xl border-2 border-dashed p-10 text-center transition-colors
        {isDragging
        ? 'border-primary bg-primary/5'
        : 'border-gray-300 hover:bg-gray-50 dark:border-gray-600 dark:hover:bg-gray-800'}"
    >
      <Icon icon={mdiImagePlusOutline} size="3em" />
      <Text size="large">Fotos hierher ziehen oder klicken zum Auswählen</Text>
      {#if files.length > 0}
        <Text color="primary">{files.length} Datei(en) ausgewählt</Text>
      {/if}
    </div>

    {#if files.length > 0}
      <div class="flex flex-wrap gap-2">
        {#each files as file (file.name + file.size)}
          <span class="flex items-center gap-1 rounded-full bg-gray-100 px-3 py-1 text-sm dark:bg-gray-800">
            {file.name}
            <button type="button" onclick={() => removeFile(file)} aria-label="Entfernen" disabled={isUploading}>
              <Icon icon={mdiClose} size="1em" />
            </button>
          </span>
        {/each}
      </div>
    {/if}

    <HStack fullWidth>
      <Button shape="round" size="large" color="secondary" fullWidth onclick={resetForm} disabled={isUploading}>
        Zurücksetzen
      </Button>
      <Button shape="round" size="large" fullWidth onclick={submit} disabled={!canSubmit} loading={isUploading}>
        Hochladen &amp; taggen
      </Button>
    </HStack>
  </div>
</UserPageLayout>
