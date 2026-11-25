package br.com.kivora.config;

import org.springframework.boot.context.properties.ConfigurationProperties;
import org.springframework.boot.context.properties.bind.DefaultValue;

@ConfigurationProperties(prefix = "kivora")
public record AppProperties(
        String corsAllowedOrigins,
        String supabaseUrl,
        String jwtSecret,
        @DefaultValue("30") int minLeadMinutes,
        @DefaultValue("90") int maxAdvanceDays,
        @DefaultValue("30") int slotStepMinutes,
        @DefaultValue("pending") String publicBookingStatus,
        @DefaultValue("20") int publicRateLimitPerMinute) {}
