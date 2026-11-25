package br.com.kivora.booking;

import br.com.kivora.booking.BookingDtos.*;
import br.com.kivora.common.ApiException;
import br.com.kivora.config.AppProperties;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.validation.Valid;
import java.time.LocalDate;
import java.time.ZoneId;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import java.util.stream.Collectors;
import org.springframework.format.annotation.DateTimeFormat;
import org.springframework.http.HttpStatus;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.web.bind.annotation.*;

/**
 * API PÚBLICA (sem login): página do estabelecimento, horários livres e reserva.
 * O estabelecimento é identificado SOMENTE pelo slug da URL; nenhum dado de outro tenant é alcançável.
 */
@RestController
@RequestMapping("/api/public")
public class PublicController {
    private record Est(UUID id, String slug, String name, String category, String description, String address,
                       String phone, String logoUrl, String coverUrl, String timezone) {}
    private record Link(UUID professionalId, UUID serviceId) {}

    private final JdbcClient jdbc;
    private final BookingService booking;
    private final RateLimiter limiter;
    private final AppProperties props;

    public PublicController(JdbcClient jdbc, BookingService booking, RateLimiter limiter, AppProperties props) {
        this.jdbc = jdbc; this.booking = booking; this.limiter = limiter; this.props = props;
    }

    private Est est(String slug) {
        return jdbc.sql("""
                select id, slug, name, category, description, address, phone, logo_url, cover_url, timezone
                  from establishments where slug = :s""").param("s", slug).query(Est.class).optional()
                .orElseThrow(() -> ApiException.notFound("Estabelecimento não encontrado."));
    }

    @GetMapping("/establishments/{slug}")
    PublicEstablishment page(@PathVariable String slug) {
        Est e = est(slug);
        List<PublicService> services = jdbc.sql("""
                select id, name, description, price_cents, duration_minutes, image_url from services
                 where establishment_id=:e and active order by name""").param("e", e.id()).query(PublicService.class).list();
        record Pro(UUID id, String name, String specialty, String photoUrl) {}
        List<Pro> pros = jdbc.sql("select id, name, specialty, photo_url from professionals where establishment_id=:e and active order by name")
                .param("e", e.id()).query(Pro.class).list();
        Map<UUID, List<UUID>> links = jdbc.sql("select professional_id, service_id from professional_services where establishment_id=:e")
                .param("e", e.id()).query(Link.class).list().stream()
                .collect(Collectors.groupingBy(Link::professionalId, Collectors.mapping(Link::serviceId, Collectors.toList())));
        List<PublicProfessional> professionals = pros.stream()
                .map(p -> new PublicProfessional(p.id(), p.name(), p.specialty(), p.photoUrl(), links.getOrDefault(p.id(), List.of())))
                .toList();
        return new PublicEstablishment(e.slug(), e.name(), e.category(), e.description(), e.address(), e.phone(),
                e.logoUrl(), e.coverUrl(), e.timezone(), services, professionals);
    }

    @GetMapping("/establishments/{slug}/availability")
    List<Slot> availability(@PathVariable String slug, @RequestParam UUID serviceId,
                            @RequestParam(required = false) UUID professionalId,
                            @RequestParam @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate date) {
        Est e = est(slug);
        return booking.availability(e.id(), ZoneId.of(e.timezone()), serviceId, professionalId, date, true);
    }

    @PostMapping("/establishments/{slug}/appointments") @ResponseStatus(HttpStatus.CREATED)
    PublicBookingView book(@PathVariable String slug, @Valid @RequestBody PublicBookingRequest r, HttpServletRequest http) {
        limiter.check(http);
        Est e = est(slug);
        String status = "confirmed".equals(props.publicBookingStatus()) ? "confirmed" : "pending";
        Created c = booking.create(new BookingService.Command(e.id(), ZoneId.of(e.timezone()), r.serviceId(), r.professionalId(),
                r.startsAt().toInstant(), null, r.customerName(), r.customerPhone(), r.customerEmail(),
                status, "public", null, true));
        return byToken(c.publicToken());
    }

    /** "Meus agendamentos": o token (UUID aleatório) devolvido na reserva funciona como chave de acesso. */
    @GetMapping("/appointments/{token}")
    PublicBookingView view(@PathVariable UUID token) { return byToken(token); }

    @PostMapping("/appointments/{token}/cancel")
    PublicBookingView cancel(@PathVariable UUID token, HttpServletRequest http) {
        limiter.check(http);
        int n = jdbc.sql("""
                update appointments set status='cancelled'
                 where public_token=:t and status in ('pending','confirmed') and starts_at > now()""")
                .param("t", token).update();
        if (n == 0) throw ApiException.conflict("CANNOT_CANCEL", "Este agendamento não pode mais ser cancelado.");
        return byToken(token);
    }

    private PublicBookingView byToken(UUID token) {
        return jdbc.sql("""
                select a.public_token as token, e.name as establishment_name, e.slug as establishment_slug,
                       s.name as service_name, p.name as professional_name, a.starts_at, a.ends_at, a.price_cents, a.status
                  from appointments a join establishments e on e.id=a.establishment_id
                  join services s on s.id=a.service_id join professionals p on p.id=a.professional_id
                 where a.public_token=:t""").param("t", token).query(PublicBookingView.class).optional()
                .orElseThrow(() -> ApiException.notFound("Agendamento não encontrado."));
    }
}
