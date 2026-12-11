import { EntityRef } from '../../core/auth/auth.models';

export interface Group {
  id: number;
  name: string;
  description?: string | null;
  selected?: boolean;
  menus?: EntityRef[] | null;
}

export interface GroupRequest {
  id?: number;
  name: string;
  description?: string | null;
}

export interface MenuNode {
  id: number;
  name: string;
  description?: string | null;
  pathCode?: string | null;
  treeLevel?: number | null;
  sortOrder?: number | null;
  children?: MenuNode[] | null;
}

export interface AppUser {
  id: number;
  login: string;
  name: string;
  email?: string | null;
  phoneNumber?: string | null;
  group?: EntityRef | null;
  profilePhotoUrl?: string | null;
  /** Compte verrouillé après des échecs de connexion répétés. */
  locked?: boolean;
  lockedUntil?: string | null;
}

export interface UserRequest {
  id?: number;
  login: string;
  /** Obligatoire à la création ; omis ou vide en modification = inchangé. */
  password?: string;
  name: string;
  email?: string | null;
  phoneNumber?: string | null;
  groupId?: number | null;
}
