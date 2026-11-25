package br.com.kivora.availability;

import java.time.Instant;
import java.time.LocalDate;
import java.time.LocalTime;
import java.time.ZoneId;
import java.util.ArrayList;
import java.util.List;

/**
 * Motor puro (sem Spring, sem banco) que decide quais horários podem ser reservados.
 * Regras: expediente do estabelecimento ∩ expediente do profissional, menos intervalos (pausas),
 * menos bloqueios (feriados/folgas) e menos agendamentos já ocupados. Intervalos são [início, fim):
 * um agendamento que termina às 10:00 não conflita com outro que começa às 10:00.
 */
public final class AvailabilityEngine {
    private AvailabilityEngine() {}

    public record Interval(Instant start, Instant end) {
        public Interval {
            if (!end.isAfter(start)) throw new IllegalArgumentException("fim deve ser depois do início");
        }
        public boolean overlaps(Interval o) { return start.isBefore(o.end) && o.start.isBefore(end); }
    }

    public record LocalRange(LocalTime start, LocalTime end) {}

    /** Expediente de um dia da semana, com pausa opcional. */
    public record DayHours(boolean open, LocalTime start, LocalTime end, LocalTime breakStart, LocalTime breakEnd) {
        public static DayHours closed() { return new DayHours(false, null, null, null, null); }
        public static DayHours of(LocalTime start, LocalTime end) { return new DayHours(true, start, end, null, null); }
        public static DayHours of(LocalTime start, LocalTime end, LocalTime bs, LocalTime be) {
            return new DayHours(true, start, end, bs, be);
        }

        public List<LocalRange> ranges() {
            List<LocalRange> out = new ArrayList<>();
            if (!open || start == null || end == null || !start.isBefore(end)) return out;
            if (breakStart == null || breakEnd == null) { out.add(new LocalRange(start, end)); return out; }
            LocalTime firstEnd = breakStart.isBefore(end) ? breakStart : end;
            if (start.isBefore(firstEnd)) out.add(new LocalRange(start, firstEnd));
            LocalTime secondStart = breakEnd.isAfter(start) ? breakEnd : start;
            if (secondStart.isBefore(end)) out.add(new LocalRange(secondStart, end));
            return out;
        }
    }

    /**
     * @param professional expediente do profissional naquele dia; null = herda o do estabelecimento
     * @param blocks       bloqueios que valem para este profissional (já filtrados)
     * @param busy         agendamentos ativos deste profissional (já sem o que está sendo editado)
     * @param earliest     instante mínimo para começar (antecedência mínima); null = sem limite
     */
    public record Input(ZoneId zone, LocalDate date, DayHours business, DayHours professional,
                        List<Interval> blocks, List<Interval> busy,
                        int durationMinutes, int stepMinutes, Instant earliest) {}

    public static List<LocalRange> windows(DayHours business, DayHours professional) {
        List<LocalRange> b = business.ranges();
        if (professional == null) return b;
        List<LocalRange> p = professional.ranges();
        List<LocalRange> out = new ArrayList<>();
        for (LocalRange x : b) for (LocalRange y : p) {
            LocalTime s = x.start().isAfter(y.start()) ? x.start() : y.start();
            LocalTime e = x.end().isBefore(y.end()) ? x.end() : y.end();
            if (s.isBefore(e)) out.add(new LocalRange(s, e));
        }
        out.sort((l, r) -> l.start().compareTo(r.start()));
        return out;
    }

    /** Minutos de trabalho possíveis no dia (usado na taxa de ocupação). */
    public static int capacityMinutes(DayHours business, DayHours professional) {
        int total = 0;
        for (LocalRange r : windows(business, professional))
            total += (r.end().toSecondOfDay() - r.start().toSecondOfDay()) / 60;
        return total;
    }

    /** Horários de início oferecidos ao cliente (na grade de {@code stepMinutes}). */
    public static List<Instant> slots(Input in) {
        List<Instant> out = new ArrayList<>();
        if (in.durationMinutes() <= 0 || in.stepMinutes() <= 0) return out;
        for (LocalRange w : windows(in.business(), in.professional())) {
            int s = w.start().toSecondOfDay() / 60, e = w.end().toSecondOfDay() / 60;
            for (int m = s; m + in.durationMinutes() <= e; m += in.stepMinutes()) {
                Instant start = in.date().atTime(LocalTime.of(m / 60, m % 60)).atZone(in.zone()).toInstant();
                if (free(in, start)) out.add(start);
            }
        }
        return out;
    }

    /** Verifica se um início específico cabe (sem exigir grade). Usado pela agenda interna. */
    public static boolean isBookable(Input in, Instant start) {
        if (in.durationMinutes() <= 0) return false;
        Instant end = start.plusSeconds(in.durationMinutes() * 60L);
        boolean inside = false;
        for (LocalRange w : windows(in.business(), in.professional())) {
            Instant ws = in.date().atTime(w.start()).atZone(in.zone()).toInstant();
            Instant we = in.date().atTime(w.end()).atZone(in.zone()).toInstant();
            if (!start.isBefore(ws) && !end.isAfter(we)) { inside = true; break; }
        }
        return inside && free(in, start);
    }

    private static boolean free(Input in, Instant start) {
        if (in.earliest() != null && start.isBefore(in.earliest())) return false;
        Interval cand = new Interval(start, start.plusSeconds(in.durationMinutes() * 60L));
        for (Interval b : in.blocks()) if (cand.overlaps(b)) return false;
        for (Interval b : in.busy()) if (cand.overlaps(b)) return false;
        return true;
    }
}
