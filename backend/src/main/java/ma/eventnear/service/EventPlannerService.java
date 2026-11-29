package ma.eventnear.service;

import lombok.RequiredArgsConstructor;
import ma.eventnear.domain.entity.Booking;
import ma.eventnear.domain.entity.Event;
import ma.eventnear.domain.entity.EventService;
import ma.eventnear.domain.entity.Proposal;
import ma.eventnear.domain.entity.User;
import ma.eventnear.domain.enums.BookingStatus;
import ma.eventnear.domain.enums.EventServiceStatus;
import ma.eventnear.domain.enums.ProposalStatus;
import ma.eventnear.dto.booking.BookingResponse;
import ma.eventnear.dto.event.EventPlannerResponse;
import ma.eventnear.dto.event.EventResponse;
import ma.eventnear.dto.quote.ProposalResponse;
import ma.eventnear.dto.quote.QuoteRequestResponse;
import ma.eventnear.exception.ApiException;
import ma.eventnear.repository.*;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.util.Comparator;
import java.util.List;

@Service
@RequiredArgsConstructor
@Transactional(readOnly = true)
public class EventPlannerService {

    private final UserRepository userRepository;
    private final EventRepository eventRepository;
    private final QuoteRequestRepository quoteRequestRepository;
    private final ProposalRepository proposalRepository;
    private final BookingRepository bookingRepository;
    private final QuoteAndBookingService quoteAndBookingService;

    public EventPlannerResponse getEventPlanner(String organizerEmail, Long eventId) {
        User organizer = userRepository.findByEmailIgnoreCase(organizerEmail)
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "Utilisateur introuvable"));

        Event event = eventRepository.findByIdAndOrganizerId(eventId, organizer.getId())
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "Événement introuvable"));

        List<QuoteRequestResponse> requests = quoteRequestRepository.findByEventIdOrderByCreatedAtDesc(event.getId()).stream()
                .map(QuoteRequestResponse::from)
                .toList();

        List<Proposal> proposalEntities = proposalRepository.findByQuoteRequestEventIdOrderByCreatedAtDesc(event.getId());
        List<ProposalResponse> proposals = proposalEntities.stream()
                .map(ProposalResponse::from)
                .toList();

        List<Booking> bookingEntities = bookingRepository.findByEventIdOrderByCreatedAtDesc(event.getId());
        List<BookingResponse> bookings = bookingEntities.stream()
                .map(quoteAndBookingService::toBookingResponse)
                .toList();

        EventPlannerResponse.BudgetSummary budget = computeBudget(event, proposalEntities, bookingEntities);

        return new EventPlannerResponse(
                EventResponse.from(event),
                budget,
                requests,
                proposals,
                bookings
        );
    }

    private EventPlannerResponse.BudgetSummary computeBudget(
            Event event,
            List<Proposal> proposals,
            List<Booking> bookings
    ) {
        BigDecimal totalBudget = event.getTotalBudget();

        BigDecimal confirmedAmount = bookings.stream()
                .filter(b -> b.getStatus() == BookingStatus.CONFIRMED || b.getStatus() == BookingStatus.COMPLETED)
                .map(Booking::getAgreedPrice)
                .reduce(BigDecimal.ZERO, BigDecimal::add);

        BigDecimal pendingAmount = bookings.stream()
                .filter(b -> b.getStatus() == BookingStatus.PENDING_CONFIRMATION)
                .map(Booking::getAgreedPrice)
                .reduce(BigDecimal.ZERO, BigDecimal::add);

        BigDecimal estimatedPendingProposalsMin = BigDecimal.ZERO;
        for (EventService es : event.getServices()) {
            if (es.getStatus() == EventServiceStatus.CONFIRMED || es.getStatus() == EventServiceStatus.PENDING_CONFIRMATION) {
                continue;
            }
            BigDecimal minForService = proposals.stream()
                    .filter(p -> p.getStatus() == ProposalStatus.PENDING
                            && p.getQuoteRequest().getEventService().getId().equals(es.getId()))
                    .map(Proposal::getProposedPrice)
                    .min(Comparator.naturalOrder())
                    .orElse(BigDecimal.ZERO);
            estimatedPendingProposalsMin = estimatedPendingProposalsMin.add(minForService);
        }

        BigDecimal remainingBudget = totalBudget.subtract(confirmedAmount);
        BigDecimal usedPercentage = totalBudget.compareTo(BigDecimal.ZERO) > 0
                ? confirmedAmount.multiply(BigDecimal.valueOf(100)).divide(totalBudget, 2, RoundingMode.HALF_UP)
                : BigDecimal.ZERO;

        boolean overBudget = confirmedAmount.compareTo(totalBudget) > 0;
        boolean atRisk = confirmedAmount.add(pendingAmount).compareTo(totalBudget) > 0;

        return new EventPlannerResponse.BudgetSummary(
                totalBudget,
                confirmedAmount,
                pendingAmount,
                estimatedPendingProposalsMin,
                remainingBudget,
                usedPercentage,
                overBudget,
                atRisk
        );
    }
}
