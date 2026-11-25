package br.com.kivora.common;

import java.sql.SQLException;

public final class SqlErrors {
    private SqlErrors() {}
    public static final String EXCLUSION_VIOLATION = "23P01";
    public static final String UNIQUE_VIOLATION = "23505";
    public static final String FK_VIOLATION = "23503";

    /** Percorre a cadeia de causas e devolve o SQLSTATE do PostgreSQL, se houver. */
    public static String state(Throwable t) {
        while (t != null) {
            if (t instanceof SQLException s && s.getSQLState() != null) return s.getSQLState();
            t = t.getCause();
        }
        return null;
    }
}
