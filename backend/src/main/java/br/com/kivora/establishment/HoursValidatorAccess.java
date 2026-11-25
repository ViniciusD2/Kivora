package br.com.kivora.establishment;

import br.com.kivora.establishment.Dtos.HoursDto;
import java.util.List;

/** Ponte pública para a validação de expediente, reutilizada pelo módulo de profissionais. */
public final class HoursValidatorAccess {
    private HoursValidatorAccess() {}
    public static void validate(List<HoursDto> hours) { HoursValidator.validate(hours); }
}
