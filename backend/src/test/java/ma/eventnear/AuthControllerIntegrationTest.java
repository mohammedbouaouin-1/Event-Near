package ma.eventnear;

import com.fasterxml.jackson.databind.ObjectMapper;
import ma.eventnear.domain.enums.UserRole;
import ma.eventnear.dto.auth.LoginRequest;
import ma.eventnear.dto.auth.RegisterRequest;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.http.MediaType;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.MvcResult;

import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@SpringBootTest
@AutoConfigureMockMvc
@ActiveProfiles("test")
class AuthControllerIntegrationTest {

    @Autowired
    private MockMvc mockMvc;

    @Autowired
    private ObjectMapper objectMapper;

    @Test
    void registerLoginAndFetchMeShouldSucceed() throws Exception {
        RegisterRequest registerRequest = new RegisterRequest(
                "salma.bennani@eventnear.ma",
                "Secret123!",
                "Salma",
                "Bennani",
                "0612345678",
                UserRole.ORGANIZER
        );

        mockMvc.perform(post("/api/v1/auth/register")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(registerRequest)))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.accessToken").isNotEmpty())
                .andExpect(jsonPath("$.user.email").value("salma.bennani@eventnear.ma"))
                .andExpect(jsonPath("$.user.role").value("ORGANIZER"));

        LoginRequest loginRequest = new LoginRequest("salma.bennani@eventnear.ma", "Secret123!");
        MvcResult loginResult = mockMvc.perform(post("/api/v1/auth/login")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(loginRequest)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.accessToken").isNotEmpty())
                .andReturn();

        String token = objectMapper.readTree(loginResult.getResponse().getContentAsString())
                .get("accessToken").asText();

        mockMvc.perform(get("/api/v1/auth/me")
                        .header("Authorization", "Bearer " + token))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.firstName").value("Salma"))
                .andExpect(jsonPath("$.role").value("ORGANIZER"));

        mockMvc.perform(put("/api/v1/auth/me")
                        .header("Authorization", "Bearer " + token)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"firstName\":\"Salma\",\"lastName\":\"Bennani-Fassi\",\"phone\":\"0699887766\"}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.lastName").value("Bennani-Fassi"))
                .andExpect(jsonPath("$.phone").value("0699887766"));
    }

    @Test
    void protectedRoutesRequireValidAuthentication() throws Exception {
        mockMvc.perform(get("/api/v1/auth/me"))
                .andExpect(status().isUnauthorized());
        mockMvc.perform(get("/api/v1/events")
                        .header("Authorization", "Bearer invalid-token"))
                .andExpect(status().isUnauthorized());
        mockMvc.perform(get("/api/v1/admin/stats"))
                .andExpect(status().isUnauthorized());
    }

    @Test
    void selfRegisterAsAdminShouldBeForbidden() throws Exception {
        RegisterRequest adminRequest = new RegisterRequest(
                "admin.test@eventnear.ma",
                "Secret123!",
                "Test",
                "Admin",
                null,
                UserRole.ADMIN
        );

        mockMvc.perform(post("/api/v1/auth/register")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(adminRequest)))
                .andExpect(status().isForbidden());
    }
}
