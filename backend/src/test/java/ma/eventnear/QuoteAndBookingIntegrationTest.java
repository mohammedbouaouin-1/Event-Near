package ma.eventnear;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import ma.eventnear.domain.entity.Category;
import ma.eventnear.domain.entity.City;
import ma.eventnear.domain.entity.EventType;
import ma.eventnear.domain.enums.UserRole;
import ma.eventnear.dto.auth.RegisterRequest;
import ma.eventnear.dto.booking.CancelBookingRequest;
import ma.eventnear.dto.event.EventRequest;
import ma.eventnear.dto.professional.ProfessionalProfileRequest;
import ma.eventnear.dto.quote.ProposalCreate;
import ma.eventnear.dto.quote.QuoteRequestCreate;
import ma.eventnear.repository.AvailabilityRepository;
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

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@SpringBootTest
@AutoConfigureMockMvc
@ActiveProfiles("test")
class QuoteAndBookingIntegrationTest {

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

    @Autowired
    private AvailabilityRepository availabilityRepository;

    private City fes;
    private Category djCategory;
    private EventType mariage;

    @BeforeEach
    void setUp() {
        fes = cityRepository.findAll().stream()
                .filter(c -> "Fès".equals(c.getName()))
                .findFirst()
                .orElseGet(() -> cityRepository.save(City.builder().name("Fès").region("Fès-Meknès").active(true).build()));

        djCategory = categoryRepository.findAll().stream()
                .filter(c -> "dj-animation".equals(c.getSlug()))
                .findFirst()
                .orElseGet(() -> categoryRepository.save(Category.builder()
                        .name("DJ & Animation").slug("dj-animation").active(true).build()));

        mariage = eventTypeRepository.findAll().stream()
                .filter(t -> "mariage".equals(t.getSlug()))
                .findFirst()
                .orElseGet(() -> eventTypeRepository.save(EventType.builder()
                        .name("Mariage").slug("mariage").active(true).build()));
    }

    @Test
    void fullQuoteProposalBookingBudgetAndCancellationFlow() throws Exception {
        String orgToken = register("nadia.org@eventnear.ma", UserRole.ORGANIZER);
        String otherOrganizer = register("other.org@eventnear.ma", UserRole.ORGANIZER);
        String pro1Token = register("pro1.dj@eventnear.ma", UserRole.PROFESSIONAL);
        String pro2Token = register("pro2.dj@eventnear.ma", UserRole.PROFESSIONAL);

        Long pro1Id = createProProfile(pro1Token, "DJ Fès Royal");
        Long pro2Id = createProProfile(pro2Token, "DJ Médina Sound");

        LocalDate eventDate = LocalDate.now().plusDays(15);
        EventRequest eventReq = new EventRequest(
                "Mariage Nadia",
                mariage.getId(),
                fes.getId(),
                eventDate,
                150,
                new BigDecimal("30000"),
                null,
                List.of(new EventRequest.EventServiceInput(djCategory.getId(), new BigDecimal("4000"), null))
        );

        MvcResult evRes = mockMvc.perform(post("/api/v1/events")
                        .header("Authorization", "Bearer " + orgToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(eventReq)))
                .andExpect(status().isCreated())
                .andReturn();
        JsonNode evJson = objectMapper.readTree(evRes.getResponse().getContentAsString());
        Long eventId = evJson.get("id").asLong();
        Long eventServiceId = evJson.get("services").get(0).get("id").asLong();

        // Un autre organisateur ne peut pas consulter cet événement.
        mockMvc.perform(get("/api/v1/events/" + eventId + "/planner")
                        .header("Authorization", "Bearer " + otherOrganizer))
                .andExpect(status().isNotFound());

        Long qr1Id = sendQuoteRequest(orgToken, eventId, eventServiceId, pro1Id);
        QuoteRequestCreate duplicate = new QuoteRequestCreate(eventServiceId, pro1Id, null,
                new BigDecimal("3500"), "Demande en double");
        mockMvc.perform(post("/api/v1/events/" + eventId + "/quote-requests")
                        .header("Authorization", "Bearer " + orgToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(duplicate)))
                .andExpect(status().isConflict());

        mockMvc.perform(patch("/api/v1/pro/quote-requests/" + qr1Id + "/decline")
                        .header("Authorization", "Bearer " + pro2Token))
                .andExpect(status().isNotFound());
        Long qr2Id = sendQuoteRequest(orgToken, eventId, eventServiceId, pro2Id);

        Long prop1Id = submitProposal(pro1Token, qr1Id, new BigDecimal("3000"));
        submitProposal(pro2Token, qr2Id, new BigDecimal("3500"));

        mockMvc.perform(post("/api/v1/proposals/" + prop1Id + "/accept")
                        .header("Authorization", "Bearer " + otherOrganizer))
                .andExpect(status().isNotFound());

        MvcResult bookRes = mockMvc.perform(post("/api/v1/proposals/" + prop1Id + "/accept")
                        .header("Authorization", "Bearer " + orgToken))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.status").value("PENDING_CONFIRMATION"))
                .andExpect(jsonPath("$.history.length()").value(1))
                .andReturn();
        Long bookingId = objectMapper.readTree(bookRes.getResponse().getContentAsString()).get("id").asLong();

        mockMvc.perform(get("/api/v1/events/" + eventId + "/planner")
                        .header("Authorization", "Bearer " + orgToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.budget.confirmedAmount").value(0))
                .andExpect(jsonPath("$.budget.pendingAmount").value(3000));

        mockMvc.perform(patch("/api/v1/pro/bookings/" + bookingId + "/confirm")
                        .header("Authorization", "Bearer " + pro2Token))
                .andExpect(status().isNotFound());

        mockMvc.perform(patch("/api/v1/pro/bookings/" + bookingId + "/confirm")
                        .header("Authorization", "Bearer " + pro1Token))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.status").value("CONFIRMED"))
                .andExpect(jsonPath("$.history.length()").value(2));

        assertThat(availabilityRepository.existsByProfessionalIdAndUnavailableDate(pro1Id, eventDate)).isTrue();

        mockMvc.perform(patch("/api/v1/pro/bookings/" + bookingId + "/confirm")
                        .header("Authorization", "Bearer " + pro1Token))
                .andExpect(status().isConflict());

        mockMvc.perform(patch("/api/v1/bookings/" + bookingId + "/cancel")
                        .header("Authorization", "Bearer " + orgToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(new CancelBookingRequest(" "))))
                .andExpect(status().isBadRequest());

        mockMvc.perform(get("/api/v1/events/" + eventId + "/planner")
                        .header("Authorization", "Bearer " + orgToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.event.services[0].status").value("CONFIRMED"))
                .andExpect(jsonPath("$.budget.confirmedAmount").value(3000))
                .andExpect(jsonPath("$.budget.remainingBudget").value(27000))
                .andExpect(jsonPath("$.budget.usedPercentage").value(10.0));

        mockMvc.perform(patch("/api/v1/bookings/" + bookingId + "/complete")
                        .header("Authorization", "Bearer " + orgToken))
                .andExpect(status().isBadRequest());

        mockMvc.perform(patch("/api/v1/bookings/" + bookingId + "/cancel")
                        .header("Authorization", "Bearer " + orgToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(new CancelBookingRequest("Changement de date"))))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.status").value("CANCELLED"))
                .andExpect(jsonPath("$.history.length()").value(3));

        assertThat(availabilityRepository.existsByProfessionalIdAndUnavailableDate(pro1Id, eventDate)).isFalse();

        mockMvc.perform(get("/api/v1/notifications")
                        .header("Authorization", "Bearer " + orgToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.length()").isNotEmpty());

        mockMvc.perform(patch("/api/v1/notifications/read-all")
                        .header("Authorization", "Bearer " + orgToken))
                .andExpect(status().isOk());
        mockMvc.perform(get("/api/v1/notifications/unread-count")
                        .header("Authorization", "Bearer " + orgToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.unreadCount").value(0));
    }

    private String register(String email, UserRole role) throws Exception {
        RegisterRequest req = new RegisterRequest(email, "Password123!", "Test", "User", "0611111111", role);
        MvcResult res = mockMvc.perform(post("/api/v1/auth/register")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(req)))
                .andExpect(status().isCreated())
                .andReturn();
        return objectMapper.readTree(res.getResponse().getContentAsString()).get("accessToken").asText();
    }

    private Long createProProfile(String token, String businessName) throws Exception {
        ProfessionalProfileRequest req = new ProfessionalProfileRequest(
                businessName, "Animation", fes.getId(), null, null, null, List.of());
        MvcResult res = mockMvc.perform(put("/api/v1/pro/profile")
                        .header("Authorization", "Bearer " + token)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(req)))
                .andExpect(status().isOk())
                .andReturn();
        return objectMapper.readTree(res.getResponse().getContentAsString()).get("id").asLong();
    }

    private Long sendQuoteRequest(String orgToken, Long eventId, Long eventServiceId, Long proId) throws Exception {
        QuoteRequestCreate req = new QuoteRequestCreate(eventServiceId, proId, null, new BigDecimal("3500"), "Besoin d'un DJ");
        MvcResult res = mockMvc.perform(post("/api/v1/events/" + eventId + "/quote-requests")
                        .header("Authorization", "Bearer " + orgToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(req)))
                .andExpect(status().isCreated())
                .andReturn();
        return objectMapper.readTree(res.getResponse().getContentAsString()).get("id").asLong();
    }

    private Long submitProposal(String proToken, Long qrId, BigDecimal price) throws Exception {
        ProposalCreate req = new ProposalCreate(
                price, "Sonorisation + DJ 6h", "Acompte 30%", "Disponible avec plaisir", LocalDate.now().plusDays(7));
        MvcResult res = mockMvc.perform(post("/api/v1/pro/quote-requests/" + qrId + "/proposals")
                        .header("Authorization", "Bearer " + proToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(req)))
                .andExpect(status().isCreated())
                .andReturn();
        return objectMapper.readTree(res.getResponse().getContentAsString()).get("id").asLong();
    }
}
