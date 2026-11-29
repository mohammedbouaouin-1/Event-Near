package ma.eventnear.dto.quote;

import ma.eventnear.domain.entity.Proposal;
import ma.eventnear.domain.enums.ProposalStatus;

import java.math.BigDecimal;
import java.time.Instant;
import java.time.LocalDate;

public record ProposalResponse(
        Long id,
        Long quoteRequestId,
        Long eventId,
        String eventTitle,
        Long eventServiceId,
        String categoryName,
        Long professionalId,
        String professionalName,
        BigDecimal proposedPrice,
        String includedServices,
        String conditions,
        String message,
        LocalDate validUntil,
        ProposalStatus status,
        Instant createdAt
) {
    public static ProposalResponse from(Proposal p) {
        return new ProposalResponse(
                p.getId(),
                p.getQuoteRequest().getId(),
                p.getQuoteRequest().getEvent().getId(),
                p.getQuoteRequest().getEvent().getTitle(),
                p.getQuoteRequest().getEventService().getId(),
                p.getQuoteRequest().getEventService().getCategory().getName(),
                p.getProfessional().getId(),
                p.getProfessional().getBusinessName(),
                p.getProposedPrice(),
                p.getIncludedServices(),
                p.getConditions(),
                p.getMessage(),
                p.getValidUntil(),
                p.getStatus(),
                p.getCreatedAt()
        );
    }
}
