package br.com.kivora.establishment;

import br.com.kivora.common.ApiException;
import br.com.kivora.common.SqlErrors;
import br.com.kivora.common.Text;
import br.com.kivora.establishment.Dtos.*;
import br.com.kivora.tenant.Tenant;
import java.time.LocalTime;
import java.util.List;
import java.util.UUID;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
public class EstablishmentService {
    private static final String SELECT = """
            select id, slug, name, category, description, address, phone, email, logo_url, cover_url, timezone
              from establishments""";
    private final JdbcClient jdbc;

    public EstablishmentService(JdbcClient jdbc) { this.jdbc = jdbc; }

    public MeView me(Jwt jwt) {
        UUID userId = UUID.fromString(jwt.getSubject());
        List<MembershipView> list = jdbc.sql("""
                select e.id, e.slug, e.name, e.logo_url, m.role
                  from establishment_members m join establishments e on e.id = m.establishment_id
                 where m.user_id = :u order by e.created_at""")
                .param("u", userId).query(MembershipView.class).list();
        return new MeView(userId, jwt.getClaimAsString("email"), list);
    }

    public SlugCheck slugAvailable(String raw) {
        String slug = Text.slugify(raw);
        boolean ok = slug.length() >= 3 && jdbc.sql("select count(*) from establishments where slug = :s")
                .param("s", slug).query(Long.class).single() == 0;
        return new SlugCheck(slug, ok);
    }

    /** Cria o negócio, o vínculo "owner" e o expediente padrão, tudo na mesma transação. */
    @Transactional
    public EstablishmentView create(Jwt jwt, CreateEstablishmentRequest r) {
        UUID userId = UUID.fromString(jwt.getSubject());
        String email = jwt.getClaimAsString("email");
        jdbc.sql("""
                insert into users(id, full_name, email) values (:id, :n, :e)
                on conflict (id) do update set email = excluded.email""")
                .param("id", userId).param("n", "").param("e", email == null ? "" : email).update();

        String slug = Text.slugify(r.slug() == null || r.slug().isBlank() ? r.name() : r.slug());
        if (slug.length() < 3) throw ApiException.badRequest("SLUG_INVALID", "O endereço público precisa ter ao menos 3 letras ou números.");
        try {
            UUID id = jdbc.sql("""
                    insert into establishments(slug, name, category, description, address, phone, email, logo_url, cover_url, created_by)
                    values (:slug, :name, :cat, :desc, :addr, :phone, :email, :logo, :cover, :by) returning id""")
                    .param("slug", slug).param("name", r.name().trim()).param("cat", r.category().trim())
                    .param("desc", Text.blankToNull(r.description())).param("addr", Text.blankToNull(r.address()))
                    .param("phone", Text.phoneOrNull(r.phone())).param("email", Text.blankToNull(r.email()))
                    .param("logo", Text.blankToNull(r.logoUrl())).param("cover", Text.blankToNull(r.coverUrl()))
                    .param("by", userId).query(UUID.class).single();
            jdbc.sql("insert into establishment_members(establishment_id, user_id, role) values (:e, :u, 'owner')")
                    .param("e", id).param("u", userId).update();
            // Padrão da tela de horários: seg-sex 08-18, sáb 08-14, domingo fechado
            for (int d = 0; d <= 6; d++) {
                boolean open = d != 0;
                LocalTime close = d == 6 ? LocalTime.of(14, 0) : LocalTime.of(18, 0);
                jdbc.sql("""
                        insert into business_hours(establishment_id, weekday, is_open, open_time, close_time)
                        values (:e, :d, :o, :ot, :ct)""")
                        .param("e", id).param("d", d).param("o", open)
                        .param("ot", open ? LocalTime.of(8, 0) : null, java.sql.Types.TIME)
                        .param("ct", open ? close : null, java.sql.Types.TIME).update();
            }
            return get(id);
        } catch (DataIntegrityViolationException e) {
            if (SqlErrors.UNIQUE_VIOLATION.equals(SqlErrors.state(e)))
                throw ApiException.conflict("SLUG_TAKEN", "Esse endereço público já está em uso. Escolha outro.");
            throw e;
        }
    }

    public EstablishmentView get(UUID id) {
        return jdbc.sql(SELECT + " where id = :id").param("id", id).query(EstablishmentView.class).optional()
                .orElseThrow(() -> ApiException.notFound("Estabelecimento não encontrado."));
    }

    public EstablishmentView update(Tenant t, UpdateEstablishmentRequest r) {
        t.requireAdmin();
        if (r.slug() != null && !r.slug().isBlank()) {
            String slug = Text.slugify(r.slug());
            if (slug.length() < 3) throw ApiException.badRequest("SLUG_INVALID", "O endereço público precisa ter ao menos 3 letras ou números.");
            try {
                jdbc.sql("update establishments set slug=:s where id=:id").param("s", slug).param("id", t.id()).update();
            } catch (DataIntegrityViolationException e) {
                if (SqlErrors.UNIQUE_VIOLATION.equals(SqlErrors.state(e)))
                    throw ApiException.conflict("SLUG_TAKEN", "Esse endereço público já está em uso. Escolha outro.");
                throw e;
            }
        }
        jdbc.sql("""
                update establishments set name=:name, category=:cat, description=:desc, address=:addr,
                       phone=:phone, email=:email, logo_url=:logo, cover_url=:cover where id=:id""")
                .param("name", r.name().trim()).param("cat", r.category().trim())
                .param("desc", Text.blankToNull(r.description())).param("addr", Text.blankToNull(r.address()))
                .param("phone", Text.phoneOrNull(r.phone())).param("email", Text.blankToNull(r.email()))
                .param("logo", Text.blankToNull(r.logoUrl())).param("cover", Text.blankToNull(r.coverUrl()))
                .param("id", t.id()).update();
        return get(t.id());
    }

    // ---------- Expediente do estabelecimento ----------
    public List<HoursDto> businessHours(Tenant t) {
        return jdbc.sql("""
                select weekday, is_open as "open", open_time, close_time, break_start, break_end
                  from business_hours where establishment_id = :e order by weekday""")
                .param("e", t.id()).query(HoursDto.class).list();
    }

    @Transactional
    public List<HoursDto> saveBusinessHours(Tenant t, List<HoursDto> hours) {
        t.requireAdmin();
        HoursValidator.validate(hours);
        for (HoursDto h : hours) {
            jdbc.sql("""
                    insert into business_hours(establishment_id, weekday, is_open, open_time, close_time, break_start, break_end)
                    values (:e, :d, :o, :ot, :ct, :bs, :be)
                    on conflict (establishment_id, weekday) do update set is_open=excluded.is_open,
                      open_time=excluded.open_time, close_time=excluded.close_time,
                      break_start=excluded.break_start, break_end=excluded.break_end""")
                    .param("e", t.id()).param("d", h.weekday()).param("o", h.open())
                    .param("ot", h.open() ? h.openTime() : null, java.sql.Types.TIME)
                    .param("ct", h.open() ? h.closeTime() : null, java.sql.Types.TIME)
                    .param("bs", h.open() ? h.breakStart() : null, java.sql.Types.TIME)
                    .param("be", h.open() ? h.breakEnd() : null, java.sql.Types.TIME).update();
        }
        return businessHours(t);
    }

    // ---------- Feriados, folgas e bloqueios ----------
    public List<BlockView> blocks(Tenant t) {
        return jdbc.sql("""
                select id, professional_id, starts_at, ends_at, reason from blocked_dates
                 where establishment_id = :e and ends_at > now() - interval '1 day' order by starts_at""")
                .param("e", t.id()).query(BlockView.class).list();
    }

    public BlockView createBlock(Tenant t, BlockRequest r) {
        t.requireAdmin();
        if (!r.endsAt().isAfter(r.startsAt())) throw ApiException.badRequest("BLOCK_INVALID", "O fim deve ser depois do início.");
        UUID id = jdbc.sql("""
                insert into blocked_dates(establishment_id, professional_id, starts_at, ends_at, reason)
                values (:e, :p, :s, :en, :r) returning id""")
                .param("e", t.id()).param("p", r.professionalId(), java.sql.Types.OTHER)
                .param("s", r.startsAt()).param("en", r.endsAt()).param("r", Text.blankToNull(r.reason()))
                .query(UUID.class).single();
        return jdbc.sql("select id, professional_id, starts_at, ends_at, reason from blocked_dates where id=:id")
                .param("id", id).query(BlockView.class).single();
    }

    public void deleteBlock(Tenant t, UUID id) {
        t.requireAdmin();
        int n = jdbc.sql("delete from blocked_dates where id=:id and establishment_id=:e")
                .param("id", id).param("e", t.id()).update();
        if (n == 0) throw ApiException.notFound("Bloqueio não encontrado.");
    }
}
