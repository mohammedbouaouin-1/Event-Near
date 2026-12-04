package ma.eventnear.service;

import ma.eventnear.domain.entity.Booking;
import ma.eventnear.domain.entity.EventService;
import ma.eventnear.domain.entity.Proposal;
import ma.eventnear.domain.entity.QuoteRequest;
import ma.eventnear.domain.enums.BookingStatus;
import ma.eventnear.domain.enums.EventServiceStatus;
import ma.eventnear.domain.enums.ProposalStatus;
import ma.eventnear.domain.enums.QuoteRequestStatus;
import ma.eventnear.repository.BookingRepository;
import ma.eventnear.repository.EventServiceRepository;
import ma.eventnear.repository.ProposalRepository;
import ma.eventnear.repository.QuoteRequestRepository;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

import java.util.List;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
class QuoteAndBookingServiceTest {

    @Mock private BookingRepository bookingRepository;
    @Mock private EventServiceRepository eventServiceRepository;
    @Mock private ProposalRepository proposalRepository;
    @Mock private QuoteRequestRepository quoteRequestRepository;

    @InjectMocks private QuoteAndBookingService service;

    private final EventService need = EventService.builder().id(1L).build();

    @Test
    void confirmedBookingTakesPriority() {
        when(bookingRepository.findByEventServiceId(1L)).thenReturn(List.of(
                Booking.builder().status(BookingStatus.PENDING_CONFIRMATION).build(),
                Booking.builder().status(BookingStatus.CONFIRMED).build()));
        checkStatus(EventServiceStatus.CONFIRMED);
    }

    @Test
    void pendingBookingNeedsConfirmation() {
        when(bookingRepository.findByEventServiceId(1L)).thenReturn(List.of(
                Booking.builder().status(BookingStatus.PENDING_CONFIRMATION).build()));
        checkStatus(EventServiceStatus.PENDING_CONFIRMATION);
    }

    @Test
    void pendingProposalMeansQuoteReceived() {
        when(proposalRepository.findByQuoteRequestEventServiceIdAndStatus(1L, ProposalStatus.PENDING))
                .thenReturn(List.of(Proposal.builder().status(ProposalStatus.PENDING).build()));
        checkStatus(EventServiceStatus.PROPOSAL_RECEIVED);
    }

    @Test
    void sentRequestMeansQuoteRequested() {
        when(quoteRequestRepository.findByEventServiceId(1L)).thenReturn(List.of(
                QuoteRequest.builder().status(QuoteRequestStatus.SENT).build()));
        checkStatus(EventServiceStatus.QUOTE_REQUESTED);
    }

    @Test
    void cancelledBookingDoesNotPreventNewSearch() {
        when(bookingRepository.findByEventServiceId(1L)).thenReturn(List.of(
                Booking.builder().status(BookingStatus.CANCELLED).build()));
        checkStatus(EventServiceStatus.TO_SEARCH);
    }

    private void checkStatus(EventServiceStatus expected) {
        service.refreshEventServiceStatus(need);
        assertEquals(expected, need.getStatus());
        verify(eventServiceRepository).save(need);
    }
}
