package ma.eventnear.dto.referential;

import ma.eventnear.domain.entity.Category;

public record CategoryResponse(Long id, String name, String slug, String icon, String description) {
    public static CategoryResponse from(Category category) {
        return new CategoryResponse(
                category.getId(),
                category.getName(),
                category.getSlug(),
                category.getIcon(),
                category.getDescription()
        );
    }
}
