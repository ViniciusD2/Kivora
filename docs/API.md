# API da Kivora (contrato para o frontend)

Erros: `{ "status", "code", "message", "fields"? }`. Códigos úteis: `SLOT_TAKEN`/`SLOT_UNAVAILABLE`
(horário), `NO_ESTABLISHMENT`, `FORBIDDEN`, `VALIDATION`, `DUPLICATE`, `HAS_RELATIONS`, `RATE_LIMIT`.
Rotas autenticadas: `Authorization: Bearer <access_token do Supabase>`; opcional `X-Establishment-Id`.
Dinheiro em centavos. Datas/horas de agendamento em ISO-8601 com offset (ex.: `2026-11-10T08:00:00-03:00`).

## Conta
- `GET /api/me` · `GET /api/establishments/slug-available?slug=` · `POST /api/establishments`
## Admin (autenticado, escopo do estabelecimento do usuário)
- `GET|PUT /api/admin/establishment`
- `GET|PUT /api/admin/business-hours` (7 itens: weekday 0=dom..6=sáb, open, openTime, closeTime, breakStart, breakEnd)
- `GET|POST /api/admin/blocked-dates` · `DELETE /api/admin/blocked-dates/{id}` (professionalId nulo = todos)
- `GET|POST /api/admin/services` · `PUT|DELETE /api/admin/services/{id}` · `PATCH .../{id}/active`
- `GET|POST /api/admin/professionals` · `PUT|DELETE .../{id}` · `PATCH .../{id}/active`
  · `GET|PUT|DELETE .../{id}/hours` (sem linhas = herda o expediente do negócio)
- `GET|POST /api/admin/customers` (`?q=`) · `GET|PUT|DELETE /api/admin/customers/{id}` (GET traz histórico)
- `GET /api/admin/appointments?from=YYYY-MM-DD&to=YYYY-MM-DD[&professionalId&status&q]`
  · `POST` · `GET|PUT /{id}` · `PATCH /{id}/status` · `GET /availability?serviceId&professionalId&date`
- `GET /api/admin/dashboard`
## Público (sem login)
- `GET /api/public/establishments/{slug}`
- `GET /api/public/establishments/{slug}/availability?serviceId&date[&professionalId]`
- `POST /api/public/establishments/{slug}/appointments` → devolve `token`
- `GET /api/public/appointments/{token}` · `POST /api/public/appointments/{token}/cancel`
