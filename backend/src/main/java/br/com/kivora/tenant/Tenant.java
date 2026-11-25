package br.com.kivora.tenant;

import br.com.kivora.common.ApiException;
import java.time.ZoneId;
import java.util.UUID;

/** Estabelecimento já AUTORIZADO para o usuário logado. Só é criado por TenantResolver. */
public record Tenant(UUID id, UUID userId, String role, ZoneId zone) {
    public boolean isAdmin() { return "owner".equals(role) || "admin".equals(role); }
    public void requireAdmin() {
        if (!isAdmin()) throw ApiException.forbidden("FORBIDDEN", "Apenas administradores podem fazer isso.");
    }
}
