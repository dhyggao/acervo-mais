# Pontos para revisar com a professora

Anotações da revisão do dia 23/09/2026, para levar à orientação. Cada item diz
o que está pendente, por que ficou assim e qual é a decisão a tomar.

---

## 1. O que precisa ser preenchido no artigo

O arquivo `Acervo-Mais-Artigo.docx` está pronto no formato do modelo, mas tem
campos entre colchetes que só você pode preencher. No Word, use **Ctrl+L** e
procure por `[` para achar todos:

- [ ] `[NOME DO ACADÊMICO]` — a capa dos slides traz os dois nomes do grupo:
      José Lima da Mota Neto e Rodrigo Miranda Braga. **Perguntar à professora**
      se a entrega é individual ou em grupo, porque o modelo do CIESA prevê um
      autor só.
- [ ] `[E-MAIL INSTITUCIONAL]` na nota de rodapé número 1.
- [ ] `[NOME DO TUTOR EXTERNO]` e a nota de rodapé número 2.
- [ ] `[DD/MM/AAAA]` da entrega, logo abaixo do nome da instituição.
- [ ] `[DD MMM. AAAA]` nas quatro datas de acesso das referências.

---

## 2. Referências: o que existe e o que pode faltar

A fundamentação teórica se apoia apenas em fontes verificáveis:

- Lei nº 13.709/2018 (LGPD)
- WCAG 2.2, do W3C
- Documentação oficial do Node.js e do MariaDB
- Fontes primárias do projeto: a entrevista com a bibliotecária e os 33
  relatórios do acervo

Nenhum autor, ano ou número de página foi inventado.

**Perguntar à professora:** a disciplina exige autores de livros da bibliografia
na fundamentação teórica? Se exigir, os pontos onde eles entram são:

- **2.1** catálogo em linha e recuperação da informação — caberia um autor de
  Biblioteconomia ou de Ciência da Informação
- **2.2** acessibilidade digital — além da WCAG, caberia um autor brasileiro da
  área
- **2.3** LGPD — caberia um comentarista da lei

---

## 3. Formatação a conferir no Word

- [ ] **Contagem de páginas.** O modelo pede de 10 a 15 páginas sem anexos. A
      estimativa é de cerca de 12 páginas, com as três figuras, mas quem conta
      de verdade é o Word.
- [ ] **Resumo.** Tem 224 palavras, dentro do limite de 100 a 250 do modelo.
- [ ] Conferir se a professora quer **sumário**, que o modelo não mostra, e se
      aceita as **figuras** no corpo do texto ou prefere em apêndice.

---

## 4. Uma frase na tela de login que promete o que o sistema não faz

A tela de entrada traz, abaixo do botão: *"Alunos: use o RA e senha do Portal
TOTVS"*. Essa frase veio do desenho aprovado pelo grupo, mas **o Acervo+ não
conversa com o Portal TOTVS**: a senha que vale é a criada na aba "Criar conta".
Quem seguir a instrução não consegue entrar.

Está marcada com um comentário no código, em `publico/login.html`. Três saídas:

1. trocar por "Ainda não tem conta? Criar conta de aluno";
2. remover a frase;
3. manter e assumir como proposta de integração futura, explicando isso na
   apresentação.

**Levar para a professora decidir**, porque afeta o que a banca vai ver na tela.

---

## 5. Limites do sistema que aparecem no artigo e na apresentação

Estes três não dependem de programação, e sim de dados que a instituição tem:

- **Disponibilidade real para empréstimo.** Os relatórios informam quais
  exemplares existem, não quais estão emprestados. O sistema registra a intenção
  de reserva e entrega um protocolo, sem prometer disponibilidade. Para mudar
  isso, é preciso o relatório de circulação da biblioteca.
- **Bibliografia por disciplina.** Não consta dos relatórios. O filtro por curso
  usa um agrupamento de áreas proposto pelo projeto, declarado na tela como
  provisório, a validar com as coordenações.
- **Infraestrutura.** O sistema está hospedado em plano gratuito, em
  <https://acervo-ciesa.onrender.com> (Render, com o banco no Neon), e abre sem
  o computador da equipe. Ainda não é implantação do CIESA: a operação
  institucional exigiria domínio próprio, plano que não durma sem acessos,
  cópia de segurança periódica e um responsável pela manutenção.

---

## 6. Proteção de dados: o que já foi feito

Vale mencionar na apresentação, porque é pergunta provável da banca:

- Senhas gravadas apenas como resumo criptográfico (bcrypt), nunca em texto.
- CPF mascarado nas telas de gestão; completo apenas no arquivo de conferência
  de uso interno do setor.
- Relatórios de busca sempre agregados, nunca por aluno identificado.
- A cópia do banco **saiu do repositório Git** e viaja na pasta `backups/`,
  porque continha a tabela de usuários, as reservas e as sessões de login.
- Limite de cinco tentativas de acesso por identificador.

---

## 7. Pendências técnicas, fora do texto

- [x] **Publicar o repositório no GitHub**: está em
      <https://github.com/dhyggao/acervo-mais>. Para o professor abrir o link,
      a visibilidade precisa estar como *Public*.
- [x] **Hospedar o sistema**: no ar em <https://acervo-ciesa.onrender.com>,
      para os testes e a avaliação sem depender do computador da equipe.
- [ ] **O manual técnico** (`Acervo-Mais-Documentacao.docx`) ainda descreve a
      tela de login antiga. Ele não faz parte da entrega no formato do modelo,
      mas, se for anexado, precisa ser regerado.
- [ ] **Testar o acesso pelo celular** na rede do CIESA antes do dia, conforme a
      seção "Acesso pelo celular" do `LEVAR-PARA-O-NOTEBOOK.md`. Se a rede
      isolar os aparelhos, o plano B é o ponto de acesso do celular.

---

## 8. Perguntas prontas para a orientação

1. A entrega é individual ou em grupo? O modelo prevê um autor.
2. A fundamentação teórica pode se apoiar em normas e documentação técnica, ou
   precisa de autores de livros?
3. As figuras podem ficar no corpo do texto?
4. O manual técnico entra como anexo, ou só o artigo?
5. A demonstração ao vivo entra na avaliação, ou bastam as telas no documento?
