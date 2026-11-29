package ma.eventnear.dto.quote;

import jakarta.validation.constraints.FutureOrPresent;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.PositiveOrZero;

import java.math.BigDecimal;
import java.time.LocalDate;

public record ProposalCreate(
        @NotNull(message = "Le prix proposé est obligatoire")
        @PositiveOrZero(message = "Le prix proposé doit être positif")
        BigDecimal proposedPrice,

        @NotBlank(message = "Décrivez les prestations incluses")
        String includedServices,

        String conditions,

        String message,

        @NotNull(message = "La date de validité est obligatoire")
        @FutureOrPresent(message = "La date de validité doit être aujourd'hui ou future")
        LocalDate validUntil
) {}
