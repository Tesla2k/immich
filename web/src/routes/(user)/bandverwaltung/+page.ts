import { authenticate } from '$lib/utils/auth';
import { getFormatter } from '$lib/utils/i18n';
import type { PageLoad } from './$types';

export const load = (async ({ url }) => {
  // LikFoto: Bandverwaltung ist ein Admin-Werkzeug
  await authenticate(url, { admin: true });
  await getFormatter();

  return {
    meta: {
      title: 'Bandverwaltung',
    },
  };
}) satisfies PageLoad;
