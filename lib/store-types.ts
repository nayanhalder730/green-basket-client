export interface Store {
  id: string;
  name: string;
  slug: string;
  description: string;
  logo: string | null;
  banner: string | null;
  address: string;
  phone: string;
  email: string;
  managerId: string | null;
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface PublicCartStore {
  id: string;
  name: string;
  slug: string;
  logo: string | null;
  isActive: boolean;
}

export interface StoreListData {
  stores: Store[];
}

export interface StoreDetailData {
  store: Store;
}

/** Profile fields a store manager is allowed to update on their assigned store. */
export interface StoreUpdateInput {
  name: string;
  description: string;
  logo: string | null;
  banner: string | null;
  address: string;
  phone: string;
  email: string;
}
