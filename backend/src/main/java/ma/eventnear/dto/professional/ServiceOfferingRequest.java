package ma.eventnear.dto.professional;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.PositiveOrZero;
import jakarta.validation.constraints.Size;
import ma.eventnear.domain.enums.PriceType;

import java.math.BigDecimal;

public record ServiceOfferingRequest(
        @NotNull(message = "La catégorie est obligatoire")
        Long categoryId,

        @NotBlank(message = "Le titre de la prestation est obligatoire")
        @Size(max = 160)
        String title,

        String description,

        @NotNull(message = "Le type de tarif est obligatoire")
        PriceType priceType,

        @PositiveOrZero(message = "Le tarif minimum doit être positif")
        BigDecimal minPrice,

        @PositiveOrZero(message = "Le tarif maximum doit être positif")
        BigDecimal maxPrice,

        Boolean active
) {}
