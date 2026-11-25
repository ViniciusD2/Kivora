package br.com.kivora.booking;

import br.com.kivora.availability.AvailabilityEngine;
import br.com.kivora.availability.AvailabilityEngine.DayHours;
import br.com.kivora.availability.AvailabilityEngine.Input;
import br.com.kivora.availability.AvailabilityEngine.Interval;
import br.com.kivora.booking.BookingDtos.*;
import br.com.kivora.common.ApiException;
import br.com.kivora.common.SqlErrors;
import br.com.kivora.common.Text;
import br.com.kivora.config.AppProperties;
import java.time.Duration;
import java.time.Instant;
import java.time.LocalDate;
import java.time.LocalTime;
import java.time.OffsetDateTime;
import java.time.ZoneId;
import java.time.ZoneOffset;
import java.time.format.DateTimeFormatter;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.UUID;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Service;
import org.springframework.transaction.support.TransactionTemplate;

/**
 * Núcleo de reservas. A validação de regras acontece AQUI (backend) e a última palavra sobre
 * conflito pertence ao PostgreSQL (exclusion constraint appointments_no_overlap).
 * Cada tentativa de reserva roda em UMA transação: cliente + agendamento entram juntos ou nenhum entra.
 */
@Service
public class BookingService {
    public static final Set<String> ACTIVE = Set.of("pending", "confirmed", "completed");
    public static final Set<String> STATUSES = Set.of("pending", "confirmed", "completed", "cancelled", "no_show");
    private static final UUID NONE = new UUID(0L, 0L);
    private static final DateTimeFormatter HHMM = DateTimeFormatter.ofPattern("HH:mm");

    private record Svc(UUID id, String name, int priceCents, int durationMinutes, boolean active) {}
    private record HoursRow(boolean open, LocalTime openTime, LocalTime closeTime, LocalTime breakStart, LocalTime breakEnd) {}
    private record Range(OffsetDateTime startsAt, OffsetDateTime endsAt) {}

    /** Dados de uma reserva a ser criada (pública ou interna). */
    public record Command(UUID establishmentId, ZoneId zone, UUID serviceId, UUID professionalId, Instant startsAt,
                          UUID customerId, String customerName, String customerPhone, String customerEmail,
                          String status, String source, String notes, boolean publicRules) {}

    private final JdbcClient jdbc;
    private final TransactionTemplate tx;
    private final AppProperties props;

    public BookingService(JdbcClient jdbc, TransactionTemplate tx, AppProperties props) {
        this.jdbc = jdbc; this.tx = tx; this.props = props;
    }

    // ------------------------------------------------------------------ disponibilidade
    public List<Slot> availability(UUID est, ZoneId zone, UUID serviceId, UUID professionalId, LocalDate date, boolean publicRules) {
        Svc svc = loadService(est, serviceId);
        if (!svc.active()) throw ApiException.unprocessable("SERVICE_INACTIVE", "Este serviço não está disponível para agendamento.");
        LocalDate today = LocalDate.now(zone);
        if (publicRules && (date.isBefore(today) || date.isAfter(today.plusDays(props.maxAdvanceDays()))))
            return List.of();
        Instant earliest = publicRules ? Instant.now().plus(Duration.ofMinutes(props.minLeadMinutes())) : null;
        Map<Instant, List<UUID>> byStart = new LinkedHashMap<>();
        for (UUID prof : eligible(est, svc.id(), professionalId)) {
            Input in = buildInput(est, zone, prof, date, svc.durationMinutes(), earliest, NONE);
            for (Instant s : AvailabilityEngine.slots(in)) byStart.computeIfAbsent(s, k -> new ArrayList<>()).add(prof);
        }
        List<Slot> out = new ArrayList<>();
        byStart.entrySet().stream().sorted(Map.Entry.comparingByKey()).forEach(e -> out.add(new Slot(
                e.getKey().atZone(zone).toOffsetDateTime(), e.getKey().atZone(zone).format(HHMM), e.getValue())));
        return out;
    }

    // ------------------------------------------------------------------ criar
    public Created create(Command c) {
        if (!STATUSES.contains(c.status())) throw ApiException.badRequest("STATUS_INVALID", "Status inválido.");
        Svc svc = loadService(c.establishmentId(), c.serviceId());
        if (!svc.active()) throw ApiException.unprocessable("SERVICE_INACTIVE", "Este serviço está desativado.");
        List<UUID> candidates = eligible(c.establishmentId(), svc.id(), c.professionalId());
        LocalDate date = c.startsAt().atZone(c.zone()).toLocalDate();
        Instant earliest = null;
        if (c.publicRules()) {
            LocalDate today = LocalDate.now(c.zone());
            if (date.isAfter(today.plusDays(props.maxAdvanceDays())))
                throw ApiException.unprocessable("TOO_FAR", "Só é possível agendar com até " + props.maxAdvanceDays() + " dias de antecedência.");
            earliest = Instant.now().plus(Duration.ofMinutes(props.minLeadMinutes()));
        }
        boolean conflict = false;
        for (UUID prof : candidates) {
            Input in = buildInput(c.establishmentId(), c.zone(), prof, date, svc.durationMinutes(), earliest, NONE);
            boolean fits = c.publicRules() ? AvailabilityEngine.slots(in).contains(c.startsAt())
                                           : AvailabilityEngine.isBookable(in, c.startsAt());
            if (!fits) continue;
            try {
                final UUID chosen = prof;
                return tx.execute(st -> insert(c, svc, chosen));
            } catch (DataIntegrityViolationException e) {
                if (SqlErrors.EXCLUSION_VIOLATION.equals(SqlErrors.state(e))) { conflict = true; continue; }
                throw e;
            }
        }
        if (conflict) throw ApiException.conflict("SLOT_TAKEN", "Esse horário acabou de ser reservado. Escolha outro.");
        throw ApiException.unprocessable("SLOT_UNAVAILABLE",
                "Horário indisponível: fora do expediente, em um bloqueio ou já ocupado.");
    }

    private Created insert(Command c, Svc svc, UUID professionalId) {
        UUID customerId = c.customerId() != null ? requireCustomer(c.establishmentId(), c.customerId()) : upsertCustomer(c);
        Instant end = c.startsAt().plus(Duration.ofMinutes(svc.durationMinutes()));
        return jdbc.sql("""
                insert into appointments(establishment_id, customer_id, service_id, professional_id, starts_at, ends_at,
                                         price_cents, status, source, notes)
                values (:e, :c, :s, :p, :st, :en, :pr, :status, :src, :n) returning id, public_token""")
                .param("e", c.establishmentId()).param("c", customerId).param("s", svc.id()).param("p", professionalId)
                .param("st", c.startsAt().atOffset(ZoneOffset.UTC)).param("en", end.atOffset(ZoneOffset.UTC))
                .param("pr", svc.priceCents()).param("status", c.status()).param("src", c.source())
                .param("n", Text.blankToNull(c.notes())).query(Created.class).single();
    }

    private UUID upsertCustomer(Command c) {
        String phone = Text.phone(c.customerPhone());
        if (c.customerName() == null || c.customerName().trim().length() < 2)
            throw ApiException.badRequest("NAME_INVALID", "Informe o nome do cliente.");
        // Não sobrescreve nome de cliente existente (evita que um agendamento público altere cadastro alheio)
        return jdbc.sql("""
                insert into customers(establishment_id, full_name, phone, email) values (:e, :n, :p, :m)
                on conflict (establishment_id, phone) do update set email = coalesce(customers.email, excluded.email)
                returning id""")
                .param("e", c.establishmentId()).param("n", c.customerName().trim()).param("p", phone)
                .param("m", Text.blankToNull(c.customerEmail())).query(UUID.class).single();
    }

    private UUID requireCustomer(UUID est, UUID customerId) {
        return jdbc.sql("select id from customers where id=:c and establishment_id=:e")
                .param("c", customerId).param("e", est).query(UUID.class).optional()
                .orElseThrow(() -> ApiException.badRequest("CUSTOMER_INVALID", "Cliente não encontrado neste estabelecimento."));
    }

    // ------------------------------------------------------------------ editar / status (agenda interna)
    public void reschedule(UUID est, ZoneId zone, UUID appointmentId, UUID serviceId, UUID professionalId,
                           Instant startsAt, String notes) {
        String status = jdbc.sql("select status from appointments where id=:id and establishment_id=:e")
                .param("id", appointmentId).param("e", est).query(String.class).optional()
                .orElseThrow(() -> ApiException.notFound("Agendamento não encontrado."));
        Svc svc = loadService(est, serviceId);
        if (!svc.active()) throw ApiException.unprocessable("SERVICE_INACTIVE", "Este serviço está desativado.");
        eligible(est, svc.id(), professionalId);   // lança 422 se o profissional não faz o serviço / está inativo
        if (ACTIVE.contains(status)) {
            LocalDate date = startsAt.atZone(zone).toLocalDate();
            Input in = buildInput(est, zone, professionalId, date, svc.durationMinutes(), null, appointmentId);
            if (!AvailabilityEngine.isBookable(in, startsAt))
                throw ApiException.unprocessable("SLOT_UNAVAILABLE", "Horário indisponível: fora do expediente, em um bloqueio ou já ocupado.");
        }
        Instant end = startsAt.plus(Duration.ofMinutes(svc.durationMinutes()));
        jdbc.sql("""
                update appointments set service_id=:s, professional_id=:p, starts_at=:st, ends_at=:en, notes=:n,
                       price_cents = case when service_id = :s then price_cents else :pr end
                 where id=:id and establishment_id=:e""")
                .param("s", svc.id()).param("p", professionalId).param("st", startsAt.atOffset(ZoneOffset.UTC))
                .param("en", end.atOffset(ZoneOffset.UTC)).param("n", Text.blankToNull(notes))
                .param("pr", svc.priceCents()).param("id", appointmentId).param("e", est).update();
        // Se o PostgreSQL detectar sobreposição (corrida), o GlobalExceptionHandler devolve 409 SLOT_TAKEN.
    }

    public void changeStatus(UUID est, UUID appointmentId, String status) {
        if (!STATUSES.contains(status)) throw ApiException.badRequest("STATUS_INVALID", "Status inválido.");
        int n = jdbc.sql("update appointments set status=:s where id=:id and establishment_id=:e")
                .param("s", status).param("id", appointmentId).param("e", est).update();
        if (n == 0) throw ApiException.notFound("Agendamento não encontrado.");
        // Reativar um agendamento cancelado em horário já tomado viola a constraint -> 409 SLOT_TAKEN.
    }

    // ------------------------------------------------------------------ internos
    private Svc loadService(UUID est, UUID serviceId) {
        return jdbc.sql("select id, name, price_cents, duration_minutes, active from services where id=:s and establishment_id=:e")
                .param("s", serviceId).param("e", est).query(Svc.class).optional()
                .orElseThrow(() -> ApiException.notFound("Serviço não encontrado."));
    }

    /** Profissionais ativos que realizam o serviço. Se um foi pedido, ele precisa estar na lista. */
    private List<UUID> eligible(UUID est, UUID serviceId, UUID professionalId) {
        List<UUID> all = jdbc.sql("""
                select p.id from professionals p join professional_services ps on ps.professional_id = p.id
                 where p.establishment_id=:e and p.active and ps.service_id=:s order by p.name""")
                .param("e", est).param("s", serviceId).query(UUID.class).list();
        if (professionalId == null) {
            if (all.isEmpty()) throw ApiException.unprocessable("NO_PROFESSIONAL", "Nenhum profissional disponível para este serviço.");
            return all;
        }
        if (!all.contains(professionalId))
            throw ApiException.unprocessable("PROFESSIONAL_NOT_ELIGIBLE", "Este profissional não realiza o serviço escolhido (ou está inativo).");
        return List.of(professionalId);
    }

    private Input buildInput(UUID est, ZoneId zone, UUID prof, LocalDate date, int duration, Instant earliest, UUID excludeAppt) {
        int weekday = date.getDayOfWeek().getValue() % 7;   // 0 = domingo
        DayHours business = jdbc.sql("""
                select is_open as "open", open_time, close_time, break_start, break_end
                  from business_hours where establishment_id=:e and weekday=:d""")
                .param("e", est).param("d", weekday).query(HoursRow.class).optional()
                .map(h -> new DayHours(h.open(), h.openTime(), h.closeTime(), h.breakStart(), h.breakEnd()))
                .orElse(DayHours.closed());
        DayHours pro = jdbc.sql("""
                select is_working as "open", start_time as open_time, end_time as close_time, break_start, break_end
                  from professional_hours where professional_id=:p and establishment_id=:e and weekday=:d""")
                .param("p", prof).param("e", est).param("d", weekday).query(HoursRow.class).optional()
                .map(h -> new DayHours(h.open(), h.openTime(), h.closeTime(), h.breakStart(), h.breakEnd()))
                .orElse(null);   // sem linha = herda o expediente do estabelecimento
        OffsetDateTime dayStart = date.atStartOfDay(zone).toOffsetDateTime();
        OffsetDateTime dayEnd = date.plusDays(1).atStartOfDay(zone).toOffsetDateTime();
        List<Interval> blocks = jdbc.sql("""
                select starts_at, ends_at from blocked_dates
                 where establishment_id=:e and (professional_id is null or professional_id=:p)
                   and starts_at < :de and ends_at > :ds""")
                .param("e", est).param("p", prof).param("ds", dayStart).param("de", dayEnd)
                .query(Range.class).list().stream().map(r -> new Interval(r.startsAt().toInstant(), r.endsAt().toInstant())).toList();
        List<Interval> busy = jdbc.sql("""
                select starts_at, ends_at from appointments
                 where professional_id=:p and status in ('pending','confirmed','completed') and id <> :x
                   and starts_at < :de and ends_at > :ds""")
                .param("p", prof).param("x", excludeAppt).param("ds", dayStart).param("de", dayEnd)
                .query(Range.class).list().stream().map(r -> new Interval(r.startsAt().toInstant(), r.endsAt().toInstant())).toList();
        return new Input(zone, date, business, pro, blocks, busy, duration, props.slotStepMinutes(), earliest);
    }
}
