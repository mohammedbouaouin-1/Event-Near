package ma.eventnear;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import ma.eventnear.domain.entity.Category;
import ma.eventnear.domain.entity.City;
import ma.eventnear.domain.entity.EventType;
import ma.eventnear.domain.enums.ModerationStatus;
import ma.eventnear.domain.enums.PriceType;
import ma.eventnear.domain.enums.UserRole;
import ma.eventnear.domain.enums.VerificationStatus;
import ma.eventnear.dto.admin.AdminDtos;
import ma.eventnear.dto.auth.LoginRequest;
import ma.eventnear.dto.auth.RegisterRequest;
import ma.eventnear.dto.event.EventRequest;
import ma.eventnear.dto.professional.ProfessionalProfileRequest;
import ma.eventnear.dto.professional.ServiceOfferingRequest;
import ma.eventnear.dto.quote.ProposalCreate;
import ma.eventnear.dto.quote.QuoteRequestCreate;
import ma.eventnear.dto.review.ReviewCreate;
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
class ReviewAdminAndScoringIntegrationTest {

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
    private Category photoCategory;
    private EventType graduation;

    @BeforeEach
    void setUp() {
        fes = cityRepository.findAll().stream()
                .filter(c -> "Fès".equals(c.getName()))
                .findFirst()
                .orElseGet(() -> cityRepository.save(City.builder().name("Fès").region("Fès-Meknès").active(true).build()));

        photoCategory = categoryRepository.findAll().stream()
                .filter(c -> "photo-video".equals(c.getSlug()))
                .findFirst()
                .orElseGet(() -> categoryRepository.save(Category.builder()
                        .name("Photographe").slug("photo-video").active(true).build()));

        graduation = eventTypeRepository.findAll().stream()
                .filter(t -> "graduation".equals(t.getSlug()))
                .findFirst()
                .orElseGet(() -> eventTypeRepository.save(EventType.builder()
                        .name("Graduation").slug("graduation").active(true).build()));
    }

    @Test
    void verifiedReviewAdminModerationAndSmartSearchScoringShouldWork() throws Exception {
        String adminToken = login("admin@eventnear.ma", "Admin1234!");
        String proToken = register("studio.lumiere@eventnear.ma", UserRole.PROFESSIONAL);
        String orgToken = register("karim.org@eventnear.ma", UserRole.ORGANIZER);

        MvcResult proRes = mockMvc.perform(put("/api/v1/pro/profile")
                        .header("Authorization", "Bearer " + proToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(new ProfessionalProfileRequest(
                                "Studio Lumière Fès", "Photographie événementielle", fes.getId(), null, null, null, List.of()))))
                .andExpect(status().isOk())
                .andReturn();
        Long proId = objectMapper.readTree(proRes.getResponse().getContentAsString()).get("id").asLong();

        mockMvc.perform(post("/api/v1/pro/services")
                        .header("Authorization", "Bearer " + proToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(new ServiceOfferingRequest(
                                photoCategory.getId(), "Reportage Photo", null, PriceType.FIXED, new BigDecimal("2500"), null, true))))
                .andExpect(status().isCreated());

        mockMvc.perform(patch("/api/v1/admin/professionals/" + proId + "/verify")
                        .header("Authorization", "Bearer " + adminToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(new AdminDtos.VerifyProfessionalRequest(VerificationStatus.VERIFIED))))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.verificationStatus").value("VERIFIED"));

        MvcResult evRes = mockMvc.perform(post("/api/v1/events")
                        .header("Authorization", "Bearer " + orgToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(new EventRequest(
                                "Remise diplômes ENSA", graduation.getId(), fes.getId(), LocalDate.now(),
                                80, new BigDecimal("10000"), null,
                                List.of(new EventRequest.EventServiceInput(photoCategory.getId(), new BigDecimal("3000"), null))))))
                .andExpect(status().isCreated())
                .andReturn();
        JsonNode evJson = objectMapper.readTree(evRes.getResponse().getContentAsString());
        Long eventId = evJson.get("id").asLong();
        Long eventServiceId = evJson.get("services").get(0).get("id").asLong();

        MvcResult qrRes = mockMvc.perform(post("/api/v1/events/" + eventId + "/quote-requests")
                        .header("Authorization", "Bearer " + orgToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(new QuoteRequestCreate(eventServiceId, proId, null, null, "Photo"))))
                .andExpect(status().isCreated())
                .andReturn();
        Long qrId = objectMapper.readTree(qrRes.getResponse().getContentAsString()).get("id").asLong();

        MvcResult propRes = mockMvc.perform(post("/api/v1/pro/quote-requests/" + qrId + "/proposals")
                        .header("Authorization", "Bearer " + proToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(new ProposalCreate(
                                new BigDecimal("2500"), "200 photos retouchées", null, null, LocalDate.now().plusDays(5)))))
                .andExpect(status().isCreated())
                .andReturn();
        Long propId = objectMapper.readTree(propRes.getResponse().getContentAsString()).get("id").asLong();

        MvcResult bookRes = mockMvc.perform(post("/api/v1/proposals/" + propId + "/accept")
                        .header("Authorization", "Bearer " + orgToken))
                .andExpect(status().isCreated())
                .andReturn();
        Long bookingId = objectMapper.readTree(bookRes.getResponse().getContentAsString()).get("id").asLong();

        mockMvc.perform(patch("/api/v1/pro/bookings/" + bookingId + "/confirm")
                        .header("Authorization", "Bearer " + proToken))
                .andExpect(status().isOk());

        mockMvc.perform(post("/api/v1/bookings/" + bookingId + "/reviews")
                        .header("Authorization", "Bearer " + orgToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(new ReviewCreate(5, "Top !"))))
                .andExpect(status().isBadRequest());

        mockMvc.perform(patch("/api/v1/bookings/" + bookingId + "/complete")
                        .header("Authorization", "Bearer " + orgToken))
                .andExpect(status().isOk());

        MvcResult revRes = mockMvc.perform(post("/api/v1/bookings/" + bookingId + "/reviews")
                        .header("Authorization", "Bearer " + orgToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(new ReviewCreate(5, "Excellent travail, très ponctuel"))))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.rating").value(5))
                .andReturn();
        Long reviewId = objectMapper.readTree(revRes.getResponse().getContentAsString()).get("id").asLong();

        mockMvc.perform(get("/api/v1/professionals/" + proId))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.averageRating").value(5.0))
                .andExpect(jsonPath("$.reviewCount").value(1))
                .andExpect(jsonPath("$.reviews.length()").value(1));

        mockMvc.perform(get("/api/v1/professionals/search")
                        .param("cityId", fes.getId().toString())
                        .param("categoryId", photoCategory.getId().toString())
                        .param("maxBudget", "3000")
                        .param("sortBy", "score"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$[0].id").value(proId))
                .andExpect(jsonPath("$[0].relevanceScore").isNumber());

        mockMvc.perform(patch("/api/v1/admin/reviews/" + reviewId + "/moderate")
                        .header("Authorization", "Bearer " + adminToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(new AdminDtos.ModerateReviewRequest(ModerationStatus.HIDDEN, "Test modération"))))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.moderationStatus").value("HIDDEN"));

        mockMvc.perform(get("/api/v1/professionals/" + proId))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.reviewCount").value(0));

        mockMvc.perform(get("/api/v1/admin/stats").header("Authorization", "Bearer " + adminToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.verifiedProfessionals").isNumber());

        mockMvc.perform(get("/api/v1/pro/stats").header("Authorization", "Bearer " + proToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.completedBookings").value(1));
    }

    private String login(String email, String password) throws Exception {
        MvcResult res = mockMvc.perform(post("/api/v1/auth/login")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(new LoginRequest(email, password))))
                .andExpect(status().isOk())
                .andReturn();
        return objectMapper.readTree(res.getResponse().getContentAsString()).get("accessToken").asText();
    }

    private String register(String email, UserRole role) throws Exception {
        RegisterRequest req = new RegisterRequest(email, "Password123!", "Test", "User", "0622222222", role);
        MvcResult res = mockMvc.perform(post("/api/v1/auth/register")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(req)))
                .andExpect(status().isCreated())
                .andReturn();
        return objectMapper.readTree(res.getResponse().getContentAsString()).get("accessToken").asText();
    }
}
