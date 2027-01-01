package cn.emi;

import jakarta.validation.Valid;
import jakarta.validation.constraints.*;
import java.sql.Timestamp;
import java.time.*;
import java.util.*;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.server.ResponseStatusException;

import static cn.emi.Mood.*;
import static org.springframework.http.HttpStatus.*;

@RestController
@RequestMapping("/api/v1")
@Transactional
public class MoodApi {
    private final JdbcTemplate db;
    public MoodApi(JdbcTemplate db) { this.db = db; }

    public record CheckIn(@NotNull @Min(1) @Max(5) Integer rating,
                          @NotEmpty @Size(max=6) Set<@NotNull Tag> tags) {}

    private UUID owner(Jwt jwt) {
        String sub = jwt.getSubject();
        if (sub == null || !sub.matches("[0-9a-fA-F]{8}(-[0-9a-fA-F]{4}){3}-[0-9a-fA-F]{12}"))
            throw new ResponseStatusException(UNAUTHORIZED);
        UUID id = UUID.fromString(sub);
        // The transaction and the RLS context must share one pooled connection.
        db.queryForObject("select set_config('app.user_id', ?, true)", String.class, id.toString());
        return id;
    }

    private UUID permitted(Jwt jwt) {
        UUID id = owner(jwt);
        var active = db.queryForList("""
            select id from consents where user_id=? and type='emotion'
            and revoked_at is null for share
            """, UUID.class, id);
        if (active.isEmpty()) throw new ResponseStatusException(FORBIDDEN);
        return id;
    }

    @PutMapping("/consents/emotion")
    @ResponseStatus(NO_CONTENT)
    public void grant(@AuthenticationPrincipal Jwt jwt) {
        UUID user = owner(jwt);
        db.update("insert into users(id,nickname) values (?, 'student') on conflict do nothing",user);
        db.update("insert into consents(user_id,type) values (?,'emotion') on conflict do nothing",user);
    }

    @DeleteMapping("/consents/emotion")
    @ResponseStatus(NO_CONTENT)
    public void revoke(@AuthenticationPrincipal Jwt jwt) {
        db.update("""
            update consents set revoked_at=clock_timestamp()
            where user_id=? and type='emotion' and revoked_at is null
            """,owner(jwt));
    }

    @PostMapping("/check-ins")
    @ResponseStatus(CREATED)
    public Entry create(@AuthenticationPrincipal Jwt jwt, @Valid @RequestBody CheckIn request) {
        UUID user = permitted(jwt);
        int score = energy(request.rating());
        String[] tags = request.tags().stream().map(Enum::name).sorted().toArray(String[]::new);
        return db.queryForObject("""
            insert into emotion_records(user_id,source,energy,tags)
            values (?,'self',?,string_to_array(?,',')) returning id,created_at
            """,(rs,n) -> new Entry(rs.getObject(1,UUID.class),score,request.tags(),rs.getTimestamp(2).toInstant()),
            user,score,String.join(",",tags));
    }

    @GetMapping("/check-ins")
    public List<Entry> history(@AuthenticationPrincipal Jwt jwt, @RequestParam LocalDate from,
                               @RequestParam LocalDate until) {
        if (!until.isAfter(from) || until.isAfter(from.plusDays(31))) throw new ResponseStatusException(BAD_REQUEST);
        return entries(permitted(jwt),from,until);
    }

    private List<Entry> entries(UUID user, LocalDate from, LocalDate until) {
        return db.query("""
            select id,energy,tags,created_at from emotion_records
            where user_id=? and source='self' and created_at>=? and created_at<?
            order by created_at,id
            """,(rs,n) -> {
                var tags = EnumSet.noneOf(Tag.class);
                for (String tag : (String[])rs.getArray("tags").getArray()) tags.add(Tag.valueOf(tag));
                return new Entry(rs.getObject("id",UUID.class),rs.getInt("energy"),tags,rs.getTimestamp("created_at").toInstant());
            },user,Timestamp.from(midnight(from)),Timestamp.from(midnight(until)));
    }

    @DeleteMapping("/check-ins/{id}")
    @ResponseStatus(NO_CONTENT)
    public void delete(@AuthenticationPrincipal Jwt jwt,@PathVariable UUID id) {
        // Deletion remains available even after consent is withdrawn.
        if (db.update("delete from emotion_records where user_id=? and id=? and source='self'",owner(jwt),id)==0)
            throw new ResponseStatusException(NOT_FOUND);
    }

    @GetMapping("/weekly")
    public Week report(@AuthenticationPrincipal Jwt jwt,@RequestParam LocalDate start) {
        if (start.getDayOfWeek()!=DayOfWeek.MONDAY) throw new ResponseStatusException(BAD_REQUEST);
        return summarize(start,entries(permitted(jwt),start,start.plusDays(7)));
    }
}
