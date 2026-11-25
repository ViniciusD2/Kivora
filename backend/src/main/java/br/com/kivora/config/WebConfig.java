package br.com.kivora.config;

import br.com.kivora.common.ApiException;
import br.com.kivora.tenant.Tenant;
import br.com.kivora.tenant.TenantResolver;
import java.util.List;
import java.util.UUID;
import org.springframework.core.MethodParameter;
import org.springframework.context.annotation.Configuration;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.web.bind.support.WebDataBinderFactory;
import org.springframework.web.context.request.NativeWebRequest;
import org.springframework.web.method.support.HandlerMethodArgumentResolver;
import org.springframework.web.method.support.ModelAndViewContainer;
import org.springframework.web.servlet.config.annotation.WebMvcConfigurer;

/** Permite que os controllers recebam um parâmetro "Tenant tenant" já autorizado. */
@Configuration
public class WebConfig implements WebMvcConfigurer {
    private final TenantResolver tenants;

    public WebConfig(TenantResolver tenants) { this.tenants = tenants; }

    @Override
    public void addArgumentResolvers(List<HandlerMethodArgumentResolver> resolvers) {
        resolvers.add(new HandlerMethodArgumentResolver() {
            @Override public boolean supportsParameter(MethodParameter p) { return Tenant.class.equals(p.getParameterType()); }

            @Override
            public Object resolveArgument(MethodParameter p, ModelAndViewContainer m, NativeWebRequest req, WebDataBinderFactory b) {
                Authentication auth = SecurityContextHolder.getContext().getAuthentication();
                if (auth == null || !(auth.getPrincipal() instanceof Jwt jwt))
                    throw ApiException.forbidden("UNAUTHENTICATED", "Autenticação necessária.");
                String header = req.getHeader("X-Establishment-Id");
                UUID requested = null;
                if (header != null && !header.isBlank()) {
                    try { requested = UUID.fromString(header.trim()); }
                    catch (IllegalArgumentException e) { throw ApiException.badRequest("BAD_ESTABLISHMENT_ID", "X-Establishment-Id inválido."); }
                }
                return tenants.resolve(jwt, requested);
            }
        });
    }
}
