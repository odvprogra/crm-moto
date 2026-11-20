export type Brand = { id: string; name: string; modelCount: number };

export type Version = {
  id: string;
  name: string;
  engineCc: number;
  basePrice: number;
  availableUnits: number;
};

export type Model = {
  id: string;
  brandId: string;
  brandName: string;
  name: string;
  category: string | null;
  versions: Version[];
};

export type Unit = {
  id: string;
  origin: string;
  versionId: string | null;
  vin: string | null;
  serialNumber: string | null;
  identifier: string;
  brand: string;
  model: string;
  versionName: string | null;
  description: string;
  color: string;
  year: number;
  price: number | null;
  status: string;
  ownerId: string | null;
  ownerName: string | null;
};

export type CatalogFormState = {
  message?: string;
  fieldErrors?: Record<string, string>;
};
