# Checklist de testes manuais (marque conforme executar)

Estes testes precisam do sistema rodando de verdade (Supabase + backend + frontend).
Nenhum deles foi executado pelo desenvolvedor do código: dependem das suas contas.

- [ ] 1. Criar conta (/cadastro) e confirmar e-mail, se exigido
- [ ] 2. Entrar; marcar/desmarcar "Lembrar de mim"; sair
- [ ] 3. Recuperar senha pelo e-mail
- [ ] 4. Cadastrar o negócio (slug disponível/indisponível)
- [ ] 5. Cadastrar 3 serviços; ativar/desativar; editar; tentar excluir
- [ ] 6. Cadastrar 2 profissionais com serviços diferentes; um com horário individual
- [ ] 7. Configurar horários (com intervalo de almoço) e criar um feriado
- [ ] 8. Abrir a página pública em janela anônima
- [ ] 9. Agendar escolhendo profissional; depois "qualquer profissional"
- [ ] 10. Confirmar que o horário reservado sumiu da lista e que o do feriado/almoço não aparece
- [ ] 11. O agendamento aparece na Agenda (dia, semana, mês) e no Dashboard
- [ ] 12. Atualizar a página (F5) e sair/entrar: dados continuam
- [ ] 13. Abrir em outro computador/celular: mesmos dados
- [ ] 14. Dois navegadores reservando o MESMO horário quase juntos: só um consegue
- [ ] 15. Criar 2ª conta com outro negócio: não enxerga dados do primeiro
- [ ] 16. Cancelar pelo link do cliente e pela agenda; o horário volta a ficar livre
- [ ] 17. Celular: menu, agenda, wizard e formulários usáveis
