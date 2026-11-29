package ma.eventnear.dto.admin;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import ma.eventnear.domain.enums.ModerationStatus;
import ma.eventnear.domain.enums.VerificationStatus;

import java.math.BigDecimal;

public final class AdminDtos {

    private AdminDtos() {}

    public record GlobalStatsResponse(
            long totalUsers,
            long totalOrganizers,
            long totalProfessionals,
            long pendingProfessionals,
            long verifiedProfessionals,
            long totalEvents,
            long totalBookings,
            long confirmedBookings,
            long totalReviews
    ) {}

    public record ProStatsResponse(
            long totalServices,
            long receivedQuoteRequests,
            long sentProposals,
            long confirmedBookings,
            long completedBookings,
            BigDecimal averageRating,
            Integer reviewCount
    ) {}

    public record AdminProfessionalItem(
            Long id,
            String businessName,
            String ownerName,
            String ownerEmail,
            String primaryCityName,
            VerificationStatus verificationStatus,
            BigDecimal averageRating,
            Integer reviewCount
    ) {}

    public record VerifyProfessionalRequest(
            @NotNull(message = "Le statut de vérification est obligatoire")
            VerificationStatus status
    ) {}

    public record ModerateReviewRequest(
            @NotNull(message = "Le statut de modération est obligatoire")
            ModerationStatus status,
            String reason
    ) {}

    public record AdminCityItem(Long id, String name, String region, Boolean active) {}

    public record AdminCategoryItem(Long id, String name, String slug, String icon, String description, Boolean active) {}

    public record AdminEventTypeItem(Long id, String name, String slug, String description, Boolean active) {}

    public record CreateCityRequest(
            @NotBlank(message = "Le nom de la ville est obligatoire")
            String name,
            String region,
            Boolean active
    ) {}

    public record CreateCategoryRequest(
            @NotBlank(message = "Le nom de la catégorie est obligatoire")
            String name,
            String icon,
            String description
    ) {}

    public record CreateEventTypeRequest(
            @NotBlank(message = "Le nom du type d'événement est obligatoire")
            String name,
            String description
    ) {}
}
