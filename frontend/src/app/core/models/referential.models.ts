export interface City {
  id: number;
  name: string;
  region?: string | null;
}

export interface Category {
  id: number;
  name: string;
  slug: string;
  icon?: string | null;
  description?: string | null;
}

export interface EventType {
  id: number;
  name: string;
  slug: string;
  description?: string | null;
}
