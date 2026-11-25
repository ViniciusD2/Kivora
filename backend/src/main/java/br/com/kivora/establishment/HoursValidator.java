package br.com.kivora.establishment;

import br.com.kivora.common.ApiException;
import br.com.kivora.establishment.Dtos.HoursDto;
import java.util.HashSet;
import java.util.List;
import java.util.Set;

final class HoursValidator {
    private HoursValidator() {}

    static void validate(List<HoursDto> hours) {
        Set<Integer> seen = new HashSet<>();
        for (HoursDto h : hours) {
            if (h.weekday() == null || h.weekday() < 0 || h.weekday() > 6)
                throw ApiException.badRequest("HOURS_INVALID", "Dia da semana inválido.");
            if (!seen.add(h.weekday())) throw ApiException.badRequest("HOURS_INVALID", "Dia da semana repetido.");
            if (h.open()) {
                if (h.openTime() == null || h.closeTime() == null || !h.openTime().isBefore(h.closeTime()))
                    throw ApiException.badRequest("HOURS_INVALID", "A abertura deve ser anterior ao fechamento.");
            }
            boolean hasBreak = h.breakStart() != null || h.breakEnd() != null;
            if (hasBreak) {
                if (h.breakStart() == null || h.breakEnd() == null || !h.breakStart().isBefore(h.breakEnd()))
                    throw ApiException.badRequest("HOURS_INVALID", "Intervalo inválido: início deve ser anterior ao fim.");
                if (h.open() && (h.breakStart().isBefore(h.openTime()) || h.breakEnd().isAfter(h.closeTime())))
                    throw ApiException.badRequest("HOURS_INVALID", "O intervalo deve estar dentro do expediente.");
            }
        }
    }
}
