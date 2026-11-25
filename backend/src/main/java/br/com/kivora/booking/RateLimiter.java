package br.com.kivora.booking;

import br.com.kivora.common.ApiException;
import br.com.kivora.config.AppProperties;
import jakarta.servlet.http.HttpServletRequest;
import java.util.concurrent.ConcurrentHashMap;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Component;

/**
 * Limite simples por IP (janela de 1 minuto, em memória) para os endpoints públicos que gravam dados.
 * Limitação conhecida: cada instância do Cloud Run tem o seu contador. Para proteção forte,
 * use Cloud Armor / API Gateway na frente.
 */
@Component
public class RateLimiter {
    private record Window(long minute, int count) {}
    private final ConcurrentHashMap<String, Window> windows = new ConcurrentHashMap<>();
    private final int limit;

    public RateLimiter(AppProperties props) { this.limit = props.publicRateLimitPerMinute(); }

    public void check(HttpServletRequest req) {
        String fwd = req.getHeader("X-Forwarded-For");
        String ip = fwd != null && !fwd.isBlank() ? fwd.split(",")[0].trim() : req.getRemoteAddr();
        long minute = System.currentTimeMillis() / 60_000;
        if (windows.size() > 10_000) windows.entrySet().removeIf(e -> e.getValue().minute() < minute);
        Window w = windows.merge(ip, new Window(minute, 1), (old, neu) -> old.minute() == minute ? new Window(minute, old.count() + 1) : neu);
        if (w.count() > limit)
            throw new ApiException(HttpStatus.TOO_MANY_REQUESTS, "RATE_LIMIT", "Muitas tentativas. Aguarde um minuto e tente novamente.");
    }
}
