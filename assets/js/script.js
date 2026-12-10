/* =================================
   BARBEARIA IMPERIAL
   SISTEMA DE AGENDAMENTO
================================= */

// 01 - ELEMENTOS DO HTML

// Expediente da loja em minutos desde meia-noite. Domingo é 0.
const expedienteLoja = {
  3: [9 * 60, 19 * 60],
  4: [9 * 60, 19 * 60],
  5: [9 * 60, 19 * 60],
  6: [9 * 60, 17 * 60],
};

const formulario = document.getElementById("form-agendamento");
const barbeiro = document.getElementById("barbeiro");
const servico = document.getElementById("servico");
const data = document.getElementById("data");
const grade = document.getElementById("horarios-disponiveis");
const confirmar = document.getElementById("confirmar");
const resultado = document.getElementById("resultado-agendamento");
const resumoServico = document.getElementById("resumo-servico");
const resumoProfissional = document.getElementById("resumo-profissional");
const resumoData = document.getElementById("resumo-data");
const resumoHora = document.getElementById("resumo-hora");
const resumoDuracao = document.getElementById("resumo-duracao");
const resumoPreco = document.getElementById("resumo-preco");

const CHAVE_AGENDA = "imperial-agendamentos";
const relogioLoja = new Intl.DateTimeFormat("en-CA", {
  timeZone: "America/Sao_Paulo",
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
  hour: "2-digit",
  minute: "2-digit",
  hourCycle: "h23",
});
const moeda = new Intl.NumberFormat("pt-BR", {
  style: "currency",
  currency: "BRL",
});
let horarioSelecionado = null;

function agoraNaLoja() {
  const partes = Object.fromEntries(
    relogioLoja
      .formatToParts(new Date())
      .map(({ type, value }) => [type, value]),
  );
  return {
    data: [partes.year, partes.month, partes.day].join("-"),
    minutos: Number(partes.hour) * 60 + Number(partes.minute),
  };
}

function diaDaSemana(dia) {
  return new Date(dia + "T12:00:00Z").getUTCDay();
}

function formatarHorario(minutos) {
  const hora = String(Math.floor(minutos / 60)).padStart(2, "0");
  const minuto = String(minutos % 60).padStart(2, "0");
  return hora + ":" + minuto;
}

function formatarData(dia) {
  return dia.split("-").reverse().join("/");
}

function proximoDiaDeAtendimento(dia, minutos) {
  const escolha = new Date(dia + "T12:00:00Z");
  for (let passo = 0; passo < 7; passo += 1) {
    const faixa = expedienteLoja[escolha.getUTCDay()];
    if (faixa && (passo > 0 || minutos < faixa[1] - 30)) {
      return escolha.toISOString().slice(0, 10);
    }
    escolha.setUTCDate(escolha.getUTCDate() + 1);
  }
  return dia;
}

function obterAgendamentos() {
  return JSON.parse(localStorage.getItem(CHAVE_AGENDA) || "[]");
}

function horarioOcupado(inicio, fim, agendamentos) {
  return agendamentos.some(
    (item) =>
      item.barbeiro === barbeiro.value &&
      item.data === data.value &&
      inicio < item.fim &&
      fim > item.inicio,
  );
}

function atualizarResumo() {
  const opcao = servico.selectedOptions[0];
  resumoServico.textContent = servico.value || "Escolha um serviço";
  resumoProfissional.textContent = barbeiro.value
    ? barbeiro.selectedOptions[0].textContent
    : "A escolher";
  resumoData.textContent = data.value ? formatarData(data.value) : "A escolher";
  resumoHora.textContent =
    horarioSelecionado === null
      ? "A escolher"
      : formatarHorario(horarioSelecionado);
  resumoDuracao.textContent = servico.value
    ? opcao.dataset.minutos + " min"
    : "—";
  resumoPreco.textContent = servico.value
    ? moeda.format(opcao.dataset.preco)
    : "—";
}

function mostrarAviso(mensagem) {
  const paragrafo = document.createElement("p");
  paragrafo.textContent = mensagem;
  grade.replaceChildren(paragrafo);
}

function selecionarHorario(inicio, botao) {
  const anterior = grade.querySelector('[aria-pressed="true"]');
  anterior?.setAttribute("aria-pressed", "false");
  botao.setAttribute("aria-pressed", "true");
  horarioSelecionado = inicio;
  confirmar.disabled = false;
  mostrarResultado("");
  atualizarResumo();
}

function gerarHorarios() {
  horarioSelecionado = null;
  confirmar.disabled = true;
  atualizarResumo();

  if (!data.value) {
    mostrarAviso("Escolha a data da visita.");
    return;
  }
  const agora = agoraNaLoja();
  data.min = agora.data;
  if (data.value < agora.data) {
    mostrarAviso("Escolha hoje ou uma data futura.");
    return;
  }
  const faixa = expedienteLoja[diaDaSemana(data.value)];
  if (!faixa) {
    mostrarAviso(
      "A barbearia está fechada nesse dia. Escolha entre quarta e sábado.",
    );
    return;
  }
  if (!barbeiro.value || !servico.value) {
    mostrarAviso("Escolha o profissional e o serviço para ver os horários.");
    return;
  }

  const [abertura, fechamento] = faixa;
  const duracao = Number(servico.selectedOptions[0].dataset.minutos);
  const botoes = [];
  let temVaga = false;
  try {
    const agendamentos = obterAgendamentos();
    for (let inicio = abertura; inicio + duracao <= fechamento; inicio += 30) {
      if (data.value === agora.data && inicio <= agora.minutos) {
        continue;
      }
      const botao = document.createElement("button");
      botao.type = "button";
      botao.className = "horario";
      botao.textContent = formatarHorario(inicio);
      botao.setAttribute("aria-pressed", "false");
      botao.disabled = horarioOcupado(inicio, inicio + duracao, agendamentos);
      if (botao.disabled) {
        botao.setAttribute("aria-label", botao.textContent + " ocupado");
      } else {
        temVaga = true;
        botao.addEventListener("click", () => selecionarHorario(inicio, botao));
      }
      botoes.push(botao);
    }
  } catch {
    mostrarAviso("Não foi possível acessar a agenda deste navegador.");
    return;
  }

  if (!temVaga) {
    mostrarAviso(
      "Sem horários disponíveis. Experimente outro profissional ou outra data.",
    );
    return;
  }
  grade.replaceChildren(...botoes);
}

function mostrarResultado(mensagem, erro = false) {
  resultado.toggleAttribute("data-erro", erro);
  resultado.textContent = mensagem;
}

[barbeiro, servico, data].forEach((campo) => {
  campo.addEventListener("change", () => {
    mostrarResultado("");
    gerarHorarios();
  });
});

formulario.addEventListener("submit", (evento) => {
  evento.preventDefault();
  if (horarioSelecionado === null) {
    return;
  }

  const inicio = horarioSelecionado;
  const fim = inicio + Number(servico.selectedOptions[0].dataset.minutos);
  const faixa = expedienteLoja[diaDaSemana(data.value)];
  const agora = agoraNaLoja();
  try {
    const agendamentos = obterAgendamentos();
    if (
      !faixa ||
      inicio < faixa[0] ||
      fim > faixa[1] ||
      data.value < agora.data ||
      (data.value === agora.data && inicio <= agora.minutos) ||
      horarioOcupado(inicio, fim, agendamentos)
    ) {
      gerarHorarios();
      mostrarResultado(
        "Esse horário ficou indisponível. Selecione outro.",
        true,
      );
      return;
    }
    agendamentos.push({
      barbeiro: barbeiro.value,
      servico: servico.value,
      data: data.value,
      inicio,
      fim,
    });
    localStorage.setItem(CHAVE_AGENDA, JSON.stringify(agendamentos));
    const nome = barbeiro.selectedOptions[0].textContent;
    mostrarResultado(
      servico.value +
        " com " +
        nome +
        " em " +
        formatarData(data.value) +
        " às " +
        formatarHorario(inicio) +
        ". Simulação registrada.",
    );
    gerarHorarios();
  } catch {
    mostrarResultado(
      "Não foi possível salvar a simulação neste navegador.",
      true,
    );
  }
});

window.addEventListener("storage", (evento) => {
  if (evento.key === CHAVE_AGENDA || evento.key === null) {
    gerarHorarios();
  }
});

const expediente = document.getElementById("expediente");
const botaoExpediente = document.getElementById("expediente-botao");
const painelExpediente = document.getElementById("expediente-painel");
const situacaoLoja = document.getElementById("situacao-loja");
const listaExpediente = document.getElementById("expediente-lista");

const nomesDias = ["Dom", "Seg", "Ter", "Qua", "Qui", "Sex", "Sáb"];
const gruposExpediente = [];
[1, 2, 3, 4, 5, 6, 0].forEach((dia) => {
  const faixa = expedienteLoja[dia];
  const horas = faixa ? faixa.map(formatarHorario).join("–") : "Fechado";
  const grupo = gruposExpediente.at(-1);
  if (grupo?.horas === horas) {
    grupo.fim = dia;
  } else {
    gruposExpediente.push({ inicio: dia, fim: dia, horas });
  }
});
for (const grupo of gruposExpediente) {
  const linha = document.createElement("div");
  const dias = document.createElement("dt");
  const horas = document.createElement("dd");
  dias.textContent =
    grupo.inicio === grupo.fim
      ? nomesDias[grupo.inicio]
      : nomesDias[grupo.inicio] + "–" + nomesDias[grupo.fim];
  horas.textContent = grupo.horas;
  linha.append(dias, horas);
  listaExpediente.append(linha);
}

function atualizarSituacaoLoja() {
  const agora = agoraNaLoja();
  const faixa = expedienteLoja[diaDaSemana(agora.data)];
  const aberto = Boolean(
    faixa && agora.minutos >= faixa[0] && agora.minutos < faixa[1],
  );
  botaoExpediente.dataset.aberto = aberto;
  situacaoLoja.textContent = aberto ? "Aberto agora" : "Fechado agora";
}

let painelFixado = false;
function exibirExpediente(aberto) {
  painelExpediente.hidden = !aberto;
  botaoExpediente.setAttribute("aria-expanded", String(aberto));
}

expediente.addEventListener("pointerenter", (evento) => {
  if (evento.pointerType === "mouse") {
    exibirExpediente(true);
  }
});
expediente.addEventListener("pointerleave", (evento) => {
  if (evento.pointerType === "mouse" && !painelFixado) {
    exibirExpediente(false);
  }
});
botaoExpediente.addEventListener("click", () => {
  painelFixado = !painelFixado;
  exibirExpediente(painelFixado);
});
document.addEventListener("pointerdown", (evento) => {
  if (!expediente.contains(evento.target)) {
    painelFixado = false;
    exibirExpediente(false);
  }
});
document.addEventListener("keydown", (evento) => {
  if (evento.key === "Escape" && !painelExpediente.hidden) {
    painelFixado = false;
    exibirExpediente(false);
  }
});
document
  .getElementById("contato-funcionamento")
  .addEventListener("click", () => {
    painelFixado = true;
    exibirExpediente(true);
  });

const agora = agoraNaLoja();
data.min = agora.data;
data.value = proximoDiaDeAtendimento(agora.data, agora.minutos);
atualizarSituacaoLoja();
window.setInterval(atualizarSituacaoLoja, 60_000);
gerarHorarios();

// Anima a primeira tela em sequência.
function iniciarAnimacaoDoBanner() {
  const banner = document.querySelector(".hero");

  if (!banner) {
    return;
  }

  const elementos = banner.querySelectorAll("[data-hero-animacao]");

  elementos.forEach((elemento, indice) => {
    elemento.style.setProperty("--atraso-entrada", `${indice * 80}ms`);
  });

  banner.classList.add("hero-animada");
}

iniciarAnimacaoDoBanner();

// Usa o campo "servico" e o evento de alteração da agenda existente.
document.querySelectorAll(".menu-combos [data-combo]").forEach((link) => {
  link.addEventListener("click", (evento) => {
    if (evento.ctrlKey || evento.metaKey || evento.shiftKey || evento.altKey) {
      return;
    }

    const combo = link.dataset.combo;
    if (servico.value !== combo) {
      servico.value = combo;
      servico.dispatchEvent(new Event("change", { bubbles: true }));
    }
  });
});
