package ma.eventnear.dto.professional;

import jakarta.validation.constraints.FutureOrPresent;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;

import java.time.LocalDate;

public record AvailabilityRequest(
        @NotNull(message = "La date est obligatoire")
        @FutureOrPresent(message = "La date ne peut pas être dans le passé")
        LocalDate unavailableDate,

        @Size(max = 255)
        String note
) {}
