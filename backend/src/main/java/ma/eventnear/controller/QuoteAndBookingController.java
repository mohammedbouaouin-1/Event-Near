package ma.eventnear.controller;

import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import ma.eventnear.dto.booking.BookingResponse;
import ma.eventnear.dto.booking.CancelBookingRequest;
import ma.eventnear.dto.event.EventPlannerResponse;
import ma.eventnear.dto.quote.ProposalCreate;
import ma.eventnear.dto.quote.ProposalResponse;
import ma.eventnear.dto.quote.QuoteRequestCreate;
import ma.eventnear.dto.quote.QuoteRequestResponse;
import ma.eventnear.service.EventPlannerService;
import ma.eventnear.service.QuoteAndBookingService;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.*;

import java.util.List;

@RestController
@RequestMapping("/api/v1")
@RequiredArgsConstructor
@Tag(name = "Devis, Réservations & Event Planner", description = "Cycle complet demandes de devis, propositions, réservations et suivi budgétaire")
public class QuoteAndBookingController {

    private final QuoteAndBookingService quoteAndBookingService;
    private final EventPlannerService eventPlannerService;

    @GetMapping("/events/{eventId}/planner")
    @Operation(summary = "Vue Event Planner et Budget Manager d'un événement")
    public EventPlannerResponse getEventPlanner(Authentication auth, @PathVariable Long eventId) {
        return eventPlannerService.getEventPlanner(auth.getName(), eventId);
    }

    @PostMapping("/events/{eventId}/quote-requests")
    @Operation(summary = "Envoyer une demande de devis à un prestataire")
    public ResponseEntity<QuoteRequestResponse> createQuoteRequest(
            Authentication auth,
            @PathVariable Long eventId,
            @Valid @RequestBody QuoteRequestCreate request
    ) {
        return ResponseEntity.status(HttpStatus.CREATED)
                .body(quoteAndBookingService.createQuoteRequest(auth.getName(), eventId, request));
    }

    @PostMapping("/proposals/{proposalId}/accept")
    @Operation(summary = "Accepter une proposition (crée une réservation EN_ATTENTE)")
    public ResponseEntity<BookingResponse> acceptProposal(Authentication auth, @PathVariable Long proposalId) {
        return ResponseEntity.status(HttpStatus.CREATED)
                .body(quoteAndBookingService.acceptProposal(auth.getName(), proposalId));
    }

    @PostMapping("/proposals/{proposalId}/reject")
    @Operation(summary = "Refuser une proposition commerciale")
    public ProposalResponse rejectProposal(Authentication auth, @PathVariable Long proposalId) {
        return quoteAndBookingService.rejectProposal(auth.getName(), proposalId);
    }

    @GetMapping("/bookings")
    @Operation(summary = "Lister mes réservations (organisateur)")
    public List<BookingResponse> listOrganizerBookings(Authentication auth) {
        return quoteAndBookingService.listOrganizerBookings(auth.getName());
    }

    @PatchMapping("/bookings/{bookingId}/cancel")
    @Operation(summary = "Annuler une réservation (organisateur)")
    public BookingResponse cancelBookingAsOrganizer(
            Authentication auth,
            @PathVariable Long bookingId,
            @Valid @RequestBody CancelBookingRequest request
    ) {
        return quoteAndBookingService.cancelBookingAsOrganizer(auth.getName(), bookingId, request.reason());
    }

    @PatchMapping("/bookings/{bookingId}/complete")
    @Operation(summary = "Marquer une réservation comme terminée (organisateur)")
    public BookingResponse completeBookingAsOrganizer(Authentication auth, @PathVariable Long bookingId) {
        return quoteAndBookingService.completeBookingAsOrganizer(auth.getName(), bookingId);
    }

    @GetMapping("/pro/quote-requests")
    @Operation(summary = "Lister les demandes de devis reçues (professionnel)")
    public List<QuoteRequestResponse> listProQuoteRequests(Authentication auth) {
        return quoteAndBookingService.listProQuoteRequests(auth.getName());
    }

    @PatchMapping("/pro/quote-requests/{quoteRequestId}/decline")
    @Operation(summary = "Refuser une demande de devis (professionnel)")
    public QuoteRequestResponse declineQuoteRequest(Authentication auth, @PathVariable Long quoteRequestId) {
        return quoteAndBookingService.declineQuoteRequest(auth.getName(), quoteRequestId);
    }

    @PostMapping("/pro/quote-requests/{quoteRequestId}/proposals")
    @Operation(summary = "Envoyer une proposition commerciale en réponse à une demande")
    public ResponseEntity<ProposalResponse> submitProposal(
            Authentication auth,
            @PathVariable Long quoteRequestId,
            @Valid @RequestBody ProposalCreate request
    ) {
        return ResponseEntity.status(HttpStatus.CREATED)
                .body(quoteAndBookingService.submitProposal(auth.getName(), quoteRequestId, request));
    }

    @GetMapping("/pro/proposals")
    @Operation(summary = "Lister mes propositions envoyées (professionnel)")
    public List<ProposalResponse> listProProposals(Authentication auth) {
        return quoteAndBookingService.listProProposals(auth.getName());
    }

    @PatchMapping("/pro/proposals/{proposalId}/withdraw")
    @Operation(summary = "Retirer une proposition en attente")
    public ProposalResponse withdrawProposal(Authentication auth, @PathVariable Long proposalId) {
        return quoteAndBookingService.withdrawProposal(auth.getName(), proposalId);
    }

    @GetMapping("/pro/bookings")
    @Operation(summary = "Lister mes réservations (professionnel)")
    public List<BookingResponse> listProBookings(Authentication auth) {
        return quoteAndBookingService.listProBookings(auth.getName());
    }

    @PatchMapping("/pro/bookings/{bookingId}/confirm")
    @Operation(summary = "Confirmer la disponibilité et valider la réservation")
    public BookingResponse confirmBooking(Authentication auth, @PathVariable Long bookingId) {
        return quoteAndBookingService.confirmBooking(auth.getName(), bookingId);
    }

    @PatchMapping("/pro/bookings/{bookingId}/cancel")
    @Operation(summary = "Annuler une réservation (professionnel)")
    public BookingResponse cancelBookingAsPro(
            Authentication auth,
            @PathVariable Long bookingId,
            @Valid @RequestBody CancelBookingRequest request
    ) {
        return quoteAndBookingService.cancelBookingAsPro(auth.getName(), bookingId, request.reason());
    }

    @PatchMapping("/pro/bookings/{bookingId}/complete")
    @Operation(summary = "Marquer une réservation comme terminée (professionnel)")
    public BookingResponse completeBookingAsPro(Authentication auth, @PathVariable Long bookingId) {
        return quoteAndBookingService.completeBookingAsPro(auth.getName(), bookingId);
    }
}
