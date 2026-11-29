package ma.eventnear.dto.quote;

import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.PositiveOrZero;

import java.math.BigDecimal;

public record QuoteRequestCreate(
        @NotNull(message = "Le service recherché de l'événement est obligatoire")
        Long eventServiceId,

        @NotNull(message = "Le prestataire est obligatoire")
        Long professionalId,

        Long serviceId,

        @PositiveOrZero(message = "Le budget indicatif doit être positif")
        BigDecimal budgetHint,

        String message
) {}
