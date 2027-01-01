package cn.emi;

import com.fasterxml.jackson.databind.ObjectMapper;
import java.sql.DriverManager;
import java.time.*;
import java.util.UUID;
import org.flywaydb.core.Flyway;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.core.io.ClassPathResource;
import org.springframework.test.context.DynamicPropertyRegistry;
import org.springframework.test.context.DynamicPropertySource;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.request.RequestPostProcessor;
import org.testcontainers.containers.PostgreSQLContainer;
import org.testcontainers.utility.DockerImageName;

import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.jwt;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;

@SpringBootTest(properties={"JWT_ISSUER=https://example.invalid","JWT_JWKS_URI=https://example.invalid/keys",
    "spring.flyway.enabled=false","spring.datasource.hikari.maximum-pool-size=1"})
@AutoConfigureMockMvc
class MoodApiTest {
    private static final String BASE="/api/v1";
    private static final String CONSENT=BASE+"/consents/emotion";
    private static final String CHECKS=BASE+"/check-ins";
    private static final String BODY="{\"rating\":4,\"tags\":[\"CALM\"]}";
    private static final PostgreSQLContainer<?> PG = new PostgreSQLContainer<>(
        DockerImageName.parse("pgvector/pgvector:0.8.0-pg17").asCompatibleSubstituteFor("postgres"));

    @DynamicPropertySource
    static void database(DynamicPropertyRegistry registry) throws Exception {
        PG.start();
        String password=UUID.randomUUID().toString();
        Flyway.configure().dataSource(PG.getJdbcUrl(),PG.getUsername(),PG.getPassword()).load().migrate();
        try (var c=DriverManager.getConnection(PG.getJdbcUrl(),PG.getUsername(),PG.getPassword());
             var s=c.createStatement()) {
            s.execute("CREATE ROLE emi_runtime LOGIN PASSWORD '"+password+"'");
            s.execute(new ClassPathResource("db/runtime-grants.sql").getContentAsString(java.nio.charset.StandardCharsets.UTF_8));
        }
        registry.add("DB_URL",PG::getJdbcUrl);
        registry.add("DB_USER",()->"emi_runtime");
        registry.add("DB_PASSWORD",()->password);
    }

    @Autowired MockMvc mvc;
    @Autowired ObjectMapper json;

    private RequestPostProcessor actor() {
        String id=UUID.randomUUID().toString();
        return jwt().jwt(j->j.subject(id));
    }

    @Test void calculations() { MoodChecks.main(new String[0]); }

    @Test void invalidIdentityAndDateRanges() throws Exception {
        mvc.perform(put(CONSENT).with(jwt().jwt(j -> j.subject("not-a-uuid"))))
            .andExpect(status().isUnauthorized());
        var user = actor();
        mvc.perform(put(CONSENT).with(user)).andExpect(status().isNoContent());
        mvc.perform(get(CHECKS+"?from=2027-01-01&until=2027-02-02").with(user))
            .andExpect(status().isBadRequest());
        mvc.perform(get(CHECKS+"?from=2027-01-01&until=2027-01-01").with(user))
            .andExpect(status().isBadRequest());
        mvc.perform(get(BASE+"/weekly?start=2027-01-01").with(user))
            .andExpect(status().isBadRequest());
    }

    @Test void checkInLifecycle() throws Exception {
        var a=actor();
        var b=actor();
        String day=LocalDate.now(Mood.ZONE).minusDays(1).toString();
        String until=LocalDate.now(Mood.ZONE).plusDays(2).toString();
        String history=CHECKS+"?from="+day+"&until="+until;
        mvc.perform(get("/health")).andExpect(status().isOk());
        mvc.perform(get(history)).andExpect(status().isUnauthorized());
        mvc.perform(get(history).with(a)).andExpect(status().isForbidden());
        for (var who : new RequestPostProcessor[]{a,a,b})
            mvc.perform(put(CONSENT).with(who)).andExpect(status().isNoContent());
        for (String body : new String[]{BODY.replace("4","6"),BODY.replace("CALM","UNKNOWN"),
            BODY.replace("4","1.2"), BODY.replace("{","{\"userId\":1,")})
            mvc.perform(post(CHECKS).with(a).contentType("application/json").content(body))
                .andExpect(status().isBadRequest());
        var result=mvc.perform(post(CHECKS).with(a).contentType("application/json").content(BODY))
            .andExpect(status().isCreated()).andExpect(jsonPath("$.energy").value(75)).andReturn();
        var entry=json.readTree(result.getResponse().getContentAsByteArray());
        String path=CHECKS+"/"+entry.get("id").asText();
        LocalDate monday=Instant.parse(entry.get("createdAt").asText()).atZone(Mood.ZONE).toLocalDate().with(DayOfWeek.MONDAY);
        mvc.perform(get(BASE+"/weekly?start="+monday).with(a)).andExpect(jsonPath("$.count").value(1));
        mvc.perform(get(history).with(b)).andExpect(jsonPath("$.length()").value(0));
        mvc.perform(delete(path).with(b)).andExpect(status().isNotFound());
        mvc.perform(delete(CONSENT).with(a)).andExpect(status().isNoContent());
        mvc.perform(get(history).with(a)).andExpect(status().isForbidden());
        mvc.perform(post(CHECKS).with(a).contentType("application/json").content(BODY)).andExpect(status().isForbidden());
        mvc.perform(delete(path).with(a)).andExpect(status().isNoContent());
        mvc.perform(put(CONSENT).with(a)).andExpect(status().isNoContent());
        mvc.perform(get(history).with(a)).andExpect(jsonPath("$.length()").value(0));
    }
}
