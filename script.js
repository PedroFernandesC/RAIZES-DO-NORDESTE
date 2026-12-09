// valores ficam em centavos pra não dar erro de arredondamento
const CHANCE_APROVACAO = 0.7; // pagamento feito para ser negado 30% da vezes para simular situações reais

let carrinho = {};
let recusadas = []; // formas de pagamento que já foram recusadas neste pedido
let membro = null; // só é preenchido se o cliente participa da fidelidade
let usuario = null; // e-mail de quem está logado
let ocupado = false; // trava a tela enquanto o pagamento processa
let confirmar = false; // controla o segundo clique pra excluir a conta

// cópia em memória, caso o navegador bloqueie o localStorage
const memoria = {};

// funções de apoio do site

// Atalho pro getElementById
const $ = (id) => document.getElementById(id);

// Transforma centavos em texto no formato R$ 0,00
const reais = (c) => (c / 100).toLocaleString("pt-BR", { style: "currency", currency: "BRL" });

// Devolve o cardápio da unidade escolhida
const cardapio = () => CARDAPIOS[$("unidade").value];

// Confere se o texto tem cara de e-mail
const emailValido = (e) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(e.trim());

// Esconde parte do e-mail, ex.: m***@exemplo.com
const mascarar = (e) => e.replace(/^(.).*(@.*)$/, "$1***$2");

// Pega todas as contas cadastradas
const contas = () => ler("contas") || {};

// Lê um valor salvo no navegador
function ler(chave) {
  try {
    return JSON.parse(localStorage.getItem(chave)) ?? memoria[chave];
  } catch {
    return memoria[chave];
  }
}

// Salva um valor no navegador
function gravar(chave, valor) {
  memoria[chave] = valor;
  try {
    localStorage.setItem(chave, JSON.stringify(valor));
  } catch {}
}

// Apaga um valor salvo
function remover(chave) {
  delete memoria[chave];
  try {
    localStorage.removeItem(chave);
  } catch {}
}

// Log pra acompanhar no console (F12). Nunca passar o e-mail aqui, só o que aconteceu.
function registrar(evento) {
  console.info(new Date().toLocaleTimeString("pt-BR"), evento);
}

// Mostra uma mensagem na tela. O tipo pode ser "ok" ou "erro".
function avisar(id, texto, tipo) {
  $(id).textContent = texto;
  $(id).className = "msg " + (tipo || "");
}

// Quantidade em estoque: usa o valor salvo ou, se não tiver, o inicial do cardápio
function estoqueDe(produto) {
  return (ler("estoque") || {})[produto.id] ?? produto.estoque;
}

// Parte de pedidos e cardapio

// Calcula subtotal, descontos e total do carrinho
function calcular() {
  const subtotal = cardapio().reduce((soma, p) => soma + p.preco * (carrinho[p.id] || 0), 0);
  const cupom = $("cupom").value.trim().toUpperCase();
  const descCupom = cupom === "RAIZES10" ? Math.round(subtotal * 0.1) : 0;

  // 100 pontos viram R$ 10,00, mas o desconto não pode passar do valor do pedido
  let descPontos = 0;
  if ($("resgatar").checked && membro && membro.pontos >= 100) {
    descPontos = Math.min(1000, subtotal - descCupom);
  }

  const total = subtotal - descCupom - descPontos;
  return { subtotal, cupom, descCupom, descPontos, total };
}

// Desenha a lista de produtos com preço, estoque e botão de adicionar
function desenharMenu() {
  $("tituloMenu").textContent = `Cardápio de ${$("unidade").value}`;

  $("menu").innerHTML = cardapio()
    .map((p) => {
      const qtd = estoqueDe(p);
      const noLimite = (carrinho[p.id] || 0) >= qtd;

      let textoBotao = "Adicionar";
      if (!qtd) textoBotao = "Esgotado";
      else if (noLimite) textoBotao = "Limite do estoque";

      return `
        <div class="item">
          <div>
            <h3>${p.nome}</h3>
            <p class="muted">${p.desc}</p>
            <span class="price">${reais(p.preco)}</span>
            <span class="muted">· Estoque: ${qtd}</span>
          </div>
          <button type="button" data-add="${p.id}" ${noLimite ? "disabled" : ""}>${textoBotao}</button>
        </div>`;
    })
    .join("");
}

// Habilita ou desabilita as formas de pagamento conforme o canal e as recusas
function atualizarFormas() {
  const totem = $("canal").value === "totem";
  const opcoes = [...$("forma").options].slice(1); // pula o "Selecione"
  const permitida = (o) => !(totem && o.value === "Dinheiro no caixa");

  // se todas já foram recusadas, libera de novo
  if (opcoes.filter(permitida).every((o) => recusadas.includes(o.value))) {
    recusadas = [];
  }

  opcoes.forEach((o) => (o.disabled = !permitida(o) || recusadas.includes(o.value)));

  if ($("forma").selectedOptions[0].disabled) $("forma").value = "";
}

// Desenha o carrinho e o resumo dos valores
function desenharPedido() {
  const itens = cardapio().filter((p) => carrinho[p.id]);

  if (itens.length) {
    $("carrinho").innerHTML = itens
      .map(
        (p) => `
          <div class="item">
            <div>${carrinho[p.id]} × ${p.nome}</div>
            <span class="qty">
              <button type="button" class="alt" data-menos="${p.id}" aria-label="Remover um ${p.nome}">−</button>
              <button type="button" class="alt" data-add="${p.id}" aria-label="Adicionar um ${p.nome}">+</button>
            </span>
          </div>`
      )
      .join("");
  } else {
    $("carrinho").innerHTML = '<p class="muted">Nenhum item ainda. Escolha no cardápio.</p>';
  }

  const c = calcular();
  let html = `<div class="row"><span>Subtotal</span><span>${reais(c.subtotal)}</span></div>`;

  if (c.descCupom) {
    html += `<div class="row"><span>Cupom</span><span>− ${reais(c.descCupom)}</span></div>`;
  }
  if (c.descPontos) {
    html += `<div class="row"><span>Pontos</span><span>− ${reais(c.descPontos)}</span></div>`;
  }

  html += `<div class="row total"><span>Total</span><span>${reais(c.total)}</span></div>`;
  $("totais").innerHTML = html;
}

// Ajusta a tela de acordo com o canal
function trocarCanal() {
  const canal = $("canal").value;

  document.body.classList.toggle("totem", canal === "totem");
  $("boxHora").hidden = canal !== "pickup";
  $("boxOp").hidden = canal !== "balcao";

  atualizarFormas(); // no totem não dá pra pagar em dinheiro
  registrar("canal: " + canal);
}

// Trocar de unidade zera o carrinho, porque o cardápio muda
function trocarUnidade() {
  carrinho = {};
  recusadas = [];
  atualizarFormas();
  desenharMenu();
  desenharPedido();
  avisar("msg", "Unidade alterada. O pedido foi reiniciado.");
}

// Trata os cliques nos botões de adicionar e remover itens
function clicarItem(evento) {
  const botao = evento.target.closest("button");
  if (!botao || ocupado) return;

  const mais = botao.dataset.add;
  const menos = botao.dataset.menos;

  if (mais) {
    const produto = cardapio().find((p) => p.id === mais);
    const noCarrinho = carrinho[mais] || 0;

    if (produto && noCarrinho >= estoqueDe(produto)) {
      return avisar("msg", "Não há mais unidades em estoque.", "erro");
    }
    if (noCarrinho >= 10) {
      return avisar("msg", "Limite de 10 unidades por item.", "erro");
    }
    carrinho[mais] = noCarrinho + 1;
  }

  if (menos && --carrinho[menos] <= 0) delete carrinho[menos];

  if (mais || menos) {
    avisar("msg", "");
    desenharPedido();
    desenharMenu();
  }
}

// Parte de pagamento

// Confere tudo antes de pagar. Devolve a mensagem de erro ou "" se estiver certo.
function validar(c) {
  if (!c.subtotal) return "Adicione pelo menos um item.";

  const falta = cardapio().find((p) => (carrinho[p.id] || 0) > estoqueDe(p));
  if (falta) return `Estoque insuficiente de ${falta.nome}. Restam ${estoqueDe(falta)}.`;

  if (c.cupom && c.cupom !== "RAIZES10") return "Cupom inválido. Corrija ou apague o campo.";

  const canal = $("canal").value;
  if (canal === "pickup" && !$("hora").value) return "Informe o horário de retirada.";
  if (canal === "balcao" && !/^AT\d{2}$/i.test($("atendente").value.trim())) {
    return "Informe o código do atendente no formato AT01.";
  }

  if ($("resgatar").checked && !(membro && membro.pontos >= 100)) {
    return "Para resgatar, entre na conta, participe do programa e junte 100 pontos.";
  }
  if (!usuario && !emailValido($("emailComprovante").value)) {
    return "Entre na sua conta ou informe um e-mail válido para o comprovante.";
  }
  if (!$("forma").value) return "Selecione a forma de pagamento.";

  return "";
}

// Começa o pagamento: valida e simula a espera de 800 ms
function pagar() {
  if (ocupado) return;

  const c = calcular();
  const erro = validar(c);
  if (erro) {
    avisar("msg", erro, "erro");
    registrar("validação: " + erro);
    return;
  }

  ocupado = true;
  $("pagar").disabled = $("unidade").disabled = true;
  avisar("msg", "Processando pagamento...");
  registrar("pagamento enviado: " + reais(c.total));

  const inicio = performance.now();
  const forma = $("forma").value;
  setTimeout(() => responderPagamento(c, forma, inicio), 800);
}

// Resposta simulada: sorteia se o pagamento foi aprovado ou recusado
function responderPagamento(c, forma, inicio) {
  ocupado = false;
  $("pagar").disabled = $("unidade").disabled = false;

  const aprovado = Math.random() < CHANCE_APROVACAO;
  const tempo = Math.round(performance.now() - inicio);
  registrar(`resposta: ${aprovado ? "aprovado" : "recusado"} (${forma}) em ${tempo} ms`);

  if (!aprovado) {
    recusadas.push(forma);
    $("forma").value = "";
    atualizarFormas();
    return avisar(
      "msg",
      `Pagamento recusado (${forma}). Troque a forma de pagamento e tente novamente. Seu pedido foi mantido.`,
      "erro"
    );
  }

  // outra aba pode ter comprado o item enquanto processava
  const mudou = validar(c);
  if (mudou && mudou.startsWith("Estoque")) return avisar("msg", mudou, "erro");

  concluirVenda(c, forma);
}

// Dá baixa no estoque, registra a venda, soma os pontos e vai pro acompanhamento
function concluirVenda(c, forma) {
  const unidade = $("unidade").value;
  const comprados = cardapio().filter((p) => carrinho[p.id]);

  const estoque = ler("estoque") || {};
  comprados.forEach((p) => (estoque[p.id] = estoqueDe(p) - carrinho[p.id]));
  gravar("estoque", estoque);

  // a venda vai pra área do colaborador sem nenhum dado pessoal do cliente
  const venda = {
    unidade,
    data: Date.now(),
    canal: $("canal").value,
    forma,
    bruto: c.subtotal,
    total: c.total,
    itens: comprados.map((p) => ({ id: p.id, qtd: carrinho[p.id] })),
  };
  gravar("vendas", [...(ler("vendas") || []), venda]);

  let saldo = "";
  if (membro) {
    // 1 ponto por real, descontando os 100 se resgatou
    membro.pontos += Math.floor(c.total / 100) - (c.descPontos ? 100 : 0);
    salvarMembro();
    saldo = `Saldo: ${membro.pontos} pontos.`;
  }

  const email = usuario || $("emailComprovante").value.trim().toLowerCase();
  const numero = (ler("ultimoNumero") || 1000) + 1;
  gravar("ultimoNumero", numero);
  gravar("pedido", {
    numero,
    unidade,
    total: reais(c.total),
    saldo,
    comprovante: mascarar(email),
    inicio: Date.now(),
  });

  desenharMenu(); // já mostra o estoque novo antes de mudar de página
  ocupado = true;
  $("pagar").disabled = true;
  setTimeout(() => (location.href = "pedido.html"), 1500);
  avisar("msg", "Pagamento aprovado. Abrindo o acompanhamento...", "ok");
}

// A senha não é salva em texto puro
async function resumir(senha, sal) {
  const bytes = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(sal + senha));
  return [...new Uint8Array(bytes)].map((b) => b.toString(16).padStart(2, "0")).join("");
}

// Atualiza a tela conforme o cliente está logado ou não
function mostrarConta() {
  const conta = usuario && contas()[usuario];
  if (!conta) usuario = null;
  membro = conta && conta.pontos != null ? { pontos: conta.pontos } : null;

  $("formLogin").hidden = !!usuario;
  $("logado").hidden = !usuario;
  $("semLogin").hidden = !!usuario;
  $("quem").textContent = usuario ? `Conectado como ${usuario}` : "";

  $("entrar").disabled = !usuario || !!membro;
  $("revogar").disabled = !membro;
  $("consent").disabled = !usuario || !!membro;
  $("consent").checked = !!membro;
  if (!membro) $("resgatar").checked = false;

  if (membro) avisar("msgFid", `Seu saldo: ${membro.pontos} pontos.`, "ok");
  else avisar("msgFid", usuario ? "" : "Entre na sua conta para participar.");

  desenharPedido();
}

// Salva o saldo de pontos na conta
function salvarMembro() {
  const todas = contas();
  todas[usuario].pontos = membro.pontos;
  gravar("contas", todas);
  avisar("msgFid", `Seu saldo: ${membro.pontos} pontos.`, "ok");
}

// Marca o cliente como logado
function conectar(email, texto) {
  usuario = email;
  gravar("sessao", email);
  $("senha").value = "";
  mostrarConta();
  avisar("msgConta", texto, "ok");
  avisar("msg", "");
}

// criar conta (novo = true) e fazer login (novo = false)
async function acessar(novo) {
  if (ocupado) return;

  const email = $("email").value.trim().toLowerCase();
  const senha = $("senha").value;

  if (!emailValido(email)) return avisar("msgConta", "Digite um e-mail válido.", "erro");
  if (senha.length < 8) {
    return avisar("msgConta", "A senha precisa ter pelo menos 8 caracteres.", "erro");
  }

  const todas = contas();
  const conta = todas[email];

  if (novo) {
    if (conta) {
      return avisar("msgConta", "Já existe uma conta com este e-mail. Use Entrar.", "erro");
    }
    const sal = String(crypto.getRandomValues(new Uint32Array(2)).join("-"));
    todas[email] = { sal, resumo: await resumir(senha, sal), pontos: null };
    gravar("contas", todas);
    return conectar(email, "Conta criada. Você está conectado.");
  }

  if (!conta || (await resumir(senha, conta.sal)) !== conta.resumo) {
    return avisar("msgConta", "E-mail ou senha incorretos.", "erro");
  }
  conectar(email, "Login feito.");
}

// Sair da conta
function sairDaConta() {
  if (ocupado) return;

  usuario = null;
  remover("sessao");
  $("email").value = "";
  mostrarConta();
  avisar("msgConta", "Você saiu da conta.", "ok");
}

// Mostra os dados guardados do cliente (direito de acesso da LGPD)
function verDados() {
  const conta = contas()[usuario];

  let fidelidade = "não participa";
  if (conta.pontos != null) {
    const quando = new Date(conta.consentimento).toLocaleString("pt-BR");
    fidelidade = `${conta.pontos} pontos, autorizada em ${quando}`;
  }

  avisar("msgConta", `E-mail: ${usuario} · Fidelidade: ${fidelidade}`);
}

// Exclui a conta e precisa de dois cliques pra ninguém apagar sem querer
function excluirConta() {
  if (ocupado) return;

  if (!confirmar) {
    confirmar = true;
    $("excluir").textContent = "Confirmar exclusão";
    // se não confirmar em 4 segundos, o botão volta ao normal
    setTimeout(() => {
      confirmar = false;
      $("excluir").textContent = "Excluir conta";
    }, 4000);
    return;
  }

  const todas = contas();
  delete todas[usuario];
  gravar("contas", todas);
  remover("sessao");
  remover("pedido");

  usuario = null;
  confirmar = false;
  $("excluir").textContent = "Excluir conta";
  $("email").value = "";
  mostrarConta();
  avisar("msgConta", "Conta e dados apagados.", "ok");
}

// Entra no programa de fidelidade só com a autorização marcada
function participar() {
  if (ocupado || !usuario) return;
  if (!$("consent").checked) {
    return avisar("msgFid", "Marque a autorização para participar.", "erro");
  }

  const todas = contas();
  // os 120 pontos de brinde são só na primeira vez (pra dar pra testar o resgate)
  const primeira = !todas[usuario].jaParticipou;

  Object.assign(todas[usuario], {
    pontos: primeira ? 120 : 0,
    jaParticipou: true,
    consentimento: new Date().toISOString(),
  });

  gravar("contas", todas);
  mostrarConta();
}

// Sai do programa e apaga os pontos
function revogar() {
  if (ocupado || !usuario) return;

  const todas = contas();
  todas[usuario].pontos = null;
  delete todas[usuario].consentimento;
  gravar("contas", todas);

  mostrarConta();
  avisar("msgFid", "Autorização retirada e pontos apagados.", "ok");
}

// Eventos 

document.addEventListener("click", clicarItem);

$("formLogin").onsubmit = (e) => {
  e.preventDefault();
  acessar(false);
};
$("criar").onclick = () => acessar(true);
$("sair").onclick = sairDaConta;
$("ver").onclick = verDados;
$("excluir").onclick = excluirConta;
$("entrar").onclick = participar;
$("revogar").onclick = revogar;
$("ciente").onclick = () => ($("aviso").hidden = true);
$("unidade").onchange = trocarUnidade;
$("canal").onchange = trocarCanal;
$("cupom").oninput = desenharPedido;
$("resgatar").onchange = desenharPedido;
$("pagar").onclick = pagar;

// atualiza o estoque quando outra aba faz um pedido
window.addEventListener("storage", (e) => {
  if (e.key === "estoque") desenharMenu();
});

// se voltar pelo botão do navegador, recarrega pra não mostrar estoque velho
window.addEventListener("pageshow", (e) => {
  if (e.persisted) location.reload();
});

//Início da página 

desenharMenu();
remover("fidelidade"); // sobra de uma versão antiga, sem login
usuario = ler("sessao") || null; // continua logado
mostrarConta();
