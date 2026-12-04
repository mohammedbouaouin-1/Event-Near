package ma.eventnear;

import com.fasterxml.jackson.databind.ObjectMapper;
import ma.eventnear.domain.entity.Category;
import ma.eventnear.domain.entity.City;
import ma.eventnear.domain.entity.EventType;
import ma.eventnear.domain.enums.PriceType;
import ma.eventnear.domain.enums.UserRole;
import ma.eventnear.dto.auth.RegisterRequest;
import ma.eventnear.dto.event.EventRequest;
import ma.eventnear.dto.professional.AvailabilityRequest;
import ma.eventnear.dto.professional.ProfessionalProfileRequest;
import ma.eventnear.dto.professional.ServiceOfferingRequest;
import ma.eventnear.repository.CategoryRepository;
import ma.eventnear.repository.CityRepository;
import ma.eventnear.repository.EventTypeRepository;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.http.MediaType;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.MvcResult;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.List;

import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@SpringBootTest
@AutoConfigureMockMvc
@ActiveProfiles("test")
class CatalogAndEventIntegrationTest {

    @Autowired
    private MockMvc mockMvc;

    @Autowired
    private ObjectMapper objectMapper;

    @Autowired
    private CityRepository cityRepository;

    @Autowired
    private CategoryRepository categoryRepository;

    @Autowired
    private EventTypeRepository eventTypeRepository;

    private City fes;
    private City meknes;
    private Category djCategory;
    private EventType mariage;

    @BeforeEach
    void setUpReferentials() {
        fes = cityRepository.findAll().stream()
                .filter(c -> "Fès".equals(c.getName()))
                .findFirst()
                .orElseGet(() -> cityRepository.save(City.builder().name("Fès").region("Fès-Meknès").active(true).build()));

        meknes = cityRepository.findAll().stream()
                .filter(c -> "Meknès".equals(c.getName()))
                .findFirst()
                .orElseGet(() -> cityRepository.save(City.builder().name("Meknès").region("Fès-Meknès").active(true).build()));

        djCategory = categoryRepository.findAll().stream()
                .filter(c -> "dj-animation".equals(c.getSlug()))
                .findFirst()
                .orElseGet(() -> categoryRepository.save(Category.builder()
                        .name("DJ & Animation")
                        .slug("dj-animation")
                        .active(true)
                        .build()));

        mariage = eventTypeRepository.findAll().stream()
                .filter(t -> "mariage".equals(t.getSlug()))
                .findFirst()
                .orElseGet(() -> eventTypeRepository.save(EventType.builder()
                        .name("Mariage")
                        .slug("mariage")
                        .active(true)
                        .build()));
    }

    @Test
    void fullCatalogSearchEventAndFavoritesFlowShouldWork() throws Exception {
        String proToken = registerAndGetToken("dj.atlas@eventnear.ma", UserRole.PROFESSIONAL);
        String orgToken = registerAndGetToken("youssef.org@eventnear.ma", UserRole.ORGANIZER);

        ProfessionalProfileRequest profileRequest = new ProfessionalProfileRequest(
                "DJ Atlas Fès",
                "Animation musicale professionnelle pour mariages et soirées",
                fes.getId(),
                "Ville Nouvelle, Fès",
                null,
                "@djatlasfes",
                List.of(new ProfessionalProfileRequest.AreaRequest(meknes.getId(), new BigDecimal("500"), "Déplacement inclus"))
        );

        MvcResult profileRes = mockMvc.perform(put("/api/v1/pro/profile")
                        .header("Authorization", "Bearer " + proToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(profileRequest)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.businessName").value("DJ Atlas Fès"))
                .andExpect(jsonPath("$.areas.length()").value(1))
                .andReturn();

        Long proId = objectMapper.readTree(profileRes.getResponse().getContentAsString()).get("id").asLong();

        ServiceOfferingRequest serviceRequest = new ServiceOfferingRequest(
                djCategory.getId(),
                "Pack Soirée Mariage",
                "Sonorisation complète + DJ jusqu'à 4h",
                PriceType.FIXED,
                new BigDecimal("3000"),
                null,
                true
        );

        mockMvc.perform(post("/api/v1/pro/services")
                        .header("Authorization", "Bearer " + proToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(serviceRequest)))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.title").value("Pack Soirée Mariage"));

        LocalDate blockedDate = LocalDate.now().plusDays(30);
        LocalDate freeDate = LocalDate.now().plusDays(31);

        mockMvc.perform(post("/api/v1/pro/availabilities")
                        .header("Authorization", "Bearer " + proToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(new AvailabilityRequest(blockedDate, "Réservé hors ligne"))))
                .andExpect(status().isCreated());

        mockMvc.perform(get("/api/v1/professionals/search")
                        .param("cityId", meknes.getId().toString())
                        .param("categoryId", djCategory.getId().toString())
                        .param("maxBudget", "3500")
                        .param("eventDate", freeDate.toString()))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$[0].id").value(proId))
                .andExpect(jsonPath("$[0].startingPrice").value(3000));

        mockMvc.perform(get("/api/v1/professionals/search")
                        .param("cityId", fes.getId().toString())
                        .param("eventDate", blockedDate.toString()))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.length()").value(0));

        mockMvc.perform(get("/api/v1/professionals/" + proId))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.services.length()").value(1));

        EventRequest eventRequest = new EventRequest(
                "Mariage Youssef & Salma",
                mariage.getId(),
                fes.getId(),
                freeDate,
                180,
                new BigDecimal("35000"),
                "Cérémonie familiale à Fès",
                List.of(new EventRequest.EventServiceInput(djCategory.getId(), new BigDecimal("3500"), "Ambiance marocaine"))
        );

        mockMvc.perform(post("/api/v1/events")
                        .header("Authorization", "Bearer " + orgToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(eventRequest)))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.title").value("Mariage Youssef & Salma"))
                .andExpect(jsonPath("$.services.length()").value(1));

        mockMvc.perform(post("/api/v1/favorites/" + proId)
                        .header("Authorization", "Bearer " + orgToken))
                .andExpect(status().isNoContent());

        mockMvc.perform(get("/api/v1/favorites")
                        .header("Authorization", "Bearer " + orgToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$[0].id").value(proId));

        // Ajouter deux fois un favori ne doit pas créer de doublon.
        mockMvc.perform(post("/api/v1/favorites/" + proId)
                        .header("Authorization", "Bearer " + orgToken))
                .andExpect(status().isNoContent());
        mockMvc.perform(get("/api/v1/favorites")
                        .header("Authorization", "Bearer " + orgToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.length()").value(1));
        mockMvc.perform(delete("/api/v1/favorites/" + proId)
                        .header("Authorization", "Bearer " + orgToken))
                .andExpect(status().isNoContent());
        mockMvc.perform(get("/api/v1/favorites")
                        .header("Authorization", "Bearer " + orgToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.length()").value(0));

        mockMvc.perform(get("/api/v1/admin/stats")
                        .header("Authorization", "Bearer " + orgToken))
                .andExpect(status().isForbidden());
        mockMvc.perform(get("/api/v1/admin/stats")
                        .header("Authorization", "Bearer " + proToken))
                .andExpect(status().isForbidden());

        mockMvc.perform(get("/api/v1/pro/profile")
                        .header("Authorization", "Bearer " + orgToken))
                .andExpect(status().isForbidden());

        mockMvc.perform(get("/api/v1/events")
                        .header("Authorization", "Bearer " + proToken))
                .andExpect(status().isForbidden());
    }

    private String registerAndGetToken(String email, UserRole role) throws Exception {
        RegisterRequest req = new RegisterRequest(email, "Password123!", "Test", "User", "0600000000", role);
        MvcResult res = mockMvc.perform(post("/api/v1/auth/register")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(req)))
                .andExpect(status().isCreated())
                .andReturn();
        return objectMapper.readTree(res.getResponse().getContentAsString()).get("accessToken").asText();
    }
}
