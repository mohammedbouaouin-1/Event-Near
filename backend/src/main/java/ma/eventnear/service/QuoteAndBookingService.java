package ma.eventnear.service;

import lombok.RequiredArgsConstructor;
import ma.eventnear.domain.entity.*;
import ma.eventnear.domain.enums.*;
import ma.eventnear.dto.booking.BookingResponse;
import ma.eventnear.dto.quote.ProposalCreate;
import ma.eventnear.dto.quote.ProposalResponse;
import ma.eventnear.dto.quote.QuoteRequestCreate;
import ma.eventnear.dto.quote.QuoteRequestResponse;
import ma.eventnear.exception.ApiException;
import ma.eventnear.exception.ProposalExpiredException;
import ma.eventnear.repository.*;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.Instant;
import java.time.LocalDate;
import java.util.List;

import static ma.eventnear.service.ServiceSupport.trimOrNull;

@Service
@RequiredArgsConstructor
public class QuoteAndBookingService {

    private static final List<BookingStatus> CONFIRMED_STATUSES = List.of(BookingStatus.CONFIRMED, BookingStatus.COMPLETED);

    private final ServiceSupport serviceSupport;
    private final EventRepository eventRepository;
    private final EventServiceRepository eventServiceRepository;
    private final ProfessionalProfileRepository profileRepository;
    private final ServiceOfferingRepository serviceOfferingRepository;
    private final QuoteRequestRepository quoteRequestRepository;
    private final ProposalRepository proposalRepository;
    private final BookingRepository bookingRepository;
    private final BookingStatusHistoryRepository historyRepository;
    private final AvailabilityRepository availabilityRepository;
    private final ReviewRepository reviewRepository;
    private final NotificationService notificationService;

    @Transactional
    public QuoteRequestResponse createQuoteRequest(String organizerEmail, Long eventId, QuoteRequestCreate request) {
        User organizer = serviceSupport.requireUser(organizerEmail);
        Event event = eventRepository.findByIdAndOrganizerId(eventId, organizer.getId())
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "Événement introuvable"));

        EventService eventService = eventServiceRepository.findByIdAndEventId(request.eventServiceId(), event.getId())
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "Besoin de service introuvable pour cet événement"));

        if (bookingRepository.existsByEventServiceIdAndStatusIn(
                eventService.getId(), CONFIRMED_STATUSES)) {
            throw new ApiException(HttpStatus.CONFLICT, "Un prestataire est déjà confirmé pour ce besoin");
        }

        ProfessionalProfile pro = profileRepository.findById(request.professionalId())
                .filter(p -> Boolean.TRUE.equals(p.getUser().getActive())
                        && p.getVerificationStatus() != VerificationStatus.REJECTED)
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "Prestataire introuvable"));

        boolean hasActiveQuoteRequest = quoteRequestRepository.existsByEventServiceIdAndProfessionalIdAndStatusIn(
                eventService.getId(), pro.getId(), List.of(QuoteRequestStatus.SENT));
        boolean hasPendingProposal = proposalRepository.findByQuoteRequestEventServiceIdAndStatus(
                eventService.getId(), ProposalStatus.PENDING).stream()
                .anyMatch(p -> p.getProfessional().getId().equals(pro.getId()));
        boolean hasActiveBooking = bookingRepository.findByEventServiceId(eventService.getId()).stream()
                .anyMatch(b -> b.getProfessional().getId().equals(pro.getId())
                        && b.getStatus() != BookingStatus.CANCELLED);
        if (hasActiveQuoteRequest || hasPendingProposal || hasActiveBooking) {
            throw new ApiException(HttpStatus.CONFLICT, "Une demande ou proposition est déjà en cours auprès de ce prestataire pour ce besoin");
        }

        ServiceOffering serviceOffering = null;
        if (request.serviceId() != null) {
            serviceOffering = serviceOfferingRepository.findByIdAndProfessionalId(request.serviceId(), pro.getId())
                    .filter(s -> Boolean.TRUE.equals(s.getActive()))
                    .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "Prestation introuvable chez ce prestataire"));
            if (!serviceOffering.getCategory().getId().equals(eventService.getCategory().getId())) {
                throw new ApiException(HttpStatus.BAD_REQUEST, "La prestation choisie ne correspond pas à la catégorie du besoin sélectionné");
            }
        }

        QuoteRequest qr = quoteRequestRepository.save(QuoteRequest.builder()
                .event(event)
                .eventService(eventService)
                .organizer(organizer)
                .professional(pro)
                .service(serviceOffering)
                .requestedDate(event.getEventDate())
                .guestCount(event.getGuestCount())
                .budgetHint(request.budgetHint() != null ? request.budgetHint() : eventService.getAllocatedBudget())
                .message(trimOrNull(request.message()))
                .status(QuoteRequestStatus.SENT)
                .build());

        refreshEventServiceStatus(eventService);

        notificationService.notify(
                pro.getUser(),
                "QUOTE_REQUEST_RECEIVED",
                "Nouvelle demande de devis",
                organizer.getFirstName() + " demande un devis pour « " + event.getTitle() + " » (" + eventService.getCategory().getName() + ").",
                "QUOTE_REQUEST",
                qr.getId()
        );

        return QuoteRequestResponse.from(qr);
    }

    @Transactional(readOnly = true)
    public List<QuoteRequestResponse> listProQuoteRequests(String proEmail) {
        ProfessionalProfile pro = requireProProfile(proEmail);
        return quoteRequestRepository.findByProfessionalIdOrderByCreatedAtDesc(pro.getId()).stream()
                .map(QuoteRequestResponse::from)
                .toList();
    }

    @Transactional
    public QuoteRequestResponse declineQuoteRequest(String proEmail, Long quoteRequestId) {
        ProfessionalProfile pro = requireProProfile(proEmail);
        QuoteRequest qr = requireProQuoteRequest(quoteRequestId, pro.getId());

        if (qr.getStatus() != QuoteRequestStatus.SENT) {
            throw new ApiException(HttpStatus.CONFLICT, "Seule une demande en attente peut être refusée");
        }

        qr.setStatus(QuoteRequestStatus.DECLINED);
        quoteRequestRepository.save(qr);
        refreshEventServiceStatus(qr.getEventService());

        notificationService.notify(
                qr.getOrganizer(),
                "QUOTE_REQUEST_DECLINED",
                "Demande de devis refusée",
                pro.getBusinessName() + " a décliné votre demande pour « " + qr.getEvent().getTitle() + " ».",
                "EVENT",
                qr.getEvent().getId()
        );

        return QuoteRequestResponse.from(qr);
    }

    @Transactional
    public ProposalResponse submitProposal(String proEmail, Long quoteRequestId, ProposalCreate request) {
        ProfessionalProfile pro = requireProProfile(proEmail);
        QuoteRequest qr = requireProQuoteRequest(quoteRequestId, pro.getId());

        if (qr.getStatus() != QuoteRequestStatus.SENT) {
            throw new ApiException(HttpStatus.CONFLICT, "Cette demande ne peut plus recevoir de proposition");
        }
        if (proposalRepository.findByQuoteRequestId(qr.getId()).isPresent()) {
            throw new ApiException(HttpStatus.CONFLICT, "Une proposition existe déjà pour cette demande");
        }

        Proposal proposal = proposalRepository.save(Proposal.builder()
                .quoteRequest(qr)
                .professional(pro)
                .proposedPrice(request.proposedPrice())
                .includedServices(request.includedServices().trim())
                .conditions(trimOrNull(request.conditions()))
                .message(trimOrNull(request.message()))
                .validUntil(request.validUntil())
                .status(ProposalStatus.PENDING)
                .build());

        qr.setStatus(QuoteRequestStatus.QUOTED);
        quoteRequestRepository.save(qr);
        refreshEventServiceStatus(qr.getEventService());

        notificationService.notify(
                qr.getOrganizer(),
                "PROPOSAL_RECEIVED",
                "Nouvelle proposition reçue",
                pro.getBusinessName() + " vous a envoyé un devis de " + request.proposedPrice() + " DH pour « " + qr.getEvent().getTitle() + " ».",
                "EVENT",
                qr.getEvent().getId()
        );

        return ProposalResponse.from(proposal);
    }

    @Transactional(readOnly = true)
    public List<ProposalResponse> listProProposals(String proEmail) {
        ProfessionalProfile pro = requireProProfile(proEmail);
        return proposalRepository.findByProfessionalIdOrderByCreatedAtDesc(pro.getId()).stream()
                .map(ProposalResponse::from)
                .toList();
    }

    @Transactional
    public ProposalResponse withdrawProposal(String proEmail, Long proposalId) {
        ProfessionalProfile pro = requireProProfile(proEmail);
        Proposal proposal = proposalRepository.findByIdAndProfessionalId(proposalId, pro.getId())
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "Proposition introuvable"));

        if (proposal.getStatus() != ProposalStatus.PENDING) {
            throw new ApiException(HttpStatus.CONFLICT, "Impossible de retirer une proposition déjà traitée");
        }

        proposal.setStatus(ProposalStatus.WITHDRAWN);
        proposalRepository.save(proposal);
        refreshEventServiceStatus(proposal.getQuoteRequest().getEventService());
        return ProposalResponse.from(proposal);
    }

    @Transactional(noRollbackFor = ProposalExpiredException.class)
    public BookingResponse acceptProposal(String organizerEmail, Long proposalId) {
        User organizer = serviceSupport.requireUser(organizerEmail);
        Proposal proposal = requireOrganizerProposal(proposalId, organizer.getId());

        if (proposal.getStatus() != ProposalStatus.PENDING) {
            throw new ApiException(HttpStatus.CONFLICT, "Cette proposition n'est plus en attente");
        }

        if (proposal.getValidUntil().isBefore(LocalDate.now())) {
            proposal.setStatus(ProposalStatus.EXPIRED);
            proposalRepository.save(proposal);
            refreshEventServiceStatus(proposal.getQuoteRequest().getEventService());
            throw new ProposalExpiredException("Cette proposition a expiré");
        }

        EventService eventService = proposal.getQuoteRequest().getEventService();
        if (bookingRepository.existsByEventServiceIdAndStatusIn(
                eventService.getId(), CONFIRMED_STATUSES)) {
            throw new ApiException(HttpStatus.CONFLICT, "Une réservation est déjà confirmée pour ce besoin");
        }

        proposal.setStatus(ProposalStatus.ACCEPTED);
        proposalRepository.save(proposal);

        QuoteRequest qr = proposal.getQuoteRequest();
        Booking booking = bookingRepository.save(Booking.builder()
                .proposal(proposal)
                .event(qr.getEvent())
                .eventService(eventService)
                .organizer(organizer)
                .professional(proposal.getProfessional())
                .service(qr.getService())
                .agreedPrice(proposal.getProposedPrice())
                .eventDate(qr.getEvent().getEventDate())
                .status(BookingStatus.PENDING_CONFIRMATION)
                .build());

        recordHistory(booking, null, BookingStatus.PENDING_CONFIRMATION, organizer, "Proposition acceptée par l'organisateur");
        refreshEventServiceStatus(eventService);

        notificationService.notify(
                proposal.getProfessional().getUser(),
                "PROPOSAL_ACCEPTED",
                "Devis accepté - confirmation requise",
                organizer.getFirstName() + " a accepté votre proposition de " + proposal.getProposedPrice() + " DH. Veuillez confirmer votre disponibilité.",
                "BOOKING",
                booking.getId()
        );

        return toBookingResponse(booking);
    }

    @Transactional
    public ProposalResponse rejectProposal(String organizerEmail, Long proposalId) {
        User organizer = serviceSupport.requireUser(organizerEmail);
        Proposal proposal = requireOrganizerProposal(proposalId, organizer.getId());

        if (proposal.getStatus() != ProposalStatus.PENDING) {
            throw new ApiException(HttpStatus.CONFLICT, "Cette proposition ne peut plus être refusée");
        }

        proposal.setStatus(ProposalStatus.REJECTED);
        proposalRepository.save(proposal);
        refreshEventServiceStatus(proposal.getQuoteRequest().getEventService());

        notificationService.notify(
                proposal.getProfessional().getUser(),
                "PROPOSAL_REJECTED",
                "Proposition non retenue",
                "Votre proposition pour « " + proposal.getQuoteRequest().getEvent().getTitle() + " » n'a pas été retenue.",
                "PROPOSAL",
                proposal.getId()
        );

        return ProposalResponse.from(proposal);
    }

    @Transactional(readOnly = true)
    public List<BookingResponse> listProBookings(String proEmail) {
        ProfessionalProfile pro = requireProProfile(proEmail);
        return bookingRepository.findByProfessionalIdOrderByEventDateAsc(pro.getId()).stream()
                .map(this::toBookingResponse)
                .toList();
    }

    @Transactional(readOnly = true)
    public List<BookingResponse> listOrganizerBookings(String organizerEmail) {
        User organizer = serviceSupport.requireUser(organizerEmail);
        return bookingRepository.findByOrganizerIdOrderByEventDateAsc(organizer.getId()).stream()
                .map(this::toBookingResponse)
                .toList();
    }

    @Transactional
    public BookingResponse confirmBooking(String proEmail, Long bookingId) {
        ProfessionalProfile pro = requireProProfile(proEmail);
        profileRepository.findByIdForUpdate(pro.getId())
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "Profil prestataire introuvable"));

        Booking booking = requireProBooking(bookingId, pro.getId());

        if (booking.getStatus() != BookingStatus.PENDING_CONFIRMATION) {
            throw new ApiException(HttpStatus.CONFLICT, "Seule une réservation en attente peut être confirmée");
        }

        if (bookingRepository.existsByEventServiceIdAndStatusIn(
                booking.getEventService().getId(), CONFIRMED_STATUSES)) {
            throw new ApiException(HttpStatus.CONFLICT, "Ce besoin dispose déjà d'une réservation confirmée");
        }

        if (bookingRepository.existsByProfessionalIdAndEventDateAndStatusIn(
                pro.getId(), booking.getEventDate(), CONFIRMED_STATUSES)
                || availabilityRepository.existsByProfessionalIdAndUnavailableDate(pro.getId(), booking.getEventDate())) {
            throw new ApiException(HttpStatus.CONFLICT, "Conflit de disponibilité : vous êtes déjà indisponible à cette date");
        }

        booking.setStatus(BookingStatus.CONFIRMED);
        booking.setConfirmedAt(Instant.now());
        bookingRepository.save(booking);

        availabilityRepository.save(Availability.builder()
                .professional(pro)
                .unavailableDate(booking.getEventDate())
                .status(AvailabilityStatus.BOOKED)
                .bookingId(booking.getId())
                .note("Réservation confirmée - " + booking.getEvent().getTitle())
                .build());

        closeCompetingOffers(booking, pro.getUser());

        recordHistory(booking, BookingStatus.PENDING_CONFIRMATION, BookingStatus.CONFIRMED, pro.getUser(), "Disponibilité confirmée par le prestataire");
        refreshEventServiceStatus(booking.getEventService());

        notificationService.notify(
                booking.getOrganizer(),
                "BOOKING_CONFIRMED",
                "Réservation confirmée",
                pro.getBusinessName() + " a confirmé sa disponibilité pour le " + booking.getEventDate() + ".",
                "EVENT",
                booking.getEvent().getId()
        );

        return toBookingResponse(booking);
    }

    @Transactional
    public BookingResponse cancelBookingAsPro(String proEmail, Long bookingId, String reason) {
        ProfessionalProfile pro = requireProProfile(proEmail);
        Booking booking = requireProBooking(bookingId, pro.getId());
        return cancelBookingInternal(booking, pro.getUser(), booking.getOrganizer(), reason);
    }

    @Transactional
    public BookingResponse cancelBookingAsOrganizer(String organizerEmail, Long bookingId, String reason) {
        User organizer = serviceSupport.requireUser(organizerEmail);
        Booking booking = requireOrganizerBooking(bookingId, organizer.getId());
        return cancelBookingInternal(booking, organizer, booking.getProfessional().getUser(), reason);
    }

    @Transactional
    public BookingResponse completeBookingAsPro(String proEmail, Long bookingId) {
        ProfessionalProfile pro = requireProProfile(proEmail);
        Booking booking = requireProBooking(bookingId, pro.getId());
        return completeBookingInternal(booking, pro.getUser(), booking.getOrganizer());
    }

    @Transactional
    public BookingResponse completeBookingAsOrganizer(String organizerEmail, Long bookingId) {
        User organizer = serviceSupport.requireUser(organizerEmail);
        Booking booking = requireOrganizerBooking(bookingId, organizer.getId());
        return completeBookingInternal(booking, organizer, booking.getProfessional().getUser());
    }

    public BookingResponse toBookingResponse(Booking booking) {
        List<BookingStatusHistory> history = historyRepository.findByBookingIdOrderByChangedAtDesc(booking.getId());
        boolean reviewed = reviewRepository.existsByBookingId(booking.getId());
        return BookingResponse.from(booking, history, reviewed);
    }

    private BookingResponse cancelBookingInternal(Booking booking, User actor, User notifyTarget, String reason) {
        if (booking.getStatus() != BookingStatus.PENDING_CONFIRMATION && booking.getStatus() != BookingStatus.CONFIRMED) {
            throw new ApiException(HttpStatus.CONFLICT, "Cette réservation ne peut plus être annulée");
        }

        String cancellationReason = trimOrNull(reason);
        if (cancellationReason == null) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "Le motif d'annulation est obligatoire");
        }

        BookingStatus previous = booking.getStatus();
        if (previous == BookingStatus.CONFIRMED) {
            availabilityRepository.findByBookingId(booking.getId())
                    .ifPresent(availabilityRepository::delete);
        }

        booking.setStatus(BookingStatus.CANCELLED);
        booking.setCancellationReason(cancellationReason);
        booking.setCancelledAt(Instant.now());
        bookingRepository.save(booking);

        recordHistory(booking, previous, BookingStatus.CANCELLED, actor, cancellationReason);
        refreshEventServiceStatus(booking.getEventService());

        notificationService.notify(
                notifyTarget,
                "BOOKING_CANCELLED",
                "Réservation annulée",
                "La réservation pour « " + booking.getEvent().getTitle() + " » a été annulée (" + cancellationReason + ").",
                "BOOKING",
                booking.getId()
        );

        return toBookingResponse(booking);
    }

    private BookingResponse completeBookingInternal(Booking booking, User actor, User notifyTarget) {
        if (booking.getStatus() != BookingStatus.CONFIRMED) {
            throw new ApiException(HttpStatus.CONFLICT, "Seule une réservation confirmée peut être clôturée");
        }
        if (booking.getEventDate().isAfter(LocalDate.now())) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "Une prestation ne peut être clôturée qu'à partir de la date de l'événement");
        }

        booking.setStatus(BookingStatus.COMPLETED);
        booking.setCompletedAt(Instant.now());
        bookingRepository.save(booking);

        recordHistory(booking, BookingStatus.CONFIRMED, BookingStatus.COMPLETED, actor, "Prestation terminée");

        notificationService.notify(
                notifyTarget,
                "BOOKING_COMPLETED",
                "Prestation terminée",
                "La réservation pour « " + booking.getEvent().getTitle() + " » est marquée comme terminée.",
                "BOOKING",
                booking.getId()
        );

        return toBookingResponse(booking);
    }

    private void recordHistory(Booking booking, BookingStatus prev, BookingStatus next, User actor, String reason) {
        historyRepository.save(BookingStatusHistory.builder()
                .booking(booking)
                .previousStatus(prev)
                .newStatus(next)
                .changedBy(actor)
                .reason(reason)
                .build());
    }

    private void closeCompetingOffers(Booking booking, User actor) {
        List<Proposal> competingProposals = proposalRepository.findByQuoteRequestEventServiceIdAndStatus(
                booking.getEventService().getId(), ProposalStatus.PENDING);
        for (Proposal competing : competingProposals) {
            competing.setStatus(ProposalStatus.REJECTED);
            proposalRepository.save(competing);
            notificationService.notify(
                    competing.getProfessional().getUser(),
                    "PROPOSAL_CLOSED",
                    "Besoin pourvu",
                    "L'organisateur a confirmé un autre prestataire pour « " + booking.getEvent().getTitle() + " ».",
                    "PROPOSAL",
                    competing.getId()
            );
        }

        List<Booking> competingBookings = bookingRepository.findByEventServiceId(booking.getEventService().getId());
        for (Booking other : competingBookings) {
            if (!other.getId().equals(booking.getId()) && other.getStatus() == BookingStatus.PENDING_CONFIRMATION) {
                other.setStatus(BookingStatus.CANCELLED);
                other.setCancellationReason("Un autre prestataire a été confirmé pour ce besoin");
                bookingRepository.save(other);
                recordHistory(
                        other,
                        BookingStatus.PENDING_CONFIRMATION,
                        BookingStatus.CANCELLED,
                        actor,
                        "Un autre prestataire a été confirmé pour ce besoin"
                );
                notificationService.notify(
                        other.getProfessional().getUser(),
                        "BOOKING_CLOSED",
                        "Besoin pourvu",
                        "L'organisateur a confirmé un autre prestataire pour « " + booking.getEvent().getTitle() + " ».",
                        "BOOKING",
                        other.getId()
                );
            }
        }
    }

    // L'état du besoin est déterminé par la réservation, puis le devis, puis la demande.
    void refreshEventServiceStatus(EventService service) {
        service.setStatus(resolveEventServiceStatus(service.getId()));
        eventServiceRepository.save(service);
    }

    private EventServiceStatus resolveEventServiceStatus(Long serviceId) {
        List<Booking> bookings = bookingRepository.findByEventServiceId(serviceId);
        if (bookings.stream().anyMatch(b -> CONFIRMED_STATUSES.contains(b.getStatus()))) {
            return EventServiceStatus.CONFIRMED;
        }
        if (bookings.stream().anyMatch(b -> b.getStatus() == BookingStatus.PENDING_CONFIRMATION)) {
            return EventServiceStatus.PENDING_CONFIRMATION;
        }
        if (!proposalRepository.findByQuoteRequestEventServiceIdAndStatus(serviceId, ProposalStatus.PENDING).isEmpty()) {
            return EventServiceStatus.PROPOSAL_RECEIVED;
        }
        boolean hasOpenRequest = quoteRequestRepository.findByEventServiceId(serviceId).stream()
                .anyMatch(request -> request.getStatus() == QuoteRequestStatus.SENT);
        return hasOpenRequest ? EventServiceStatus.QUOTE_REQUESTED : EventServiceStatus.TO_SEARCH;
    }

    private QuoteRequest requireProQuoteRequest(Long requestId, Long professionalId) {
        return quoteRequestRepository.findByIdAndProfessionalId(requestId, professionalId)
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "Demande de devis introuvable"));
    }

    private Proposal requireOrganizerProposal(Long proposalId, Long organizerId) {
        return proposalRepository.findByIdAndQuoteRequestOrganizerId(proposalId, organizerId)
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "Proposition introuvable"));
    }

    private Booking requireProBooking(Long bookingId, Long professionalId) {
        return bookingRepository.findByIdAndProfessionalId(bookingId, professionalId)
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "Réservation introuvable"));
    }

    private Booking requireOrganizerBooking(Long bookingId, Long organizerId) {
        return bookingRepository.findByIdAndOrganizerId(bookingId, organizerId)
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "Réservation introuvable"));
    }

    private ProfessionalProfile requireProProfile(String email) {
        return profileRepository.findByUserEmailIgnoreCase(email)
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "Profil professionnel introuvable"));
    }
}
