package br.com.kivora.common;

import java.text.Normalizer;
import java.util.Locale;

public final class Text {
    private Text() {}

    public static String slugify(String s) {
        String n = Normalizer.normalize(s == null ? "" : s, Normalizer.Form.NFD).replaceAll("\\p{M}+", "");
        n = n.toLowerCase(Locale.ROOT).replaceAll("[^a-z0-9]+", "-").replaceAll("(^-+|-+$)", "");
        if (n.length() > 60) n = n.substring(0, 60).replaceAll("-+$", "");
        return n;
    }
    public static String digits(String s) { return s == null ? null : s.replaceAll("\\D", ""); }
    /** Telefone BR: só dígitos, DDD (11-99) + 8 ou 9 dígitos. Aceita prefixo 55. */
    public static String phone(String raw) {
        if (raw == null) throw ApiException.badRequest("PHONE_INVALID", "Informe um telefone válido com DDD.");
        if (!raw.matches("[0-9()\\s+.-]*"))
            throw ApiException.badRequest("PHONE_INVALID", "O telefone deve conter apenas números.");
        String d = raw.replaceAll("\\D", "");
        if ((d.length() == 12 || d.length() == 13) && d.startsWith("55")) d = d.substring(2);
        if ((d.length() != 10 && d.length() != 11) || Integer.parseInt(d.substring(0, 2)) < 11
                || (d.length() == 11 && d.charAt(2) != '9'))
            throw ApiException.badRequest("PHONE_INVALID", "Informe um telefone válido com DDD.");
        return d;
    }
    /** Telefone opcional: vazio vira null. */
    public static String phoneOrNull(String raw) { return raw == null || raw.isBlank() ? null : phone(raw); }
    public static String blankToNull(String s) { return s == null || s.isBlank() ? null : s.trim(); }
}
