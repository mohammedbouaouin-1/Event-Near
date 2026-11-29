package ma.eventnear.dto.quote;

import ma.eventnear.domain.entity.QuoteRequest;
import ma.eventnear.domain.enums.QuoteRequestStatus;

import java.math.BigDecimal;
import java.time.Instant;
import java.time.LocalDate;

public record QuoteRequestResponse(
        Long id,
        Long eventId,
        String eventTitle,
        Long eventServiceId,
        String categoryName,
        Long professionalId,
        String professionalName,
        Long serviceId,
        String serviceTitle,
        String organizerName,
        LocalDate requestedDate,
        Integer guestCount,
        BigDecimal budgetHint,
        String message,
        QuoteRequestStatus status,
        Instant createdAt
) {
    public static QuoteRequestResponse from(QuoteRequest qr) {
        return new QuoteRequestResponse(
                qr.getId(),
                qr.getEvent().getId(),
                qr.getEvent().getTitle(),
                qr.getEventService().getId(),
                qr.getEventService().getCategory().getName(),
                qr.getProfessional().getId(),
                qr.getProfessional().getBusinessName(),
                qr.getService() != null ? qr.getService().getId() : null,
                qr.getService() != null ? qr.getService().getTitle() : null,
                qr.getOrganizer().getFirstName() + " " + qr.getOrganizer().getLastName(),
                qr.getRequestedDate(),
                qr.getGuestCount(),
                qr.getBudgetHint(),
                qr.getMessage(),
                qr.getStatus(),
                qr.getCreatedAt()
        );
    }
}
