package ma.eventnear.controller;

import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import lombok.RequiredArgsConstructor;
import ma.eventnear.dto.professional.ProfessionalCardResponse;
import ma.eventnear.service.FavoriteService;
import org.springframework.http.HttpStatus;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.*;

import java.util.List;

@RestController
@RequestMapping("/api/v1/favorites")
@RequiredArgsConstructor
@Tag(name = "Favoris", description = "Gestion des prestataires favoris de l'organisateur")
public class FavoriteController {

    private final FavoriteService favoriteService;

    @GetMapping
    @Operation(summary = "Lister mes prestataires favoris")
    public List<ProfessionalCardResponse> listFavorites(Authentication auth) {
        return favoriteService.listFavorites(auth.getName());
    }

    @PostMapping("/{professionalId}")
    @Operation(summary = "Ajouter un prestataire aux favoris")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void addFavorite(Authentication auth, @PathVariable Long professionalId) {
        favoriteService.addFavorite(auth.getName(), professionalId);
    }

    @DeleteMapping("/{professionalId}")
    @Operation(summary = "Retirer un prestataire des favoris")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void removeFavorite(Authentication auth, @PathVariable Long professionalId) {
        favoriteService.removeFavorite(auth.getName(), professionalId);
    }
}
