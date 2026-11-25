package br.com.kivora.booking;

import br.com.kivora.availability.AvailabilityEngine;
import br.com.kivora.availability.AvailabilityEngine.DayHours;
import br.com.kivora.booking.BookingDtos.AppointmentView;
import br.com.kivora.tenant.Tenant;
import java.time.DayOfWeek;
import java.time.LocalDate;
import java.time.LocalTime;
import java.time.OffsetDateTime;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

/** Todos os números vêm de consultas ao banco; nada é fixo. */
@RestController
@RequestMapping("/api/admin/dashboard")
public class DashboardController {
    public record DayCount(LocalDate day, long total) {}
    public record Dashboard(long todayCount, long activeCustomers, int occupancyPercent,
                            List<AppointmentView> upcoming, List<DayCount> week, List<DayCount> last30Days) {}
    private record HRow(int weekday, boolean open, LocalTime openTime, LocalTime closeTime, LocalTime breakStart, LocalTime breakEnd) {}
    private record PHRow(UUID professionalId, int weekday, boolean open, LocalTime openTime, LocalTime closeTime, LocalTime breakStart, LocalTime breakEnd) {}

    private static final String ACTIVE = "('pending','confirmed','completed')";
    private final JdbcClient jdbc;

    public DashboardController(JdbcClient jdbc) { this.jdbc = jdbc; }

    @GetMapping
    Dashboard get(Tenant t) {
        LocalDate today = LocalDate.now(t.zone());
        LocalDate monday = today.with(DayOfWeek.MONDAY);
        OffsetDateTime todayStart = today.atStartOfDay(t.zone()).toOffsetDateTime();
        OffsetDateTime todayEnd = today.plusDays(1).atStartOfDay(t.zone()).toOffsetDateTime();
        OffsetDateTime weekStart = monday.atStartOfDay(t.zone()).toOffsetDateTime();
        OffsetDateTime weekEnd = monday.plusDays(7).atStartOfDay(t.zone()).toOffsetDateTime();

        long todayCount = jdbc.sql("select count(*) from appointments where establishment_id=:e and status in " + ACTIVE
                + " and starts_at >= :s and starts_at < :n").param("e", t.id()).param("s", todayStart).param("n", todayEnd)
                .query(Long.class).single();

        // "Clientes ativos" = clientes com ao menos 1 agendamento válido nos últimos 90 dias
        long activeCustomers = jdbc.sql("select count(distinct customer_id) from appointments where establishment_id=:e and status in "
                + ACTIVE + " and starts_at >= now() - interval '90 days'").param("e", t.id()).query(Long.class).single();

        List<AppointmentView> upcoming = jdbc.sql(AppointmentController.SELECT + " " + """
                 where a.establishment_id=:e and a.status in ('pending','confirmed') and a.starts_at >= now()
                 order by a.starts_at limit 5""").param("e", t.id()).query(AppointmentView.class).list();

        List<DayCount> week = fill(monday, 7, countsByDay(t, weekStart, weekEnd));
        List<DayCount> last30 = fill(today.minusDays(29), 30, countsByDay(t, today.minusDays(29).atStartOfDay(t.zone()).toOffsetDateTime(), todayEnd));

        return new Dashboard(todayCount, activeCustomers, occupancy(t, monday, weekStart, weekEnd), upcoming, week, last30);
    }

    private Map<LocalDate, Long> countsByDay(Tenant t, OffsetDateTime from, OffsetDateTime to) {
        Map<LocalDate, Long> m = new HashMap<>();
        jdbc.sql("select (starts_at at time zone :tz)::date as day, count(*) as total from appointments"
                + " where establishment_id=:e and status in " + ACTIVE + " and starts_at >= :f and starts_at < :t group by 1")
                .param("tz", t.zone().getId()).param("e", t.id()).param("f", from).param("t", to)
                .query(DayCount.class).list().forEach(d -> m.put(d.day(), d.total()));
        return m;
    }

    private static List<DayCount> fill(LocalDate start, int days, Map<LocalDate, Long> counts) {
        List<DayCount> out = new ArrayList<>();
        for (int i = 0; i < days; i++) { LocalDate d = start.plusDays(i); out.add(new DayCount(d, counts.getOrDefault(d, 0L))); }
        return out;
    }

    /** Ocupação da semana = minutos agendados ÷ minutos de trabalho disponíveis (profissionais ativos). */
    private int occupancy(Tenant t, LocalDate monday, OffsetDateTime weekStart, OffsetDateTime weekEnd) {
        Double booked = jdbc.sql("select coalesce(sum(extract(epoch from (ends_at - starts_at)) / 60), 0)::float8 from appointments"
                + " where establishment_id=:e and status in " + ACTIVE + " and starts_at >= :f and starts_at < :t")
                .param("e", t.id()).param("f", weekStart).param("t", weekEnd).query(Double.class).single();
        Map<Integer, DayHours> business = new HashMap<>();
        jdbc.sql("select weekday, is_open as \"open\", open_time, close_time, break_start, break_end from business_hours where establishment_id=:e")
                .param("e", t.id()).query(HRow.class).list()
                .forEach(h -> business.put(h.weekday(), new DayHours(h.open(), h.openTime(), h.closeTime(), h.breakStart(), h.breakEnd())));
        Map<String, DayHours> pro = new HashMap<>();
        jdbc.sql("""
                select professional_id, weekday, is_working as "open", start_time as open_time, end_time as close_time, break_start, break_end
                  from professional_hours where establishment_id=:e""").param("e", t.id()).query(PHRow.class).list()
                .forEach(h -> pro.put(h.professionalId() + ":" + h.weekday(), new DayHours(h.open(), h.openTime(), h.closeTime(), h.breakStart(), h.breakEnd())));
        List<UUID> pros = jdbc.sql("select id from professionals where establishment_id=:e and active").param("e", t.id()).query(UUID.class).list();
        long capacity = 0;
        for (UUID p : pros)
            for (int i = 0; i < 7; i++) {
                int wd = monday.plusDays(i).getDayOfWeek().getValue() % 7;
                capacity += AvailabilityEngine.capacityMinutes(business.getOrDefault(wd, DayHours.closed()), pro.get(p + ":" + wd));
            }
        return capacity <= 0 ? 0 : (int) Math.min(100, Math.round(booked * 100.0 / capacity));
    }
}
