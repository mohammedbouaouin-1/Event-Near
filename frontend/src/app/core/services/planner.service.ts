import { Injectable, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';
import { environment } from '../../../environments/environment';
import {
  BookingItem,
  EventPlannerData,
  ProposalItem,
  QuoteRequestItem
} from '../models/planner.models';

@Injectable({ providedIn: 'root' })
export class PlannerService {
  private readonly http = inject(HttpClient);
  private readonly api = environment.apiUrl;

  getEventPlanner(eventId: number): Observable<EventPlannerData> {
    return this.http.get<EventPlannerData>(`${this.api}/events/${eventId}/planner`);
  }

  sendQuoteRequest(
    eventId: number,
    payload: {
      eventServiceId: number;
      professionalId: number;
      serviceId?: number | null;
      budgetHint?: number | null;
      message?: string;
    }
  ): Observable<QuoteRequestItem> {
    return this.http.post<QuoteRequestItem>(`${this.api}/events/${eventId}/quote-requests`, payload);
  }

  acceptProposal(proposalId: number): Observable<BookingItem> {
    return this.http.post<BookingItem>(`${this.api}/proposals/${proposalId}/accept`, {});
  }

  rejectProposal(proposalId: number): Observable<ProposalItem> {
    return this.http.post<ProposalItem>(`${this.api}/proposals/${proposalId}/reject`, {});
  }

  cancelBookingAsOrganizer(bookingId: number, reason: string): Observable<BookingItem> {
    return this.http.patch<BookingItem>(`${this.api}/bookings/${bookingId}/cancel`, { reason });
  }

  completeBookingAsOrganizer(bookingId: number): Observable<BookingItem> {
    return this.http.patch<BookingItem>(`${this.api}/bookings/${bookingId}/complete`, {});
  }

  submitReview(bookingId: number, rating: number, comment?: string): Observable<unknown> {
    return this.http.post(`${this.api}/bookings/${bookingId}/reviews`, { rating, comment });
  }

  listProQuoteRequests(): Observable<QuoteRequestItem[]> {
    return this.http.get<QuoteRequestItem[]>(`${this.api}/pro/quote-requests`);
  }

  declineQuoteRequest(quoteRequestId: number): Observable<QuoteRequestItem> {
    return this.http.patch<QuoteRequestItem>(`${this.api}/pro/quote-requests/${quoteRequestId}/decline`, {});
  }

  submitProposal(
    quoteRequestId: number,
    payload: {
      proposedPrice: number;
      includedServices: string;
      conditions?: string;
      message?: string;
      validUntil: string;
    }
  ): Observable<ProposalItem> {
    return this.http.post<ProposalItem>(`${this.api}/pro/quote-requests/${quoteRequestId}/proposals`, payload);
  }

  listProProposals(): Observable<ProposalItem[]> {
    return this.http.get<ProposalItem[]>(`${this.api}/pro/proposals`);
  }

  withdrawProposal(proposalId: number): Observable<ProposalItem> {
    return this.http.patch<ProposalItem>(`${this.api}/pro/proposals/${proposalId}/withdraw`, {});
  }

  listProBookings(): Observable<BookingItem[]> {
    return this.http.get<BookingItem[]>(`${this.api}/pro/bookings`);
  }

  confirmBooking(bookingId: number): Observable<BookingItem> {
    return this.http.patch<BookingItem>(`${this.api}/pro/bookings/${bookingId}/confirm`, {});
  }

  cancelBookingAsPro(bookingId: number, reason: string): Observable<BookingItem> {
    return this.http.patch<BookingItem>(`${this.api}/pro/bookings/${bookingId}/cancel`, { reason });
  }

  completeBookingAsPro(bookingId: number): Observable<BookingItem> {
    return this.http.patch<BookingItem>(`${this.api}/pro/bookings/${bookingId}/complete`, {});
  }
}
