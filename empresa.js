// Funcionários com nome gerado aleatoriamente apenas para demonstração, mostrando uma matrícula, nome, cargo e turno
const EQUIPE = {
  Recife: [
    ["RN1001", "Marina Alves", "Gerente", "Manhã"],
    ["RN1002", "Caio Ferreira", "Atendente", "Tarde"],
    ["RN1003", "Lúcia Barros", "Cozinheira", "Manhã"],
    ["RN1004", "Davi Moura", "Caixa", "Noite"],
  ],
  Salvador: [
    ["RN2001", "Joana Santos", "Gerente", "Manhã"],
    ["RN2002", "Pedro Nunes", "Atendente", "Noite"],
    ["RN2003", "Rita Conceição", "Cozinheira", "Tarde"],
    ["RN2004", "Igor Reis", "Caixa", "Tarde"],
  ],
  Fortaleza: [
    ["RN3001", "Francisco Lima", "Gerente", "Manhã"],
    ["RN3002", "Bruna Sousa", "Atendente", "Tarde"],
    ["RN3003", "Antônio Rocha", "Cozinheiro", "Noite"],
    ["RN3004", "Sara Holanda", "Caixa", "Manhã"],
  ],
};

const CUSTO = 0.30; // supondo que os insumos custam 30% da receita líquida
const FORMAS = ["Pix", "Cartão", "Dinheiro no caixa"];
const CANAIS = { web: "Web", app: "App", totem: "Totem", balcao: "Balcão", pickup: "Pickup" };

// Listas usadas pra sortear o colaborador no login para demonstração 
const NOMES = ["Ana", "Bruno", "Camila", "Diego", "Elaine", "Felipe", "Gabriela", "Heitor", "Isadora", "João"];
const SOBRENOMES = ["Almeida", "Bezerra", "Cavalcanti", "Dantas", "Freitas", "Gomes", "Lacerda", "Menezes", "Oliveira", "Siqueira"];

let loja = "Recife";
let logado = null;

// Atalho pro getElementById
const $ = (id) => document.getElementById(id);

// Transforma os centavos em texto no formato R$ 0,00
const reais = (c) => (c / 100).toLocaleString("pt-BR", { style: "currency", currency: "BRL" });

// Sorteia um item qualquer de uma lista
const sortear = (lista) => lista[Math.floor(Math.random() * lista.length)];

// Lê um valor do localStorage, e se der erro ele devolve um valor null
function ler(chave) {
  try {
    return JSON.parse(localStorage.getItem(chave));
  } catch {
    return null;
  }
}

// Cria 28 vendas aleatórias de exemplo para mostrar a funcionalidade
// obs: os itens e valores saem sempre iguais para que seja facilitado testar
function exemplos(unidade) {
  const base = Object.keys(CARDAPIOS).indexOf(unidade);
  const lista = [];

  for (let i = 0; i < 28; i++) {
    const posicao = (i + Math.floor(i / 4) * (base + 2) + base) % 6;
    const produto = CARDAPIOS[unidade][posicao];
    const qtd = 1 + ((i + base) % 3);

    // espalha as vendas pelos últimos 6 dias
    const data = new Date();
    data.setDate(data.getDate() - 1 - (i % 6));
    data.setHours(10 + (i % 10), (i * 7) % 60, 0, 0);

    const canal = Object.keys(CANAIS)[(i + base) % 5];
    const qtdFormas = canal === "totem" ? 2 : 3; // totem não aceita dinheiro

    lista.push({
      unidade,
      data: data.getTime(),
      canal,
      forma: FORMAS[(i + base) % qtdFormas],
      bruto: produto.preco * qtd,
      total: produto.preco * qtd,
      itens: [{ id: produto.id, qtd }],
      exemplo: true,
    });
  }

  return lista;
}

// Monta o html de uma tabela a partir dos títulos e das linhas
function tabela(titulos, linhas) {
  const cabecalho = titulos.map((t) => `<th>${t}</th>`).join("");
  const corpo = linhas
    .map((linha) => `<tr>${linha.map((c) => `<td>${c}</td>`).join("")}</tr>`)
    .join("");

  return `<table><thead><tr>${cabecalho}</tr></thead><tbody>${corpo}</tbody></table>`;
}

// Soma um campo de todas as vendas da lista
function somar(lista, campo) {
  return lista.reduce((soma, venda) => soma + venda[campo], 0);
}

// Junta as vendas de exemplo com as feitas no site dos últimos 7 dias, da mais nova pra mais antiga
function buscarVendas() {
  const limite = Date.now() - 7 * 864e5; // 864e5 = um dia em milissegundos
  const reaisDoSite = (ler("vendas") || []).filter((v) => v.unidade === loja && v.data >= limite);

  return [...exemplos(loja), ...reaisDoSite].sort((a, b) => b.data - a.data);
}

// Desenha os botões de escolha da loja, destacando a selecionada
function desenharLojas() {
  $("lojas").innerHTML = Object.keys(CARDAPIOS)
    .map((nome) => {
      const classe = nome === loja ? "" : "alt";
      return `<button type="button" data-loja="${nome}" class="${classe}" aria-pressed="${nome === loja}">${nome}</button>`;
    })
    .join("");
}

// Mostra os números do relatório e as tabelas por pagamento e por canal
function desenharFinanceiro(vendas) {
  const bruto = somar(vendas, "bruto");
  const liquido = somar(vendas, "total");
  const custo = Math.round(liquido * CUSTO);
  const ticket = vendas.length ? liquido / vendas.length : 0;

  const indicadores = [
    ["Receita bruta", reais(bruto)],
    ["Descontos", reais(bruto - liquido)],
    ["Receita líquida", reais(liquido)],
    ["Custo estimado", reais(custo)],
    ["Margem estimada", reais(liquido - custo)],
    ["Pedidos", vendas.length],
    ["Ticket médio", reais(ticket)],
  ];

  $("kpis").innerHTML = indicadores
    .map(([nome, valor]) => `<div><span class="muted">${nome}</span><b>${valor}</b></div>`)
    .join("");

  $("financeiro").innerHTML =
    tabelaPorGrupo(vendas, "Pagamento", FORMAS, "forma") +
    tabelaPorGrupo(vendas, "Canal", Object.keys(CANAIS), "canal", CANAIS);
}

// Agrupa as vendas por um campo e mostra quantos pedidos e quanto rendeu cada grupo
function tabelaPorGrupo(vendas, titulo, chaves, campo, nomes) {
  const linhas = chaves.map((chave) => {
    const doGrupo = vendas.filter((v) => v[campo] === chave);
    return [nomes ? nomes[chave] : chave, doGrupo.length, reais(somar(doGrupo, "total"))];
  });

  return tabela([titulo, "Pedidos", "Receita líquida"], linhas);
}

// Ranking dos produtos mais vendidos com uma barrinha pra comparar
function desenharProdutos(vendas) {
  const estoque = ler("estoque") || {};
  const itensVendidos = vendas.flatMap((v) => v.itens);

  const ranking = CARDAPIOS[loja]
    .map((produto) => {
      const qtd = itensVendidos
        .filter((item) => item.id === produto.id)
        .reduce((soma, item) => soma + item.qtd, 0);
      return { ...produto, qtd };
    })
    .sort((a, b) => b.qtd - a.qtd);

  const maior = ranking[0].qtd || 1; // evita divisão por zero

  const linhas = ranking.map((p) => [
    p.nome,
    p.qtd,
    `<div style="width:120px"><div class="barra" style="width:${(100 * p.qtd) / maior}%"></div></div>`,
    reais(p.qtd * p.preco),
    estoque[p.id] ?? p.estoque,
  ]);

  $("produtos").innerHTML = tabela(
    ["Produto", "Unidades", "Comparação", "Valor de tabela", "Estoque atual"],
    linhas
  );
}

// Procura o nome do produto pelo id 
function nomeDoProduto(id) {
  return CARDAPIOS[loja].find((p) => p.id === id)?.nome ?? id;
}

// Lista as 10 vendas mais recentes
function desenharVendas(vendas) {
  const linhas = vendas.slice(0, 10).map((v) => [
    new Date(v.data).toLocaleString("pt-BR", { dateStyle: "short", timeStyle: "short" }),
    v.itens.map((i) => `${i.qtd} × ${nomeDoProduto(i.id)}`).join(", "),
    CANAIS[v.canal],
    v.forma,
    reais(v.total),
    v.exemplo ? "Exemplo" : "Protótipo",
  ]);

  $("vendas").innerHTML = tabela(["Data", "Itens", "Canal", "Pagamento", "Total", "Origem"], linhas);
}

// Atualiza o painel inteiro da loja selecionada
function desenhar() {
  const vendas = buscarVendas();

  desenharLojas();
  desenharFinanceiro(vendas);
  desenharProdutos(vendas);
  desenharVendas(vendas);
  $("equipe").innerHTML = tabela(["Matrícula", "Nome", "Cargo", "Turno"], EQUIPE[loja]);
}

// a cada acesso é sorteado nome, cargo e loja apenas para demonstração 
function gerarColaborador() {
  return {
    nome: `${sortear(NOMES)} ${sortear(SOBRENOMES)}`,
    cargo: sortear(["Gerente", "Atendente", "Caixa", "Cozinha"]),
    unidade: sortear(Object.keys(CARDAPIOS)),
  };
}

// Alterna entre a tela de login e o painel
function mostrar() {
  $("acesso").hidden = !!logado;
  $("painel").hidden = !logado;
  if (!logado) return;

  $("quem").textContent = `${logado.nome} · ${logado.cargo} · Loja ${logado.unidade}`;
  desenhar();
}

// Login: só entra se foram digitados 5 números
function entrar(evento) {
  evento.preventDefault();

  if (!/^\d{5}$/.test($("cpf").value.trim())) {
    $("erro").textContent = "Digite exatamente 5 números.";
    return;
  }

  logado = gerarColaborador();
  loja = logado.unidade;
  $("erro").textContent = "";
  $("cpf").value = "";

  // salva apenas o colaborador sorteado, os dígitos do CPF não são salvos
  try {
    sessionStorage.setItem("colaborador", JSON.stringify(logado));
  } catch {}

  mostrar();
}

// Logout limpa o colaborador e volta pro login
function sair() {
  logado = null;
  $("cpf").value = "";

  try {
    sessionStorage.removeItem("colaborador");
  } catch {}

  mostrar();
}

// Troca a loja quando clica num dos botões
function trocarLoja(evento) {
  const botao = evento.target.closest("button");
  if (!botao) return;

  loja = botao.dataset.loja;
  desenhar();
}

$("formMat").onsubmit = entrar;
$("sair").onclick = sair;
$("lojas").onclick = trocarLoja;

// se outra aba fizer um pedido, o painel atualiza sozinho
window.addEventListener("storage", () => {
  if (logado) desenhar();
});

// mantém o login se a página for recarregada
try {
  logado = JSON.parse(sessionStorage.getItem("colaborador"));
} catch {}

if (logado) loja = logado.unidade;
mostrar();
