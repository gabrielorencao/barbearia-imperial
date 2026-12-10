/* =================================
   BARBEARIA IMPERIAL
   SISTEMA DE AGENDAMENTO
================================= */

// 01 - ELEMENTOS DO HTML

const formulario = document.getElementById("form-agendamento");
const barbeiro = document.getElementById("barbeiro");
const servico = document.getElementById("servico");
const data = document.getElementById("data");
const grade = document.getElementById("horarios-disponiveis");
const confirmar = document.getElementById("confirmar");
const resultado = document.getElementById("resultado-agendamento");

const CHAVE_AGENDA = "imperial-agendamentos";

let horarioSelecionado = null;

// 02 - DURAÇÃO DOS SERVIÇOS

// 02 - DURAÇÃO DOS SERVIÇOS

const duracoes = {
  "Corte de cabelo": 30,
  Barba: 30,
  Sobrancelha: 30,
  "Combo Imperial": 60,
  "Combo Estilo": 60,
  "Combo Essencial": 60,
  "Combo Premium": 90,
};

// 03 - CONFIGURAÇÃO DA DATA

function obterDataHoje() {
  const hoje = new Date();

  const ano = hoje.getFullYear();
  const mes = String(hoje.getMonth() + 1).padStart(2, "0");
  const dia = String(hoje.getDate()).padStart(2, "0");

  return `${ano}-${mes}-${dia}`;
}

data.min = obterDataHoje();
data.value = obterDataHoje();

// 04 - ARMAZENAMENTO LOCAL

function obterAgendamentos() {
  return JSON.parse(localStorage.getItem(CHAVE_AGENDA) || "[]");
}

// 05 - FUNÇÕES AUXILIARES

function formatarHorario(minutos) {
  const hora = Math.floor(minutos / 60);
  const minuto = minutos % 60;

  return `${String(hora).padStart(2, "0")}:${String(minuto).padStart(2, "0")}`;
}

function horarioPassado(inicio) {
  const agora = new Date();

  const atendimento = new Date(`${data.value}T${formatarHorario(inicio)}:00`);

  return atendimento <= agora;
}

function horarioOcupado(inicio, fim, agendamentos) {
  return agendamentos.some((agendamento) => {
    return (
      agendamento.barbeiro === barbeiro.value &&
      agendamento.data === data.value &&
      inicio < agendamento.fim &&
      fim > agendamento.inicio
    );
  });
}

// Exibir avisos na área de horários

function mostrarAviso(mensagem) {
  const aviso = document.createElement("p");

  aviso.className = "aviso-horarios";
  aviso.textContent = mensagem;

  grade.replaceChildren(aviso);
}

// 06 - GERAR HORÁRIOS DISPONÍVEIS

function gerarHorarios() {
  grade.replaceChildren();

  horarioSelecionado = null;
  confirmar.disabled = true;

  if (!barbeiro.value || !servico.value || !data.value) {
    mostrarAviso("Selecione todos os campos.");
    return;
  }

  const diaSemana = new Date(`${data.value}T12:00:00`).getDay();

  if (diaSemana === 0) {
    mostrarAviso("Não atendemos aos domingos. Selecione outra data.");
    return;
  }

  if (data.value < obterDataHoje()) {
    mostrarAviso("Selecione hoje ou uma data futura.");
    return;
  }

  // Horário de abertura e fechamento em minutos

  const abertura = 9 * 60;
  const fechamento = diaSemana === 6 ? 17 * 60 : 19 * 60;

  const duracao = duracoes[servico.value];

  let agendamentos;

  try {
    agendamentos = obterAgendamentos();
  } catch {
    mostrarAviso("Não foi possível acessar a agenda local.");
    return;
  }

  for (let inicio = abertura; inicio < fechamento; inicio += 30) {
    const fim = inicio + duracao;

    const botao = document.createElement("button");

    botao.type = "button";
    botao.className = "horario";
    botao.textContent = formatarHorario(inicio);
    botao.setAttribute("aria-pressed", "false");

    const indisponivel =
      horarioOcupado(inicio, fim, agendamentos) ||
      horarioPassado(inicio) ||
      fim > fechamento;

    if (indisponivel) {
      botao.disabled = true;
      botao.title = "Horário indisponível";
    }

    // Selecionar o horário desejado

    botao.addEventListener("click", () => {
      grade.querySelectorAll(".horario").forEach((item) => {
        item.classList.remove("selecionado");
        item.setAttribute("aria-pressed", "false");
      });

      botao.classList.add("selecionado");
      botao.setAttribute("aria-pressed", "true");

      horarioSelecionado = inicio;
      confirmar.disabled = false;
      resultado.textContent = "";
    });

    grade.appendChild(botao);
  }
}

// 07 - ATUALIZAR A AGENDA

[barbeiro, servico, data].forEach((campo) => {
  campo.addEventListener("change", () => {
    resultado.textContent = "";
    gerarHorarios();
  });
});

// 08 - CONFIRMAR O AGENDAMENTO

formulario.addEventListener("submit", (event) => {
  event.preventDefault();

  if (horarioSelecionado === null) {
    return;
  }

  const inicio = horarioSelecionado;
  const fim = inicio + duracoes[servico.value];

  try {
    const agendamentos = obterAgendamentos();

    // Verificar novamente antes de salvar

    if (horarioOcupado(inicio, fim, agendamentos) || horarioPassado(inicio)) {
      gerarHorarios();

      resultado.textContent = "Este horário não está mais disponível.";

      return;
    }

    // Registrar o agendamento

    const novoAgendamento = {
      barbeiro: barbeiro.value,
      servico: servico.value,
      data: data.value,
      inicio: inicio,
      fim: fim,
    };

    agendamentos.push(novoAgendamento);

    localStorage.setItem(CHAVE_AGENDA, JSON.stringify(agendamentos));

    const dataFormatada = data.value.split("-").reverse().join("/");

    resultado.textContent =
      `Simulação registrada! ${servico.value} com ` +
      `${barbeiro.value}, dia ${dataFormatada}, ` +
      `às ${formatarHorario(inicio)}.`;

    // Atualizar e bloquear os horários ocupados

    gerarHorarios();
  } catch {
    resultado.textContent =
      "Não foi possível salvar o agendamento neste navegador.";
  }
});

// Atualizar quando outra aba alterar a agenda

window.addEventListener("storage", gerarHorarios);
