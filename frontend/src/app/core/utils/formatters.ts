import { UserRole } from '../models/auth.models';
import { EventStatus } from '../models/event.models';
import { BookingStatus, ProposalStatus } from '../models/planner.models';

const CATEGORY_PHOTOS = new Set([
  'salle',
  'traiteur',
  'dj-animation',
  'photo-video',
  'decoration',
  'patisserie',
  'audiovisuel',
  'transport'
]);

const AMOUNT_FORMATTER = new Intl.NumberFormat('fr-FR', { maximumFractionDigits: 0 });

const EVENT_STATUS_LABELS: Record<EventStatus, string> = {
  PLANNING: 'En préparation',
  CONFIRMED: 'Confirmé',
  COMPLETED: 'Terminé',
  CANCELLED: 'Annulé'
};

const BOOKING_STATUS_LABELS: Record<BookingStatus, string> = {
  PENDING_CONFIRMATION: 'En attente',
  CONFIRMED: 'Confirmée',
  CANCELLED: 'Annulée',
  COMPLETED: 'Terminée'
};

const ROLE_LABELS: Record<UserRole, string> = {
  ORGANIZER: 'Organisateur',
  PROFESSIONAL: 'Professionnel',
  ADMIN: 'Administrateur'
};

/** Retourne la date locale courante au format ISO YYYY-MM-DD. */
export function todayIso(): string {
  return new Date(Date.now() - new Date().getTimezoneOffset() * 60000).toISOString().slice(0, 10);
}

/** Formate un montant numérique en style français sans décimales. */
export function formatAmount(value: number | string | null | undefined): string {
  return AMOUNT_FORMATTER.format(Number(value ?? 0));
}

/** Extrait 1 à 2 initiales en majuscules à partir d'un nom ou d'une enseigne. */
export function getInitials(name: string | null | undefined, fallback = '?'): string {
  const parts = (name ?? '').trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return fallback;
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
}

/** Résout l'image de couverture correspondant au slug d'une catégorie. */
export function categoryImage(slug: string): string {
  return CATEGORY_PHOTOS.has(slug) ? `/images/${slug}.jpg` : '/images/hero-fes.jpg';
}

/** Libellé français d'un rôle utilisateur. */
export function formatRoleLabel(role: UserRole | null | undefined): string {
  return role ? (ROLE_LABELS[role] ?? 'Organisateur') : 'Organisateur';
}

/** Libellé français du statut d'un événement. */
export function formatEventStatus(status: EventStatus): string {
  return EVENT_STATUS_LABELS[status] ?? status;
}

/** Libellé français du statut d'une réservation. */
export function formatBookingStatus(status: BookingStatus): string {
  return BOOKING_STATUS_LABELS[status] ?? status;
}

export function formatProposalStatus(status: ProposalStatus): string {
  const labels: Record<ProposalStatus, string> = {
    PENDING: 'En attente',
    ACCEPTED: 'Acceptée',
    REJECTED: 'Refusée',
    WITHDRAWN: 'Retirée',
    EXPIRED: 'Expirée'
  };
  return labels[status] ?? status;
}
