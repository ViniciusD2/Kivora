package br.com.kivora.catalog;

import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;
import java.util.List;
import java.util.UUID;

public final class CatalogDtos {
    private CatalogDtos() {}

    public record ServiceView(UUID id, String name, String description, int priceCents, int durationMinutes,
                              String imageUrl, boolean active) {}

    public record ServiceRequest(@NotBlank @Size(min = 2, max = 120) String name,
                                 @Size(max = 500) String description,
                                 @NotNull @Min(0) Integer priceCents,
                                 @NotNull @Min(5) @Max(720) Integer durationMinutes,
                                 @Size(max = 500) String imageUrl, Boolean active) {}

    public record ActiveRequest(@NotNull Boolean active) {}

    public record ProfessionalView(UUID id, String name, String specialty, String phone, String email,
                                   String photoUrl, boolean active, List<UUID> serviceIds) {}

    public record ProfessionalRow(UUID id, String name, String specialty, String phone, String email,
                                  String photoUrl, boolean active) {}

    public record ProfessionalRequest(@NotBlank @Size(min = 2, max = 120) String name,
                                      @Size(max = 120) String specialty, @Size(max = 30) String phone,
                                      @Email @Size(max = 160) String email, @Size(max = 500) String photoUrl,
                                      Boolean active, List<UUID> serviceIds) {}
}
