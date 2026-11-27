export type Brand = { id: string; name: string; modelCount: number };

export type TechnicalSpecs = {
  engineType: string | null;
  powerHp: number | null;
  torqueNm: number | null;
  transmission: string | null;
  fuelSystem: string | null;
  cooling: string | null;
  startSystem: string | null;
  frontBrake: string | null;
  rearBrake: string | null;
  tires: string | null;
  fuelCapacityLiters: number | null;
  weightKg: number | null;
  seatHeightMm: number | null;
  topSpeedKmh: number | null;
  highlights: string | null;
};

export type Version = {
  id: string;
  name: string;
  engineCc: number;
  basePrice: number;
  availableUnits: number;
  specs: TechnicalSpecs;
};

export type Datasheet = {
  versionId: string;
  brand: string;
  model: string;
  category: string | null;
  version: string;
  engineCc: number;
  price: number;
  unitId: string | null;
  vin: string | null;
  color: string | null;
  year: number | null;
  status: string | null;
  specs: TechnicalSpecs;
  generatedAt: string;
  title: string;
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
