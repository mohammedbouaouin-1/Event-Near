package ma.eventnear.service;

import lombok.RequiredArgsConstructor;
import ma.eventnear.dto.referential.CategoryResponse;
import ma.eventnear.dto.referential.CityResponse;
import ma.eventnear.dto.referential.EventTypeResponse;
import ma.eventnear.repository.CategoryRepository;
import ma.eventnear.repository.CityRepository;
import ma.eventnear.repository.EventTypeRepository;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.List;

@Service
@RequiredArgsConstructor
@Transactional(readOnly = true)
public class ReferentialService {

    private final CityRepository cityRepository;
    private final CategoryRepository categoryRepository;
    private final EventTypeRepository eventTypeRepository;

    public List<CityResponse> getActiveCities() {
        return cityRepository.findByActiveTrueOrderByNameAsc().stream()
                .map(CityResponse::from)
                .toList();
    }

    public List<CategoryResponse> getActiveCategories() {
        return categoryRepository.findByActiveTrueOrderByNameAsc().stream()
                .map(CategoryResponse::from)
                .toList();
    }

    public List<EventTypeResponse> getActiveEventTypes() {
        return eventTypeRepository.findByActiveTrueOrderByNameAsc().stream()
                .map(EventTypeResponse::from)
                .toList();
    }
}
