package ma.eventnear.dto.event;

import jakarta.validation.Valid;
import jakarta.validation.constraints.*;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.List;

public record EventRequest(
        @NotBlank(message = "Le nom de l'événement est obligatoire")
        @Size(max = 160)
        String title,

        @NotNull(message = "Le type d'événement est obligatoire")
        Long eventTypeId,

        @NotNull(message = "La ville est obligatoire")
        Long cityId,

        @NotNull(message = "La date de l'événement est obligatoire")
        @FutureOrPresent(message = "La date de l'événement doit être future ou aujourd'hui")
        LocalDate eventDate,

        @NotNull(message = "Le nombre d'invités est obligatoire")
        @Min(value = 1, message = "Le nombre d'invités doit être au moins 1")
        Integer guestCount,

        @NotNull(message = "Le budget global est obligatoire")
        @PositiveOrZero(message = "Le budget doit être positif")
        BigDecimal totalBudget,

        String description,

        @NotEmpty(message = "Sélectionnez au moins un service recherché")
        @Valid
        List<EventServiceInput> services
) {
    public record EventServiceInput(
            @NotNull(message = "La catégorie est obligatoire")
            Long categoryId,

            @PositiveOrZero(message = "Le budget alloué doit être positif")
            BigDecimal allocatedBudget,

            String notes
    ) {}
}
