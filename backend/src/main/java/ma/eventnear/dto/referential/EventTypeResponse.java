package ma.eventnear.dto.referential;

import ma.eventnear.domain.entity.EventType;

public record EventTypeResponse(Long id, String name, String slug, String description) {
    public static EventTypeResponse from(EventType eventType) {
        return new EventTypeResponse(
                eventType.getId(),
                eventType.getName(),
                eventType.getSlug(),
                eventType.getDescription()
        );
    }
}
