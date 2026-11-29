package ma.eventnear.service;

import lombok.RequiredArgsConstructor;
import ma.eventnear.domain.entity.*;
import ma.eventnear.domain.enums.EventServiceStatus;
import ma.eventnear.dto.event.EventRequest;
import ma.eventnear.dto.event.EventResponse;
import ma.eventnear.exception.ApiException;
import ma.eventnear.repository.*;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.HashSet;
import java.util.List;
import java.util.Set;

@Service
@RequiredArgsConstructor
public class EventManagementService {

    private final EventRepository eventRepository;
    private final UserRepository userRepository;
    private final CityRepository cityRepository;
    private final EventTypeRepository eventTypeRepository;
    private final CategoryRepository categoryRepository;

    @Transactional(readOnly = true)
    public List<EventResponse> listMyEvents(String email) {
        User organizer = requireUser(email);
        return eventRepository.findByOrganizerIdOrderByEventDateAsc(organizer.getId()).stream()
                .map(EventResponse::from)
                .toList();
    }

    @Transactional(readOnly = true)
    public EventResponse getMyEvent(String email, Long eventId) {
        User organizer = requireUser(email);
        Event event = eventRepository.findByIdAndOrganizerId(eventId, organizer.getId())
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "Événement introuvable"));
        return EventResponse.from(event);
    }

    @Transactional
    public EventResponse createEvent(String email, EventRequest request) {
        User organizer = requireUser(email);
        EventType eventType = eventTypeRepository.findById(request.eventTypeId())
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "Type d'événement introuvable"));
        City city = cityRepository.findById(request.cityId())
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "Ville introuvable"));

        Event event = Event.builder()
                .organizer(organizer)
                .eventType(eventType)
                .city(city)
                .title(request.title().trim())
                .eventDate(request.eventDate())
                .guestCount(request.guestCount())
                .totalBudget(request.totalBudget())
                .description(trimOrNull(request.description()))
                .build();

        addServices(event, request.services());
        return EventResponse.from(eventRepository.save(event));
    }

    @Transactional
    public EventResponse updateEvent(String email, Long eventId, EventRequest request) {
        User organizer = requireUser(email);
        Event event = eventRepository.findByIdAndOrganizerId(eventId, organizer.getId())
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "Événement introuvable"));

        EventType eventType = eventTypeRepository.findById(request.eventTypeId())
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "Type d'événement introuvable"));
        City city = cityRepository.findById(request.cityId())
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "Ville introuvable"));

        event.setEventType(eventType);
        event.setCity(city);
        event.setTitle(request.title().trim());
        event.setEventDate(request.eventDate());
        event.setGuestCount(request.guestCount());
        event.setTotalBudget(request.totalBudget());
        event.setDescription(trimOrNull(request.description()));

        event.getServices().clear();
        eventRepository.flush();
        addServices(event, request.services());

        return EventResponse.from(eventRepository.save(event));
    }

    @Transactional
    public void deleteEvent(String email, Long eventId) {
        User organizer = requireUser(email);
        Event event = eventRepository.findByIdAndOrganizerId(eventId, organizer.getId())
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "Événement introuvable"));
        eventRepository.delete(event);
    }

    private void addServices(Event event, List<EventRequest.EventServiceInput> inputs) {
        Set<Long> seenCategories = new HashSet<>();
        for (EventRequest.EventServiceInput input : inputs) {
            if (!seenCategories.add(input.categoryId())) {
                continue;
            }
            Category category = categoryRepository.findById(input.categoryId())
                    .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "Catégorie introuvable"));

            event.getServices().add(EventService.builder()
                    .event(event)
                    .category(category)
                    .allocatedBudget(input.allocatedBudget())
                    .notes(trimOrNull(input.notes()))
                    .status(EventServiceStatus.TO_SEARCH)
                    .build());
        }
    }

    private User requireUser(String email) {
        return userRepository.findByEmailIgnoreCase(email)
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "Utilisateur introuvable"));
    }

    private String trimOrNull(String value) {
        if (value == null) return null;
        String trimmed = value.trim();
        return trimmed.isEmpty() ? null : trimmed;
    }
}
