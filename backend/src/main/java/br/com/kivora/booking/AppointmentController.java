package br.com.kivora.booking;

import br.com.kivora.booking.BookingDtos.*;
import br.com.kivora.common.ApiException;
import br.com.kivora.tenant.Tenant;
import jakarta.validation.Valid;
import java.time.LocalDate;
import java.time.OffsetDateTime;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import org.springframework.format.annotation.DateTimeFormat;
import org.springframework.http.HttpStatus;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/admin/appointments")
public class AppointmentController {
    static final String SELECT = """
            select a.id, a.starts_at, a.ends_at, a.status, a.price_cents, a.notes, a.source,
                   c.id as customer_id, c.full_name as customer_name, c.phone as customer_phone,
                   s.id as service_id, s.name as service_name, p.id as professional_id, p.name as professional_name
              from appointments a
              join customers c on c.id = a.customer_id
              join services s on s.id = a.service_id
              join professionals p on p.id = a.professional_id""";
    private final JdbcClient jdbc;
    private final BookingService booking;

    public AppointmentController(JdbcClient jdbc, BookingService booking) { this.jdbc = jdbc; this.booking = booking; }

    /** Visões diária/semanal/mensal: o frontend escolhe from/to (datas no fuso do estabelecimento). */
    @GetMapping
    List<AppointmentView> list(Tenant t,
                               @RequestParam @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate from,
                               @RequestParam @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate to,
                               @RequestParam(required = false) UUID professionalId,
                               @RequestParam(required = false) String status,
                               @RequestParam(required = false) String q) {
        if (to.isBefore(from) || from.plusDays(93).isBefore(to))
            throw ApiException.badRequest("RANGE_INVALID", "Período inválido (máximo de ~3 meses).");
        StringBuilder sql = new StringBuilder(SELECT)
                .append(" where a.establishment_id = :e and a.starts_at >= :from and a.starts_at < :to");
        Map<String, Object> p = new HashMap<>();
        p.put("e", t.id());
        p.put("from", from.atStartOfDay(t.zone()).toOffsetDateTime());
        p.put("to", to.plusDays(1).atStartOfDay(t.zone()).toOffsetDateTime());
        if (professionalId != null) { sql.append(" and a.professional_id = :prof"); p.put("prof", professionalId); }
        if (status != null && !status.isBlank()) {
            if (!BookingService.STATUSES.contains(status)) throw ApiException.badRequest("STATUS_INVALID", "Status inválido.");
            sql.append(" and a.status = :status"); p.put("status", status);
        }
        if (q != null && !q.isBlank()) {
            sql.append(" and (lower(c.full_name) like :q or c.phone like :qd)");
            p.put("q", "%" + q.trim().toLowerCase().replace("%", "").replace("_", "") + "%");
            String d = q.replaceAll("\\D", "");
            p.put("qd", "%" + (d.isEmpty() ? "§§none§§" : d) + "%");
        }
        sql.append(" order by a.starts_at limit 2000");
        return jdbc.sql(sql.toString()).params(p).query(AppointmentView.class).list();
    }

    @GetMapping("/{id}")
    AppointmentView get(Tenant t, @PathVariable UUID id) {
        return jdbc.sql(SELECT + " where a.id = :id and a.establishment_id = :e").param("id", id).param("e", t.id())
                .query(AppointmentView.class).optional().orElseThrow(() -> ApiException.notFound("Agendamento não encontrado."));
    }

    @PostMapping @ResponseStatus(HttpStatus.CREATED)
    AppointmentView create(Tenant t, @Valid @RequestBody AdminCreateRequest r) {
        String status = r.status() == null || r.status().isBlank() ? "confirmed" : r.status();
        BookingDtos.Created c = booking.create(new BookingService.Command(t.id(), t.zone(), r.serviceId(), r.professionalId(),
                r.startsAt().toInstant(), r.customerId(), r.customerName(), r.customerPhone(), r.customerEmail(),
                status, "admin", r.notes(), false));
        return get(t, c.id());
    }

    @PutMapping("/{id}")
    AppointmentView update(Tenant t, @PathVariable UUID id, @Valid @RequestBody AdminUpdateRequest r) {
        booking.reschedule(t.id(), t.zone(), id, r.serviceId(), r.professionalId(), r.startsAt().toInstant(), r.notes());
        return get(t, id);
    }

    @PatchMapping("/{id}/status")
    AppointmentView status(Tenant t, @PathVariable UUID id, @Valid @RequestBody StatusRequest r) {
        booking.changeStatus(t.id(), id, r.status());
        return get(t, id);
    }

    /** Horários livres para a equipe usar na criação/edição (sem antecedência mínima). */
    @GetMapping("/availability")
    List<Slot> availability(Tenant t, @RequestParam UUID serviceId, @RequestParam(required = false) UUID professionalId,
                            @RequestParam @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate date) {
        return booking.availability(t.id(), t.zone(), serviceId, professionalId, date, false);
    }
}
