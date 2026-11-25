package br.com.kivora.establishment;

import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;
import java.time.LocalTime;
import java.time.OffsetDateTime;
import java.util.List;
import java.util.UUID;

public final class Dtos {
    private Dtos() {}

    public record EstablishmentView(UUID id, String slug, String name, String category, String description,
                                    String address, String phone, String email, String logoUrl, String coverUrl,
                                    String timezone) {}

    public record MembershipView(UUID id, String slug, String name, String logoUrl, String role) {}

    public record MeView(UUID userId, String email, List<MembershipView> establishments) {}

    public record CreateEstablishmentRequest(
            @NotBlank @Size(min = 2, max = 120) String name,
            @Size(max = 60) String slug,
            @NotBlank @Size(max = 60) String category,
            @Size(max = 600) String description,
            @Size(max = 300) String address,
            @Size(max = 30) String phone,
            @Email @Size(max = 160) String email,
            @Size(max = 500) String logoUrl,
            @Size(max = 500) String coverUrl) {}

    public record UpdateEstablishmentRequest(
            @NotBlank @Size(min = 2, max = 120) String name,
            @Size(max = 60) String slug,
            @NotBlank @Size(max = 60) String category,
            @Size(max = 600) String description,
            @Size(max = 300) String address,
            @Size(max = 30) String phone,
            @Email @Size(max = 160) String email,
            @Size(max = 500) String logoUrl,
            @Size(max = 500) String coverUrl) {}

    /** Expediente de um dia. Serve para o estabelecimento e para o profissional (campo "open" = trabalha). */
    public record HoursDto(@NotNull @Min(0) @Max(6) Integer weekday, boolean open,
                           LocalTime openTime, LocalTime closeTime, LocalTime breakStart, LocalTime breakEnd) {}

    public record BlockView(UUID id, UUID professionalId, OffsetDateTime startsAt, OffsetDateTime endsAt, String reason) {}

    public record BlockRequest(UUID professionalId, @NotNull OffsetDateTime startsAt, @NotNull OffsetDateTime endsAt,
                               @Size(max = 200) String reason) {}

    public record SlugCheck(String slug, boolean available) {}
}
