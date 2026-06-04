import { goto } from '$app/navigation';
import { Route } from '$lib/route';

/**
 * LikFoto: öffnet die Vollseiten-Event-Upload-Ansicht (die einzige Upload-Methode).
 * Lädt Fotos hoch und versieht sie automatisch mit den Hierarchie-Tags
 * (siehe `event-upload-fields.ts`).
 */
export const openEventUpload = () => goto(Route.eventUpload());
