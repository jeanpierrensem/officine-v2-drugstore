export interface Site {
  id: number;
  code: string;
  libelle: string;
  responsableUserId?: number | null;
  actif: boolean;
  magasinCentralId?: number | null;
}

export interface SiteRequest {
  id?: number;
  code: string;
  libelle: string;
  responsableUserId?: number | null;
  actif: boolean;
}

export interface CentralStore {
  id: number;
  siteId: number;
  code: string;
  libelle: string;
}

export interface CentralStoreRequest {
  id?: number;
  siteId: number;
  code: string;
  libelle: string;
}

export interface SalesOutlet {
  id: number;
  siteId: number;
  code: string;
  libelle: string;
  adresse?: string | null;
  phone?: string | null;
  actif: boolean;
}

export interface SalesOutletRequest {
  id?: number;
  siteId: number;
  code: string;
  libelle: string;
  adresse?: string | null;
  phone?: string | null;
  actif: boolean;
}

export const ORG_PATH = {
  root: 'nav.organisation',
  sites: 'nav.organisation.sites',
  sitesManage: 'nav.organisation.sites.manage',
  sitesDelete: 'nav.organisation.sites.delete',
  central: 'nav.organisation.central_stores',
  centralManage: 'nav.organisation.central_stores.manage',
  centralDelete: 'nav.organisation.central_stores.delete',
  outlets: 'nav.organisation.sales_outlets',
  outletsManage: 'nav.organisation.sales_outlets.manage',
  outletsDelete: 'nav.organisation.sales_outlets.delete',
} as const;
