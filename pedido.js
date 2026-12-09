const ETAPAS = [
  "Pedido feito",
  "Pedido aceito pela loja",
  "Preparando",
  "Pronto para retirada",
  "Pedido concluído",
];
const INTERVALO = 3000; // cada etapa dura 3 segundos apenas para simnular um pedido real

let pedido = null;
let etapaAnterior = -1;
let relogio;

// Atalho pra não ficar repetindo document.getElementById
const $ = (id) => document.getElementById(id);

// Vê em que etapa o pedido está e atualiza a lista na tela
function atualizar() {
  const passou = Date.now() - pedido.inicio;
  const atual = Math.min(ETAPAS.length - 1, Math.floor(passou / INTERVALO));

  // se não mudou de etapa, não precisa redesenhar
  if (atual === etapaAnterior) return;
  etapaAnterior = atual;

  const acabou = atual === ETAPAS.length - 1;

  $("etapas").innerHTML = ETAPAS.map((nome, i) => {
    let classe = "";
    if (i < atual || acabou) classe = "feita";
    else if (i === atual) classe = "atual";

    const marcador = i === atual ? 'aria-current="step"' : "";
    return `<li class="${classe}" ${marcador}>${nome}</li>`;
  }).join("");

  $("status").textContent = acabou
    ? "Pedido concluído. Bom apetite!"
    : `Situação atual: ${ETAPAS[atual]}`;

  if (acabou) clearInterval(relogio);
}

// Pega o pedido que foi feieto na etapa da pagina inicial
try {
  pedido = JSON.parse(localStorage.getItem("pedido"));
} catch {}

if (!pedido) {
  $("resumo").textContent = "Nenhum pedido encontrado. Faça um pedido no cardápio.";
} else {
  $("resumo").textContent =
    `Pedido ${pedido.numero} · Unidade ${pedido.unidade} · ${pedido.total}. ` +
    `${pedido.saldo} Comprovante enviado (simulação) para ${pedido.comprovante}.`;

  relogio = setInterval(atualizar, 250);
  atualizar();
}
