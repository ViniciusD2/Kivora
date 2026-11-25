package br.com.kivora.common;

import java.util.LinkedHashMap;
import java.util.Map;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.http.converter.HttpMessageNotReadableException;
import org.springframework.web.bind.MethodArgumentNotValidException;
import org.springframework.web.bind.MissingServletRequestParameterException;
import org.springframework.web.bind.annotation.ExceptionHandler;
import org.springframework.web.bind.annotation.RestControllerAdvice;
import org.springframework.web.method.annotation.MethodArgumentTypeMismatchException;

/** Tratamento centralizado de erros: todo erro da API tem o mesmo formato JSON. */
@RestControllerAdvice
public class GlobalExceptionHandler {
    private static final Logger log = LoggerFactory.getLogger(GlobalExceptionHandler.class);

    public record ApiError(int status, String code, String message, Map<String, String> fields) {}

    private ResponseEntity<ApiError> build(HttpStatus s, String code, String msg, Map<String, String> fields) {
        return ResponseEntity.status(s).body(new ApiError(s.value(), code, msg, fields));
    }

    @ExceptionHandler(ApiException.class)
    ResponseEntity<ApiError> api(ApiException e) { return build(e.status(), e.code(), e.getMessage(), null); }

    @ExceptionHandler(MethodArgumentNotValidException.class)
    ResponseEntity<ApiError> validation(MethodArgumentNotValidException e) {
        Map<String, String> fields = new LinkedHashMap<>();
        e.getBindingResult().getFieldErrors().forEach(f -> fields.putIfAbsent(f.getField(), f.getDefaultMessage()));
        return build(HttpStatus.BAD_REQUEST, "VALIDATION", "Dados inválidos. Revise os campos.", fields);
    }

    @ExceptionHandler({HttpMessageNotReadableException.class, MethodArgumentTypeMismatchException.class,
            MissingServletRequestParameterException.class})
    ResponseEntity<ApiError> badInput(Exception e) {
        return build(HttpStatus.BAD_REQUEST, "BAD_REQUEST", "Requisição inválida.", null);
    }

    @ExceptionHandler(DataIntegrityViolationException.class)
    ResponseEntity<ApiError> integrity(DataIntegrityViolationException e) {
        String state = SqlErrors.state(e);
        if (SqlErrors.EXCLUSION_VIOLATION.equals(state))
            return build(HttpStatus.CONFLICT, "SLOT_TAKEN", "Esse horário acabou de ser reservado. Escolha outro.", null);
        if (SqlErrors.UNIQUE_VIOLATION.equals(state))
            return build(HttpStatus.CONFLICT, "DUPLICATE", "Já existe um registro com esses dados.", null);
        if (SqlErrors.FK_VIOLATION.equals(state))
            return build(HttpStatus.CONFLICT, "HAS_RELATIONS", "Não é possível concluir: existem registros vinculados (ex.: agendamentos). Considere desativar.", null);
        log.warn("Violação de integridade: {}", e.getMostSpecificCause().getMessage());
        return build(HttpStatus.BAD_REQUEST, "INVALID_DATA", "Os dados enviados violam uma regra do sistema.", null);
    }

    @ExceptionHandler(Exception.class)
    ResponseEntity<ApiError> unexpected(Exception e) {
        log.error("Erro inesperado", e);   // detalhes só no log, nunca na resposta
        return build(HttpStatus.INTERNAL_SERVER_ERROR, "INTERNAL", "Erro interno. Tente novamente em instantes.", null);
    }
}
