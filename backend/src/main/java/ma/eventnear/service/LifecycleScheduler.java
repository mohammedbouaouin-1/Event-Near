package ma.eventnear.service;

import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import ma.eventnear.domain.entity.Booking;
import ma.eventnear.domain.entity.BookingStatusHistory;
import ma.eventnear.domain.entity.EventService;
import ma.eventnear.domain.entity.Proposal;
import ma.eventnear.domain.entity.QuoteRequest;
import ma.eventnear.domain.enums.BookingStatus;
import ma.eventnear.domain.enums.EventServiceStatus;
import ma.eventnear.domain.enums.ProposalStatus;
import ma.eventnear.domain.enums.QuoteRequestStatus;
import ma.eventnear.repository.BookingRepository;
import ma.eventnear.repository.BookingStatusHistoryRepository;
import ma.eventnear.repository.EventServiceRepository;
import ma.eventnear.repository.ProposalRepository;
import ma.eventnear.repository.QuoteRequestRepository;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;

import java.time.Instant;
import java.time.LocalDate;
import java.util.HashSet;
import java.util.List;
import java.util.Set;

@Slf4j
@Component
@RequiredArgsConstructor
public class LifecycleScheduler {

    private final ProposalRepository proposalRepository;
    private final BookingRepository bookingRepository;
    private final BookingStatusHistoryRepository historyRepository;
    private final EventServiceRepository eventServiceRepository;
    private final QuoteRequestRepository quoteRequestRepository;
    private final NotificationService notificationService;

    @Scheduled(cron = "0 0 2 * * *")
    @Transactional
    public void runDailyLifecycleTransitions() {
        LocalDate today = LocalDate.now();
        int expiredProposals = expireOverdueProposals(today);
        int completedBookings = completePastBookings(today);

        if (expiredProposals > 0 || completedBookings > 0) {
            log.info(
                    "Transitions automatiques terminées : {} proposition(s) expirée(s), {} réservation(s) clôturée(s).",
                    expiredProposals,
                    completedBookings
            );
        }
    }

    private int expireOverdueProposals(LocalDate today) {
        List<Proposal> overdue = proposalRepository.findByStatusAndValidUntilBefore(ProposalStatus.PENDING, today);
        if (overdue.isEmpty()) {
            return 0;
        }

        Set<EventService> impactedServices = new HashSet<>();
        for (Proposal proposal : overdue) {
            proposal.setStatus(ProposalStatus.EXPIRED);
            proposalRepository.save(proposal);
            impactedServices.add(proposal.getQuoteRequest().getEventService());
        }

        for (EventService es : impactedServices) {
            recomputeEventServiceStatus(es);
        }
        return overdue.size();
    }

    private int completePastBookings(LocalDate today) {
        LocalDate cutoff = today.minusDays(1);
        List<Booking> pastConfirmed = bookingRepository.findByStatusAndEventDateBefore(BookingStatus.CONFIRMED, cutoff);
        if (pastConfirmed.isEmpty()) {
            return 0;
        }

        Instant now = Instant.now();
        for (Booking booking : pastConfirmed) {
            booking.setStatus(BookingStatus.COMPLETED);
            booking.setCompletedAt(now);
            bookingRepository.save(booking);

            historyRepository.save(BookingStatusHistory.builder()
                    .booking(booking)
                    .previousStatus(BookingStatus.CONFIRMED)
                    .newStatus(BookingStatus.COMPLETED)
                    .changedBy(booking.getOrganizer())
                    .reason("Clôture automatique après la date de l'événement")
                    .build());

            notificationService.notify(
                    booking.getOrganizer(),
                    "BOOKING_COMPLETED",
                    "Prestation terminée",
                    "Votre événement avec " + booking.getProfessional().getBusinessName()
                            + " est terminé. Partagez votre avis pour aider les prochains organisateurs.",
                    "EVENT",
                    booking.getEvent().getId()
            );
        }
        return pastConfirmed.size();
    }

    private void recomputeEventServiceStatus(EventService es) {
        List<Booking> bookings = bookingRepository.findByEventServiceId(es.getId());
        if (bookings.stream().anyMatch(b -> b.getStatus() == BookingStatus.CONFIRMED || b.getStatus() == BookingStatus.COMPLETED)) {
            es.setStatus(EventServiceStatus.CONFIRMED);
        } else if (bookings.stream().anyMatch(b -> b.getStatus() == BookingStatus.PENDING_CONFIRMATION)) {
            es.setStatus(EventServiceStatus.PENDING_CONFIRMATION);
        } else {
            List<Proposal> proposals = proposalRepository.findByQuoteRequestEventServiceId(es.getId());
            if (proposals.stream().anyMatch(p -> p.getStatus() == ProposalStatus.PENDING)) {
                es.setStatus(EventServiceStatus.PROPOSAL_RECEIVED);
            } else {
                List<QuoteRequest> requests = quoteRequestRepository.findByEventServiceId(es.getId());
                boolean hasOpenRequest = requests.stream().anyMatch(r -> r.getStatus() == QuoteRequestStatus.SENT);
                es.setStatus(hasOpenRequest ? EventServiceStatus.QUOTE_REQUESTED : EventServiceStatus.TO_SEARCH);
            }
        }
        eventServiceRepository.save(es);
    }
}
