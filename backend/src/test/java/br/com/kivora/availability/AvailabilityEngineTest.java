package br.com.kivora.availability;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertTrue;

import br.com.kivora.availability.AvailabilityEngine.DayHours;
import br.com.kivora.availability.AvailabilityEngine.Input;
import br.com.kivora.availability.AvailabilityEngine.Interval;
import java.time.Instant;
import java.time.LocalDate;
import java.time.LocalTime;
import java.time.ZoneId;
import java.util.List;
import org.junit.jupiter.api.Test;

class AvailabilityEngineTest {
    static final ZoneId BELEM = ZoneId.of("America/Belem");          // UTC-3, sem horário de verão
    static final LocalDate DAY = LocalDate.of(2026, 11, 10);
    static final DayHours BIZ = DayHours.of(LocalTime.of(8, 0), LocalTime.of(18, 0));

    static Instant at(String hhmm) { return DAY.atTime(LocalTime.parse(hhmm)).atZone(BELEM).toInstant(); }
    static Interval iv(String a, String b) { return new Interval(at(a), at(b)); }
    static Input in(DayHours biz, DayHours pro, List<Interval> blocks, List<Interval> busy, int dur, Instant earliest) {
        return new Input(BELEM, DAY, biz, pro, blocks, busy, dur, 30, earliest);
    }

    @Test void diaNormalGera20SlotsDe30Min() {
        var s = AvailabilityEngine.slots(in(BIZ, null, List.of(), List.of(), 30, null));
        assertEquals(20, s.size());
        assertEquals(at("08:00"), s.get(0));
        assertEquals(at("17:30"), s.get(19));
    }
    @Test void diaFechadoNaoTemSlots() {
        assertTrue(AvailabilityEngine.slots(in(DayHours.closed(), null, List.of(), List.of(), 30, null)).isEmpty());
    }
    @Test void pausaRemoveSlotsQueInvademOIntervalo() {
        var biz = DayHours.of(LocalTime.of(8, 0), LocalTime.of(18, 0), LocalTime.of(12, 0), LocalTime.of(13, 0));
        var s = AvailabilityEngine.slots(in(biz, null, List.of(), List.of(), 60, null));
        assertFalse(s.contains(at("11:30")));   // 11:30-12:30 invade a pausa
        assertFalse(s.contains(at("12:00")));
        assertTrue(s.contains(at("11:00")));    // 11:00-12:00 encosta na pausa: ok
        assertTrue(s.contains(at("13:00")));
    }
    @Test void expedienteDoProfissionalRestringeOdoEstabelecimento() {
        var pro = DayHours.of(LocalTime.of(9, 0), LocalTime.of(17, 0));
        var s = AvailabilityEngine.slots(in(BIZ, pro, List.of(), List.of(), 30, null));
        assertEquals(at("09:00"), s.get(0));
        assertEquals(at("16:30"), s.get(s.size() - 1));
        assertEquals(16, s.size());
    }
    @Test void profissionalDeFolgaNaoTemSlots() {
        assertTrue(AvailabilityEngine.slots(in(BIZ, DayHours.closed(), List.of(), List.of(), 30, null)).isEmpty());
    }
    @Test void profissionalNaoAmpliaExpedienteDoEstabelecimento() {
        var pro = DayHours.of(LocalTime.of(6, 0), LocalTime.of(20, 0));
        var s = AvailabilityEngine.slots(in(BIZ, pro, List.of(), List.of(), 30, null));
        assertEquals(at("08:00"), s.get(0));
        assertEquals(20, s.size());
    }
    @Test void agendamentoExistenteBloqueiaSobreposicaoMasPermiteEncostar() {
        var s = AvailabilityEngine.slots(in(BIZ, null, List.of(), List.of(iv("10:00", "11:00")), 30, null));
        assertFalse(s.contains(at("10:00")));
        assertFalse(s.contains(at("10:30")));
        assertTrue(s.contains(at("09:30")));    // termina 10:00, encosta
        assertTrue(s.contains(at("11:00")));    // começa quando o outro termina
    }
    @Test void servicoLongoNaoPodeInvadirOcupado() {
        var s = AvailabilityEngine.slots(in(BIZ, null, List.of(), List.of(iv("10:00", "11:00")), 120, null));
        assertFalse(s.contains(at("09:00")));   // 09:00-11:00 sobrepõe
        assertTrue(s.contains(at("08:00")));    // 08:00-10:00 encosta
    }
    @Test void bloqueioFeriadoEFolgaRemovemSlots() {
        var s = AvailabilityEngine.slots(in(BIZ, null, List.of(iv("14:00", "16:00")), List.of(), 30, null));
        assertFalse(s.contains(at("14:00")));
        assertFalse(s.contains(at("15:30")));
        assertTrue(s.contains(at("16:00")));
    }
    @Test void antecedenciaMinimaDescartaHorariosPassados() {
        var s = AvailabilityEngine.slots(in(BIZ, null, List.of(), List.of(), 30, at("10:10")));
        assertEquals(at("10:30"), s.get(0));
    }
    @Test void servicoMaiorQueOExpedienteNaoGeraSlots() {
        assertTrue(AvailabilityEngine.slots(in(BIZ, null, List.of(), List.of(), 11 * 60, null)).isEmpty());
    }
    @Test void isBookableNaoExigeGradeMasExigeExpediente() {
        var input = in(BIZ, null, List.of(), List.of(), 30, null);
        assertTrue(AvailabilityEngine.isBookable(input, at("08:10")));
        assertFalse(AvailabilityEngine.isBookable(input, at("17:45")));  // termina 18:15, passa do fechamento
        assertFalse(AvailabilityEngine.isBookable(input, at("07:30")));  // antes de abrir
    }
    @Test void isBookableRespeitaPausaEOcupado() {
        var biz = DayHours.of(LocalTime.of(8, 0), LocalTime.of(18, 0), LocalTime.of(12, 0), LocalTime.of(13, 0));
        var input = in(biz, null, List.of(), List.of(iv("09:00", "10:00")), 30, null);
        assertFalse(AvailabilityEngine.isBookable(input, at("11:45")));  // invade pausa
        assertFalse(AvailabilityEngine.isBookable(input, at("09:30")));  // ocupado
        assertTrue(AvailabilityEngine.isBookable(input, at("10:00")));
    }
    @Test void capacidadeSomaJanelasSemPausa() {
        var biz = DayHours.of(LocalTime.of(8, 0), LocalTime.of(18, 0), LocalTime.of(12, 0), LocalTime.of(13, 0));
        assertEquals(9 * 60, AvailabilityEngine.capacityMinutes(biz, null));
        assertEquals(0, AvailabilityEngine.capacityMinutes(DayHours.closed(), null));
    }
    @Test void fusoHorarioConverteCorretamente() {
        // 08:00 em Belém (UTC-3) = 11:00 UTC
        assertEquals(Instant.parse("2026-11-10T11:00:00Z"), at("08:00"));
    }
}
