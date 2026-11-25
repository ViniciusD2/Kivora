package br.com.kivora.catalog;

import br.com.kivora.catalog.CatalogDtos.*;
import br.com.kivora.common.ApiException;
import br.com.kivora.common.Text;
import br.com.kivora.establishment.Dtos.HoursDto;
import br.com.kivora.tenant.Tenant;
import jakarta.validation.Valid;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import java.util.stream.Collectors;
import org.springframework.http.HttpStatus;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/admin/professionals")
public class ProfessionalController {
    private static final String SELECT =
            "select id, name, specialty, phone, email, photo_url, active from professionals";
    private record Link(UUID professionalId, UUID serviceId) {}
    private final JdbcClient jdbc;

    public ProfessionalController(JdbcClient jdbc) { this.jdbc = jdbc; }

    @GetMapping
    List<ProfessionalView> list(Tenant t) {
        List<ProfessionalRow> rows = jdbc.sql(SELECT + " where establishment_id=:e order by name")
                .param("e", t.id()).query(ProfessionalRow.class).list();
        Map<UUID, List<UUID>> links = jdbc.sql("select professional_id, service_id from professional_services where establishment_id=:e")
                .param("e", t.id()).query(Link.class).list().stream()
                .collect(Collectors.groupingBy(Link::professionalId, Collectors.mapping(Link::serviceId, Collectors.toList())));
        List<ProfessionalView> out = new ArrayList<>();
        for (ProfessionalRow r : rows)
            out.add(new ProfessionalView(r.id(), r.name(), r.specialty(), r.phone(), r.email(), r.photoUrl(), r.active(),
                    links.getOrDefault(r.id(), List.of())));
        return out;
    }

    @PostMapping @ResponseStatus(HttpStatus.CREATED) @Transactional
    ProfessionalView create(Tenant t, @Valid @RequestBody ProfessionalRequest r) {
        t.requireAdmin();
        List<UUID> services = checkServices(t, r.serviceIds());
        UUID id = jdbc.sql("""
                insert into professionals(establishment_id, name, specialty, phone, email, photo_url, active)
                values (:e, :n, :s, :p, :m, :f, :a) returning id""")
                .param("e", t.id()).param("n", r.name().trim()).param("s", Text.blankToNull(r.specialty()))
                .param("p", Text.phoneOrNull(r.phone())).param("m", Text.blankToNull(r.email()))
                .param("f", Text.blankToNull(r.photoUrl())).param("a", r.active() == null || r.active())
                .query(UUID.class).single();
        replaceServices(t, id, services);
        return find(t, id);
    }

    @PutMapping("/{id}") @Transactional
    ProfessionalView update(Tenant t, @PathVariable UUID id, @Valid @RequestBody ProfessionalRequest r) {
        t.requireAdmin();
        List<UUID> services = checkServices(t, r.serviceIds());
        int n = jdbc.sql("""
                update professionals set name=:n, specialty=:s, phone=:p, email=:m, photo_url=:f,
                       active = coalesce(:a, active) where id=:id and establishment_id=:e""")
                .param("n", r.name().trim()).param("s", Text.blankToNull(r.specialty()))
                .param("p", Text.phoneOrNull(r.phone())).param("m", Text.blankToNull(r.email()))
                .param("f", Text.blankToNull(r.photoUrl())).param("a", r.active(), java.sql.Types.BOOLEAN)
                .param("id", id).param("e", t.id()).update();
        if (n == 0) throw ApiException.notFound("Profissional não encontrado.");
        if (r.serviceIds() != null) replaceServices(t, id, services);
        return find(t, id);
    }

    @PatchMapping("/{id}/active")
    ProfessionalView setActive(Tenant t, @PathVariable UUID id, @Valid @RequestBody ActiveRequest r) {
        t.requireAdmin();
        int n = jdbc.sql("update professionals set active=:a where id=:id and establishment_id=:e")
                .param("a", r.active()).param("id", id).param("e", t.id()).update();
        if (n == 0) throw ApiException.notFound("Profissional não encontrado.");
        return find(t, id);
    }

    @DeleteMapping("/{id}") @ResponseStatus(HttpStatus.NO_CONTENT)
    void delete(Tenant t, @PathVariable UUID id) {
        t.requireAdmin();
        int n = jdbc.sql("delete from professionals where id=:id and establishment_id=:e")
                .param("id", id).param("e", t.id()).update();
        if (n == 0) throw ApiException.notFound("Profissional não encontrado.");
    }

    // ---------- Horários individuais (sem linhas = herda o expediente do estabelecimento) ----------
    @GetMapping("/{id}/hours")
    List<HoursDto> hours(Tenant t, @PathVariable UUID id) {
        find(t, id);
        return jdbc.sql("""
                select weekday, is_working as "open", start_time as open_time, end_time as close_time, break_start, break_end
                  from professional_hours where professional_id=:p and establishment_id=:e order by weekday""")
                .param("p", id).param("e", t.id()).query(HoursDto.class).list();
    }

    @PutMapping("/{id}/hours") @Transactional
    List<HoursDto> saveHours(Tenant t, @PathVariable UUID id, @Valid @RequestBody List<@Valid HoursDto> hours) {
        t.requireAdmin();
        find(t, id);
        br.com.kivora.establishment.HoursValidatorAccess.validate(hours);
        for (HoursDto h : hours) {
            jdbc.sql("""
                    insert into professional_hours(establishment_id, professional_id, weekday, is_working, start_time, end_time, break_start, break_end)
                    values (:e, :p, :d, :o, :s, :en, :bs, :be)
                    on conflict (professional_id, weekday) do update set is_working=excluded.is_working,
                      start_time=excluded.start_time, end_time=excluded.end_time,
                      break_start=excluded.break_start, break_end=excluded.break_end""")
                    .param("e", t.id()).param("p", id).param("d", h.weekday()).param("o", h.open())
                    .param("s", h.open() ? h.openTime() : null, java.sql.Types.TIME)
                    .param("en", h.open() ? h.closeTime() : null, java.sql.Types.TIME)
                    .param("bs", h.open() ? h.breakStart() : null, java.sql.Types.TIME)
                    .param("be", h.open() ? h.breakEnd() : null, java.sql.Types.TIME).update();
        }
        return hours(t, id);
    }

    @DeleteMapping("/{id}/hours") @ResponseStatus(HttpStatus.NO_CONTENT)
    void clearHours(Tenant t, @PathVariable UUID id) {
        t.requireAdmin();
        find(t, id);
        jdbc.sql("delete from professional_hours where professional_id=:p and establishment_id=:e")
                .param("p", id).param("e", t.id()).update();
    }

    // ---------- helpers ----------
    /** Garante que todos os serviços informados pertencem ao estabelecimento (400 em vez de erro de FK). */
    private List<UUID> checkServices(Tenant t, List<UUID> ids) {
        if (ids == null || ids.isEmpty()) return List.of();
        List<UUID> distinct = ids.stream().distinct().toList();
        long found = jdbc.sql("select count(*) from services where establishment_id=:e and id in (:ids)")
                .param("e", t.id()).param("ids", distinct).query(Long.class).single();
        if (found != distinct.size()) throw ApiException.badRequest("SERVICE_INVALID", "Algum serviço informado não existe neste estabelecimento.");
        return distinct;
    }

    private void replaceServices(Tenant t, UUID professionalId, List<UUID> services) {
        jdbc.sql("delete from professional_services where professional_id=:p and establishment_id=:e")
                .param("p", professionalId).param("e", t.id()).update();
        for (UUID s : services)
            jdbc.sql("insert into professional_services(establishment_id, professional_id, service_id) values (:e,:p,:s)")
                    .param("e", t.id()).param("p", professionalId).param("s", s).update();
    }

    private ProfessionalView find(Tenant t, UUID id) {
        ProfessionalRow r = jdbc.sql(SELECT + " where id=:id and establishment_id=:e").param("id", id).param("e", t.id())
                .query(ProfessionalRow.class).optional().orElseThrow(() -> ApiException.notFound("Profissional não encontrado."));
        List<UUID> ids = jdbc.sql("select service_id from professional_services where professional_id=:p and establishment_id=:e")
                .param("p", id).param("e", t.id()).query(UUID.class).list();
        return new ProfessionalView(r.id(), r.name(), r.specialty(), r.phone(), r.email(), r.photoUrl(), r.active(), ids);
    }
}
