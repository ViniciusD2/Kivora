package br.com.kivora.catalog;

import br.com.kivora.catalog.CatalogDtos.*;
import br.com.kivora.common.ApiException;
import br.com.kivora.common.Text;
import br.com.kivora.tenant.Tenant;
import jakarta.validation.Valid;
import java.util.List;
import java.util.UUID;
import org.springframework.http.HttpStatus;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/admin/services")
public class ServiceController {
    private static final String SELECT =
            "select id, name, description, price_cents, duration_minutes, image_url, active from services";
    private final JdbcClient jdbc;

    public ServiceController(JdbcClient jdbc) { this.jdbc = jdbc; }

    @GetMapping
    List<ServiceView> list(Tenant t) {
        return jdbc.sql(SELECT + " where establishment_id = :e order by name").param("e", t.id())
                .query(ServiceView.class).list();
    }

    @PostMapping @ResponseStatus(HttpStatus.CREATED)
    ServiceView create(Tenant t, @Valid @RequestBody ServiceRequest r) {
        t.requireAdmin();
        UUID id = jdbc.sql("""
                insert into services(establishment_id, name, description, price_cents, duration_minutes, image_url, active)
                values (:e, :n, :d, :p, :m, :i, :a) returning id""")
                .param("e", t.id()).param("n", r.name().trim()).param("d", Text.blankToNull(r.description()))
                .param("p", r.priceCents()).param("m", r.durationMinutes()).param("i", Text.blankToNull(r.imageUrl()))
                .param("a", r.active() == null || r.active()).query(UUID.class).single();
        return find(t, id);
    }

    @PutMapping("/{id}")
    ServiceView update(Tenant t, @PathVariable UUID id, @Valid @RequestBody ServiceRequest r) {
        t.requireAdmin();
        int n = jdbc.sql("""
                update services set name=:n, description=:d, price_cents=:p, duration_minutes=:m, image_url=:i,
                       active = coalesce(:a, active) where id=:id and establishment_id=:e""")
                .param("n", r.name().trim()).param("d", Text.blankToNull(r.description()))
                .param("p", r.priceCents()).param("m", r.durationMinutes()).param("i", Text.blankToNull(r.imageUrl()))
                .param("a", r.active(), java.sql.Types.BOOLEAN).param("id", id).param("e", t.id()).update();
        if (n == 0) throw ApiException.notFound("Serviço não encontrado.");
        return find(t, id);
    }

    @PatchMapping("/{id}/active")
    ServiceView setActive(Tenant t, @PathVariable UUID id, @Valid @RequestBody ActiveRequest r) {
        t.requireAdmin();
        int n = jdbc.sql("update services set active=:a where id=:id and establishment_id=:e")
                .param("a", r.active()).param("id", id).param("e", t.id()).update();
        if (n == 0) throw ApiException.notFound("Serviço não encontrado.");
        return find(t, id);
    }

    /** Se houver agendamentos vinculados, o banco recusa (FK) e o handler devolve 409 sugerindo desativar. */
    @DeleteMapping("/{id}") @ResponseStatus(HttpStatus.NO_CONTENT)
    void delete(Tenant t, @PathVariable UUID id) {
        t.requireAdmin();
        int n = jdbc.sql("delete from services where id=:id and establishment_id=:e")
                .param("id", id).param("e", t.id()).update();
        if (n == 0) throw ApiException.notFound("Serviço não encontrado.");
    }

    private ServiceView find(Tenant t, UUID id) {
        return jdbc.sql(SELECT + " where id=:id and establishment_id=:e").param("id", id).param("e", t.id())
                .query(ServiceView.class).optional().orElseThrow(() -> ApiException.notFound("Serviço não encontrado."));
    }
}
