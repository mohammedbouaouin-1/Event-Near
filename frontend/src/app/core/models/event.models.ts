export type EventStatus = 'PLANNING' | 'CONFIRMED' | 'COMPLETED' | 'CANCELLED';
export type EventServiceStatus =
  | 'TO_SEARCH'
  | 'QUOTE_REQUESTED'
  | 'PROPOSAL_RECEIVED'
  | 'PENDING_CONFIRMATION'
  | 'CONFIRMED';

export interface EventServiceItem {
  id: number;
  categoryId: number;
  categoryName: string;
  allocatedBudget?: number | null;
  notes?: string | null;
  status: EventServiceStatus;
}

export interface EventItem {
  id: number;
  title: string;
  eventTypeId: number;
  eventTypeName: string;
  cityId: number;
  cityName: string;
  eventDate: string;
  guestCount: number;
  totalBudget: number;
  description?: string | null;
  status: EventStatus;
  createdAt: string;
  services: EventServiceItem[];
}

export interface EventPayload {
  title: string;
  eventTypeId: number;
  cityId: number;
  eventDate: string;
  guestCount: number;
  totalBudget: number;
  description?: string;
  services: {
    categoryId: number;
    allocatedBudget?: number | null;
    notes?: string;
  }[];
}
