import { EntityRef } from '../../core/auth/auth.models';

export interface Provider {
  id: number;
  code: string;
  designation?: string | null;
  address?: string | null;
  phoneNumber?: string | null;
  email?: string | null;
  /** Délai de livraison habituel (jours) ; null = délai par défaut du réappro. */
  leadTimeDays?: number | null;
}

export type ProviderRequest = Omit<Provider, 'id'> & { id?: number };

export interface Batch {
  id: number;
  number: string;
  /** Date ISO (yyyy-MM-dd). */
  expiredDate: string;
  quantity: number;
  provider?: EntityRef | null;
}

export interface BatchRequest {
  id?: number;
  number: string;
  expiredDate: string;
  quantity: number;
  providerId?: number | null;
}

/** Donnée de base « code + description » (catégorie, type, rayon, forme, conditionnement, seuil). */
export interface CodeDescription {
  id: number;
  code: string;
  description?: string | null;
  /** Seuils uniquement. */
  level?: number;
  colorHex?: string | null;
}

export type CodeDescriptionRequest = Omit<CodeDescription, 'id'> & { id?: number };

export interface ProductSummary {
  id: number;
  name: string;
  codeBar?: string | null;
  form?: EntityRef | null;
  category?: EntityRef | null;
  section?: EntityRef | null;
  stockQuantity?: number | null;
  latestSellPrice?: number | null;
}

/** Codes de droits du référentiel. */
export const REF_PATH = {
  root: 'nav.referential',
  providers: 'nav.referential.providers',
  providersManage: 'nav.referential.providers.manage',
  providersDelete: 'nav.referential.providers.delete',
  batches: 'nav.referential.batches',
  batchesManage: 'nav.referential.batches.manage',
  batchesDelete: 'nav.referential.batches.delete',
  masterdata: 'nav.referential.masterdata',
  categories: 'nav.referential.masterdata.categories',
  types: 'nav.referential.masterdata.types',
  sections: 'nav.referential.masterdata.sections',
  thresholds: 'nav.referential.masterdata.thresholds',
  forms: 'nav.referential.masterdata.forms',
  packaging: 'nav.referential.masterdata.packaging',
} as const;
