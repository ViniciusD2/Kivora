package br.com.kivora.booking;

import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;
import java.time.OffsetDateTime;
import java.util.List;
import java.util.UUID;

public final class BookingDtos {
    private BookingDtos() {}

    public record AppointmentView(UUID id, OffsetDateTime startsAt, OffsetDateTime endsAt, String status, int priceCents,
                                  String notes, String source, UUID customerId, String customerName, String customerPhone,
                                  UUID serviceId, String serviceName, UUID professionalId, String professionalName) {}

    /** Agendamento criado pela equipe. Informe customerId OU (customerName + customerPhone). */
    public record AdminCreateRequest(UUID customerId, @Size(max = 120) String customerName, @Size(max = 30) String customerPhone,
                                     @Email String customerEmail, @NotNull UUID serviceId, @NotNull UUID professionalId,
                                     @NotNull OffsetDateTime startsAt, @Size(max = 1000) String notes, String status) {}

    public record AdminUpdateRequest(@NotNull UUID serviceId, @NotNull UUID professionalId, @NotNull OffsetDateTime startsAt,
                                     @Size(max = 1000) String notes) {}

    public record StatusRequest(@NotBlank String status) {}

    public record PublicBookingRequest(@NotNull UUID serviceId, UUID professionalId, @NotNull OffsetDateTime startsAt,
                                       @NotBlank @Size(min = 2, max = 120) String customerName,
                                       @NotBlank @Size(max = 30) String customerPhone,
                                       @Email @Size(max = 160) String customerEmail) {}

    public record Slot(OffsetDateTime startsAt, String time, List<UUID> professionalIds) {}

    public record Created(UUID id, UUID publicToken) {}

    public record PublicBookingView(UUID token, String establishmentName, String establishmentSlug, String serviceName,
                                    String professionalName, OffsetDateTime startsAt, OffsetDateTime endsAt,
                                    int priceCents, String status) {}

    public record PublicService(UUID id, String name, String description, int priceCents, int durationMinutes, String imageUrl) {}
    public record PublicProfessional(UUID id, String name, String specialty, String photoUrl, List<UUID> serviceIds) {}
    public record PublicEstablishment(String slug, String name, String category, String description, String address,
                                      String phone, String logoUrl, String coverUrl, String timezone,
                                      List<PublicService> services, List<PublicProfessional> professionals) {}
}
