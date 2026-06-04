import { browser } from '$app/environment';
import { MediaType } from '$lib/constants';
import { AssetTypeEnum } from '@immich/sdk';

const STORAGE_KEY = 'likfoto.mediaFilter';

const load = (): MediaType => {
  if (!browser) {
    return MediaType.All;
  }
  const value = localStorage.getItem(STORAGE_KEY);
  return value === MediaType.Image || value === MediaType.Video ? value : MediaType.All;
};

/**
 * LikFoto: globaler Medientyp-Filter (Foto / Film / Beide), oben in der Top-Bar.
 * Wird in den Timeline-Ansichten (Fotos, Favoriten, Archiv, Tags, Personen …) als
 * `assetType` in die TimelineManagerOptions durchgereicht und in localStorage persistiert.
 */
class MediaFilterStore {
  value = $state<MediaType>(load());

  set(value: MediaType) {
    this.value = value;
    if (browser) {
      localStorage.setItem(STORAGE_KEY, value);
    }
  }

  /** Übersetzt den Filter in den von der Timeline-/Such-API erwarteten AssetType (undefined = beide). */
  get assetType(): AssetTypeEnum | undefined {
    switch (this.value) {
      case MediaType.Image: {
        return AssetTypeEnum.Image;
      }
      case MediaType.Video: {
        return AssetTypeEnum.Video;
      }
      default: {
        return undefined;
      }
    }
  }
}

export const mediaFilterStore = new MediaFilterStore();
