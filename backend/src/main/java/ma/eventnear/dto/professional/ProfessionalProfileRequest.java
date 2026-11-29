package ma.eventnear.dto.professional;

import jakarta.validation.Valid;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.PositiveOrZero;
import jakarta.validation.constraints.Size;

import java.math.BigDecimal;
import java.util.List;

public record ProfessionalProfileRequest(
        @NotBlank(message = "Le nom commercial est obligatoire")
        @Size(max = 160)
        String businessName,

        String description,

        @NotNull(message = "La ville principale est obligatoire")
        Long primaryCityId,

        @Size(max = 255)
        String address,

        @Size(max = 255)
        String websiteUrl,

        @Size(max = 100)
        String instagramHandle,

        @Valid
        List<AreaRequest> areas
) {
    public record AreaRequest(
            @NotNull(message = "La ville est obligatoire")
            Long cityId,

            @PositiveOrZero(message = "Les frais de déplacement doivent être positifs")
            BigDecimal travelFee,

            @Size(max = 255)
            String note
    ) {}
}
