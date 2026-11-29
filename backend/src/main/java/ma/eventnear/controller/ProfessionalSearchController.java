package ma.eventnear.controller;

import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import lombok.RequiredArgsConstructor;
import ma.eventnear.dto.professional.ProfessionalCardResponse;
import ma.eventnear.dto.professional.ProfessionalDetailResponse;
import ma.eventnear.service.ProfessionalSearchService;
import org.springframework.format.annotation.DateTimeFormat;
import org.springframework.web.bind.annotation.*;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.List;

@RestController
@RequestMapping("/api/v1/professionals")
@RequiredArgsConstructor
@Tag(name = "Recherche Prestataires", description = "Recherche multicritère et consultation des fiches publiques")
public class ProfessionalSearchController {

    private final ProfessionalSearchService searchService;

    @GetMapping("/search")
    @Operation(summary = "Rechercher et filtrer les prestataires")
    public List<ProfessionalCardResponse> search(
            @RequestParam(required = false) Long cityId,
            @RequestParam(required = false) Long categoryId,
            @RequestParam(required = false) BigDecimal maxBudget,
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate eventDate,
            @RequestParam(required = false) BigDecimal minRating,
            @RequestParam(required = false) String query,
            @RequestParam(required = false, defaultValue = "score") String sortBy
    ) {
        return searchService.search(cityId, categoryId, maxBudget, eventDate, minRating, query, sortBy);
    }

    @GetMapping("/{professionalId}")
    @Operation(summary = "Consulter la fiche détaillée d'un prestataire")
    public ProfessionalDetailResponse getDetail(@PathVariable Long professionalId) {
        return searchService.getPublicDetail(professionalId);
    }
}
