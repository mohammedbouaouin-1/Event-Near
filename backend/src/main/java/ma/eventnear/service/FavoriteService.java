package ma.eventnear.service;

import lombok.RequiredArgsConstructor;
import ma.eventnear.domain.entity.Favorite;
import ma.eventnear.domain.entity.ProfessionalProfile;
import ma.eventnear.domain.entity.User;
import ma.eventnear.dto.professional.ProfessionalCardResponse;
import ma.eventnear.exception.ApiException;
import ma.eventnear.repository.FavoriteRepository;
import ma.eventnear.repository.ProfessionalProfileRepository;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.List;

@Service
@RequiredArgsConstructor
public class FavoriteService {

    private final FavoriteRepository favoriteRepository;
    private final ServiceSupport serviceSupport;
    private final ProfessionalProfileRepository profileRepository;
    private final ProfessionalSearchService searchService;

    @Transactional(readOnly = true)
    public List<ProfessionalCardResponse> listFavorites(String email) {
        User organizer = serviceSupport.requireUser(email);
        return favoriteRepository.findByOrganizerIdOrderByCreatedAtDesc(organizer.getId()).stream()
                .map(fav -> searchService.toCard(fav.getProfessional()))
                .toList();
    }

    @Transactional
    public void addFavorite(String email, Long professionalId) {
        User organizer = serviceSupport.requireUser(email);
        ProfessionalProfile profile = profileRepository.findById(professionalId)
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "Professionnel introuvable"));

        if (!favoriteRepository.existsByOrganizerIdAndProfessionalId(organizer.getId(), profile.getId())) {
            favoriteRepository.save(Favorite.builder()
                    .organizer(organizer)
                    .professional(profile)
                    .build());
        }
    }

    @Transactional
    public void removeFavorite(String email, Long professionalId) {
        User organizer = serviceSupport.requireUser(email);
        favoriteRepository.findByOrganizerIdAndProfessionalId(organizer.getId(), professionalId)
                .ifPresent(favoriteRepository::delete);
    }
}
