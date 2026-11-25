package br.com.kivora.tenant;

import br.com.kivora.common.ApiException;
import java.time.ZoneId;
import java.util.List;
import java.util.UUID;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.stereotype.Component;
import org.springframework.jdbc.core.simple.JdbcClient;

/**
 * PONTO CENTRAL DO ISOLAMENTO ENTRE ESTABELECIMENTOS.
 * O estabelecimento só é aceito se existir uma linha em establishment_members ligando o
 * usuário do JWT (já validado) a ele. O header X-Establishment-Id é apenas uma "escolha"
 * entre os estabelecimentos do usuário, nunca uma fonte de autoridade.
 */
@Component
public class TenantResolver {
    private record Row(UUID establishmentId, String role, String timezone) {}
    private final JdbcClient jdbc;

    public TenantResolver(JdbcClient jdbc) { this.jdbc = jdbc; }

    public Tenant resolve(Jwt jwt, UUID requested) {
        UUID userId = UUID.fromString(jwt.getSubject());
        List<Row> rows = jdbc.sql("""
                select m.establishment_id, m.role, e.timezone
                  from establishment_members m join establishments e on e.id = m.establishment_id
                 where m.user_id = :u order by e.created_at""")
                .param("u", userId).query(Row.class).list();
        if (rows.isEmpty())
            throw ApiException.forbidden("NO_ESTABLISHMENT", "Você ainda não possui um estabelecimento. Cadastre o seu negócio.");
        Row chosen;
        if (requested != null) {
            chosen = rows.stream().filter(r -> r.establishmentId().equals(requested)).findFirst()
                    .orElseThrow(() -> ApiException.forbidden("FORBIDDEN", "Você não tem acesso a este estabelecimento."));
        } else if (rows.size() == 1) {
            chosen = rows.get(0);
        } else {
            throw ApiException.badRequest("ESTABLISHMENT_REQUIRED", "Informe o estabelecimento (header X-Establishment-Id).");
        }
        return new Tenant(chosen.establishmentId(), userId, chosen.role(), ZoneId.of(chosen.timezone()));
    }
}
