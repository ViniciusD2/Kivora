package br.com.kivora.customer;

import br.com.kivora.common.ApiException;
import br.com.kivora.common.Text;
import br.com.kivora.tenant.Tenant;
import jakarta.validation.Valid;
import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;
import java.time.OffsetDateTime;
import java.util.List;
import java.util.UUID;
import org.springframework.http.HttpStatus;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/admin/customers")
public class CustomerController {
    public record CustomerView(UUID id, String fullName, String phone, String email, String notes,
                               OffsetDateTime lastAppointmentAt, long appointmentCount) {}
    public record HistoryItem(UUID appointmentId, OffsetDateTime startsAt, String status, String serviceName,
                              String professionalName, int priceCents) {}
    public record CustomerDetail(CustomerView customer, List<HistoryItem> history) {}
    public record CustomerRequest(@NotBlank @Size(min = 2, max = 120) String fullName,
                                  @NotBlank @Size(max = 30) String phone,
                                  @Email @Size(max = 160) String email, @Size(max = 1000) String notes) {}

    private static final String SELECT = """
            select c.id, c.full_name, c.phone, c.email, c.notes,
                   (select max(a.starts_at) from appointments a
                     where a.customer_id = c.id and a.status = 'completed') as last_appointment_at,
                   (select count(*) from appointments a where a.customer_id = c.id) as appointment_count
              from customers c""";
    private final JdbcClient jdbc;

    public CustomerController(JdbcClient jdbc) { this.jdbc = jdbc; }

    @GetMapping
    List<CustomerView> list(Tenant t, @RequestParam(required = false) String q) {
        if (q == null || q.isBlank())
            return jdbc.sql(SELECT + " where c.establishment_id=:e order by lower(c.full_name) limit 500")
                    .param("e", t.id()).query(CustomerView.class).list();
        String like = "%" + q.trim().toLowerCase().replace("%", "").replace("_", "") + "%";
        String digits = Text.digits(q);
        String digitsLike = "%" + (digits == null || digits.isEmpty() ? "§§none§§" : digits) + "%";
        return jdbc.sql(SELECT + " " + """
                 where c.establishment_id=:e and (lower(c.full_name) like :like or c.phone like :dig
                       or lower(coalesce(c.email,'')) like :like)
                 order by lower(c.full_name) limit 200""")
                .param("e", t.id()).param("like", like).param("dig", digitsLike).query(CustomerView.class).list();
    }

    @GetMapping("/{id}")
    CustomerDetail detail(Tenant t, @PathVariable UUID id) {
        CustomerView c = find(t, id);
        List<HistoryItem> h = jdbc.sql("""
                select a.id as appointment_id, a.starts_at, a.status, s.name as service_name,
                       p.name as professional_name, a.price_cents
                  from appointments a join services s on s.id=a.service_id join professionals p on p.id=a.professional_id
                 where a.customer_id=:c and a.establishment_id=:e order by a.starts_at desc limit 200""")
                .param("c", id).param("e", t.id()).query(HistoryItem.class).list();
        return new CustomerDetail(c, h);
    }

    @PostMapping @ResponseStatus(HttpStatus.CREATED)
    CustomerView create(Tenant t, @Valid @RequestBody CustomerRequest r) {
        String phone = phone(r.phone());
        UUID id;
        try {
            id = jdbc.sql("""
                    insert into customers(establishment_id, full_name, phone, email, notes)
                    values (:e, :n, :p, :m, :o) returning id""")
                    .param("e", t.id()).param("n", r.fullName().trim()).param("p", phone)
                    .param("m", Text.blankToNull(r.email())).param("o", Text.blankToNull(r.notes()))
                    .query(UUID.class).single();
        } catch (org.springframework.dao.DuplicateKeyException e) {
            throw ApiException.conflict("CUSTOMER_EXISTS", "Já existe um cliente com esse telefone.");
        }
        return find(t, id);
    }

    @PutMapping("/{id}")
    CustomerView update(Tenant t, @PathVariable UUID id, @Valid @RequestBody CustomerRequest r) {
        int n;
        try {
            n = jdbc.sql("""
                    update customers set full_name=:n, phone=:p, email=:m, notes=:o
                     where id=:id and establishment_id=:e""")
                    .param("n", r.fullName().trim()).param("p", phone(r.phone())).param("m", Text.blankToNull(r.email()))
                    .param("o", Text.blankToNull(r.notes())).param("id", id).param("e", t.id()).update();
        } catch (org.springframework.dao.DuplicateKeyException e) {
            throw ApiException.conflict("CUSTOMER_EXISTS", "Já existe outro cliente com esse telefone.");
        }
        if (n == 0) throw ApiException.notFound("Cliente não encontrado.");
        return find(t, id);
    }

    @DeleteMapping("/{id}") @ResponseStatus(HttpStatus.NO_CONTENT)
    void delete(Tenant t, @PathVariable UUID id) {
        t.requireAdmin();
        int n = jdbc.sql("delete from customers where id=:id and establishment_id=:e").param("id", id).param("e", t.id()).update();
        if (n == 0) throw ApiException.notFound("Cliente não encontrado.");
    }

    private CustomerView find(Tenant t, UUID id) {
        return jdbc.sql(SELECT + " where c.id=:id and c.establishment_id=:e").param("id", id).param("e", t.id())
                .query(CustomerView.class).optional().orElseThrow(() -> ApiException.notFound("Cliente não encontrado."));
    }

    static String phone(String raw) {
        return Text.phone(raw);
    }
}
