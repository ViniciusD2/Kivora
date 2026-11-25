package br.com.kivora.establishment;

import br.com.kivora.establishment.Dtos.*;
import br.com.kivora.tenant.Tenant;
import jakarta.validation.Valid;
import java.util.List;
import java.util.UUID;
import org.springframework.http.HttpStatus;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api")
public class EstablishmentController {
    private final EstablishmentService service;

    public EstablishmentController(EstablishmentService service) { this.service = service; }

    @GetMapping("/me")
    MeView me(@AuthenticationPrincipal Jwt jwt) { return service.me(jwt); }

    @GetMapping("/establishments/slug-available")
    SlugCheck slug(@RequestParam String slug) { return service.slugAvailable(slug); }

    @PostMapping("/establishments") @ResponseStatus(HttpStatus.CREATED)
    EstablishmentView create(@AuthenticationPrincipal Jwt jwt, @Valid @RequestBody CreateEstablishmentRequest r) {
        return service.create(jwt, r);
    }

    @GetMapping("/admin/establishment")
    EstablishmentView get(Tenant t) { return service.get(t.id()); }

    @PutMapping("/admin/establishment")
    EstablishmentView update(Tenant t, @Valid @RequestBody UpdateEstablishmentRequest r) { return service.update(t, r); }

    @GetMapping("/admin/business-hours")
    List<HoursDto> hours(Tenant t) { return service.businessHours(t); }

    @PutMapping("/admin/business-hours")
    List<HoursDto> saveHours(Tenant t, @Valid @RequestBody List<@Valid HoursDto> hours) { return service.saveBusinessHours(t, hours); }

    @GetMapping("/admin/blocked-dates")
    List<BlockView> blocks(Tenant t) { return service.blocks(t); }

    @PostMapping("/admin/blocked-dates") @ResponseStatus(HttpStatus.CREATED)
    BlockView createBlock(Tenant t, @Valid @RequestBody BlockRequest r) { return service.createBlock(t, r); }

    @DeleteMapping("/admin/blocked-dates/{id}") @ResponseStatus(HttpStatus.NO_CONTENT)
    void deleteBlock(Tenant t, @PathVariable UUID id) { service.deleteBlock(t, id); }
}
