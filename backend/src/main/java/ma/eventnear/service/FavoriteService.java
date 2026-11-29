package ma.eventnear.service;

import lombok.RequiredArgsConstructor;
import ma.eventnear.domain.entity.Favorite;
import ma.eventnear.domain.entity.ProfessionalProfile;
import ma.eventnear.domain.entity.User;
import ma.eventnear.dto.professional.ProfessionalCardResponse;
import ma.eventnear.exception.ApiException;
import ma.eventnear.repository.FavoriteRepository;
import ma.eventnear.repository.ProfessionalProfileRepository;
import ma.eventnear.repository.UserRepository;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.List;

@Service
@RequiredArgsConstructor
public class FavoriteService {

    private final FavoriteRepository favoriteRepository;
    private final UserRepository userRepository;
    private final ProfessionalProfileRepository profileRepository;
    private final ProfessionalSearchService searchService;

    @Transactional(readOnly = true)
    public List<ProfessionalCardResponse> listFavorites(String email) {
        User organizer = requireUser(email);
        return favoriteRepository.findByOrganizerIdOrderByCreatedAtDesc(organizer.getId()).stream()
                .map(fav -> searchService.toCard(fav.getProfessional()))
                .toList();
    }

    @Transactional
    public void addFavorite(String email, Long professionalId) {
        User organizer = requireUser(email);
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
        User organizer = requireUser(email);
        favoriteRepository.findByOrganizerIdAndProfessionalId(organizer.getId(), professionalId)
                .ifPresent(favoriteRepository::delete);
    }

    private User requireUser(String email) {
        return userRepository.findByEmailIgnoreCase(email)
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "Utilisateur introuvable"));
    }
}
