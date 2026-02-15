"use client";

import { useMemo, useState } from "react";
import {
  Chart as ChartJS,
  CategoryScale,
  LinearScale,
  PointElement,
  LineElement,
  Tooltip,
  Legend,
  Filler,
} from "chart.js";
import { Line } from "react-chartjs-2";

ChartJS.register(
  CategoryScale,
  LinearScale,
  PointElement,
  LineElement,
  Tooltip,
  Legend,
  Filler
);

type AreaType = "Baixa" | "Média" | "Alta";

function clamp01(v: number) {
  return Math.max(0, Math.min(1, v));
}

function normalize(v: number, min: number, max: number) {
  if (max === min) return 0;
  return clamp01((v - min) / (max - min));
}

function areaFactor(area: AreaType) {
  // Áreas baixas tendem a alagar mais rápido; altas, menos
  if (area === "Baixa") return 1.15;
  if (area === "Alta") return 0.9;
  return 1.0;
}

function riskLabel(score: number) {
  if (score < 35)
    return {
      level: "Baixo",
      badge: "bg-emerald-500",
      text: "text-emerald-800",
      card: "bg-emerald-50 ring-emerald-200",
    };
  if (score < 70)
    return {
      level: "Moderado",
      badge: "bg-amber-500",
      text: "text-amber-800",
      card: "bg-amber-50 ring-amber-200",
    };
  return {
    level: "Alto",
    badge: "bg-rose-600",
    text: "text-rose-800",
    card: "bg-rose-50 ring-rose-200",
  };
}

function recommendation(score: number) {
  if (score < 35) return "Monitorar normalmente. Manter acompanhamento das próximas horas.";
  if (score < 70) return "Atenção: preparar equipes e revisar pontos críticos (bueiros, rotas, abrigos).";
  return "Alerta: acionar protocolos de resposta, comunicar áreas de risco e priorizar infraestrutura crítica.";
}

export default function Page() {
  // Inputs (simulação)
  const [chuvaAcumulada, setChuvaAcumulada] = useState(60); // mm (0–200)
  const [intensidade, setIntensidade] = useState(18); // mm/h (0–60)
  const [nivelRio, setNivelRio] = useState(3.2); // m (0–10)
  const [taxaSubida, setTaxaSubida] = useState(6); // cm/h (0–20)
  const [area, setArea] = useState<AreaType>("Média");

  // Parâmetros do “ponto crítico” (para estimativa)
  const nivelCritico = 5.0; // m (exemplo)
  const fator = areaFactor(area);

  // Score conceitual (0–100)
  const riskScore = useMemo(() => {
    const chuvaN = normalize(chuvaAcumulada, 0, 200);
    const intensN = normalize(intensidade, 0, 60);
    const nivelN = normalize(nivelRio, 0, 10);
    const taxaN = normalize(taxaSubida, 0, 20);

    // Pesos pensados para enchente: nível e tendência contam muito
    const base = 0.25 * chuvaN + 0.2 * intensN + 0.35 * nivelN + 0.2 * taxaN;

    const scaled = Math.round(Math.min(1, base * fator) * 100);
    return scaled;
  }, [chuvaAcumulada, intensidade, nivelRio, taxaSubida, fator]);

  const label = riskLabel(riskScore);

  // Estimativa simples: tempo até atingir nível crítico
  const hoursToCritical = useMemo(() => {
    // taxaSubida cm/h -> m/h
    const rateMph = Math.max(0, taxaSubida) / 100;
    if (rateMph <= 0) return null;
    const diff = nivelCritico - nivelRio;
    if (diff <= 0) return 0;
    const hrs = diff / rateMph;
    // limita a 72h para não ficar absurdo
    return Math.min(72, hrs);
  }, [nivelRio, taxaSubida]);

  // Curva de projeção 12h do nível do rio (conceitual)
  const projection = useMemo(() => {
    const hours = Array.from({ length: 13 }, (_, i) => i); // 0..12
    const rateMph = Math.max(0, taxaSubida) / 100;
    const levels = hours.map((h) => +(nivelRio + h * rateMph).toFixed(2));
    return { hours, levels };
  }, [nivelRio, taxaSubida]);

  const chartData = useMemo(() => {
    return {
      labels: projection.hours.map((h) => `${h}h`),
      datasets: [
        {
          label: "Projeção do nível do rio (m)",
          data: projection.levels,
          borderColor: "#2563eb", // blue-600
          backgroundColor: "rgba(37, 99, 235, 0.15)",
          tension: 0.25,
          pointRadius: 3,
          pointBackgroundColor: "#2563eb",
          fill: true,
        },
        {
          label: "Nível crítico (m)",
          data: projection.hours.map(() => nivelCritico),
          borderColor: "#dc2626", // red-600
          borderDash: [6, 6],
          pointRadius: 0,
        },
      ],
    };
  }, [projection, nivelCritico]);

  const chartOptions = useMemo(() => {
    return {
      responsive: true,
      maintainAspectRatio: false,
      plugins: {
        legend: {
          position: "top" as const,
          labels: {
            color: "#1f2937", // slate-800
            font: { size: 12 },
          },
        },
        tooltip: { enabled: true },
      },
      scales: {
        y: {
          title: { display: true, text: "metros (m)", color: "#1f2937" },
          ticks: { color: "#334155" },
          grid: { color: "#e5e7eb" },
          suggestedMin: Math.max(0, nivelRio - 1),
          suggestedMax: Math.min(10, nivelRio + 3),
        },
        x: {
          title: { display: true, text: "tempo (horas)", color: "#1f2937" },
          ticks: { color: "#334155" },
          grid: { color: "#e5e7eb" },
        },
      },
    };
  }, [nivelRio]);

  return (
    <main className="min-h-screen bg-slate-50">
      <div className="mx-auto max-w-6xl px-4 py-8">
        <header className="flex flex-col gap-2 md:flex-row md:items-end md:justify-between">
          <div>
            <h1 className="text-2xl font-semibold tracking-tight text-slate-900">FloodGuard</h1>
            <p className="text-slate-700">
              Protótipo de painel preventivo (simulação) — Americas TechGuard | Opção A
            </p>
          </div>

          <div className={`rounded-xl px-4 py-3 shadow-sm ring-1 ${label.card}`}>
            <div className="flex items-center gap-3">
              <span className={`inline-flex h-3 w-3 rounded-full ${label.badge}`} />
              <div>
                <div className="text-sm text-slate-700">Nível de alerta</div>
                <div className={`text-base font-semibold ${label.text}`}>{label.level}</div>
              </div>
              <div className="ml-6">
                <div className="text-sm text-slate-700">Risco estimado</div>
                <div className="text-base font-semibold text-slate-900">{riskScore}%</div>
              </div>
            </div>
          </div>
        </header>

        <section className="mt-6 grid gap-6 md:grid-cols-3">
          {/* Inputs */}
          <div className="md:col-span-1 rounded-2xl bg-white p-5 shadow-md ring-1 ring-slate-200">
            <h2 className="text-lg font-semibold text-slate-900">Variáveis do cenário</h2>
            <p className="mt-1 text-sm text-slate-700">
              Ajuste os parâmetros para simular condições ambientais e observar o risco.
            </p>

            <div className="mt-5 space-y-5">
              <div>
                <label className="flex items-center justify-between text-sm font-medium text-slate-900">
                  Chuva acumulada <span className="text-slate-700">{chuvaAcumulada} mm</span>
                </label>
                <input
                  type="range"
                  min={0}
                  max={200}
                  value={chuvaAcumulada}
                  onChange={(e) => setChuvaAcumulada(Number(e.target.value))}
                  className="mt-2 w-full accent-blue-600"
                />
              </div>

              <div>
                <label className="flex items-center justify-between text-sm font-medium text-slate-900">
                  Intensidade da chuva <span className="text-slate-700">{intensidade} mm/h</span>
                </label>
                <input
                  type="range"
                  min={0}
                  max={60}
                  value={intensidade}
                  onChange={(e) => setIntensidade(Number(e.target.value))}
                  className="mt-2 w-full accent-blue-600"
                />
              </div>

              <div>
                <label className="flex items-center justify-between text-sm font-medium text-slate-900">
                  Nível atual do rio <span className="text-slate-700">{nivelRio.toFixed(1)} m</span>
                </label>
                <input
                  type="range"
                  min={0}
                  max={10}
                  step={0.1}
                  value={nivelRio}
                  onChange={(e) => setNivelRio(Number(e.target.value))}
                  className="mt-2 w-full accent-blue-600"
                />
              </div>

              <div>
                <label className="flex items-center justify-between text-sm font-medium text-slate-900">
                  Taxa de subida <span className="text-slate-700">{taxaSubida} cm/h</span>
                </label>
                <input
                  type="range"
                  min={0}
                  max={20}
                  value={taxaSubida}
                  onChange={(e) => setTaxaSubida(Number(e.target.value))}
                  className="mt-2 w-full accent-blue-600"
                />
              </div>

              <div>
                <label className="text-sm font-medium text-slate-900">Tipo de área</label>
                <select
                  value={area}
                  onChange={(e) => setArea(e.target.value as AreaType)}
                  className="mt-2 w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 outline-none focus:ring-2 focus:ring-blue-200"
                >
                  <option>Baixa</option>
                  <option>Média</option>
                  <option>Alta</option>
                </select>
                <p className="mt-2 text-xs text-slate-600">
                  Áreas baixas aumentam o risco (fator {fator.toFixed(2)}).
                </p>
              </div>
            </div>

            <div className="mt-6 rounded-xl bg-slate-50 p-4 ring-1 ring-slate-200">
              <div className="text-sm font-medium text-slate-900">Recomendação</div>
              <p className="mt-1 text-sm text-slate-800">{recommendation(riskScore)}</p>
            </div>

            <div className="mt-4 text-xs text-slate-600">
              * Protótipo conceitual: fórmula simplificada apenas para demonstração de tomada de decisão.
            </div>
          </div>

          {/* Outputs */}
          <div className="md:col-span-2 grid gap-6">
            <div className="grid gap-6 md:grid-cols-2">
              <div className="rounded-2xl bg-white p-5 shadow-md ring-1 ring-slate-200">
                <h3 className="text-sm font-medium text-slate-700">Nível crítico (referência)</h3>
                <div className="mt-2 flex items-baseline gap-2">
                  <div className="text-3xl font-semibold text-slate-900">{nivelCritico.toFixed(1)}</div>
                  <div className="text-slate-700">m</div>
                </div>
                <p className="mt-2 text-sm text-slate-700">
                  Usado como parâmetro de decisão para estimar tempo até cenário crítico.
                </p>
              </div>

              <div className="rounded-2xl bg-white p-5 shadow-md ring-1 ring-slate-200">
                <h3 className="text-sm font-medium text-slate-700">Tempo estimado até nível crítico</h3>
                <div className="mt-2">
                  {hoursToCritical === null ? (
                    <div className="text-sm text-slate-700">Sem estimativa (taxa de subida = 0).</div>
                  ) : hoursToCritical === 0 ? (
                    <div className="text-sm font-semibold text-rose-800">
                      Já atingiu ou ultrapassou o nível crítico.
                    </div>
                  ) : (
                    <div className="flex items-baseline gap-2">
                      <div className="text-3xl font-semibold text-slate-900">{hoursToCritical.toFixed(1)}</div>
                      <div className="text-slate-700">h</div>
                    </div>
                  )}
                </div>
                <p className="mt-2 text-sm text-slate-700">
                  Estimativa baseada na taxa de subida atual (simplificada).
                </p>
              </div>
            </div>

            <div className="rounded-2xl bg-white p-5 shadow-md ring-1 ring-slate-200">
              <div className="flex flex-col gap-1 md:flex-row md:items-end md:justify-between">
                <div>
                  <h2 className="text-lg font-semibold text-slate-900">Projeção (12h)</h2>
                  <p className="text-sm text-slate-700">
                    Tendência do nível do rio com base na taxa de subida.
                  </p>
                </div>
                <div className="text-sm text-slate-700">
                  Risco: <span className="font-semibold text-slate-900">{riskScore}%</span> • Alerta:{" "}
                  <span className={`font-semibold ${label.text}`}>{label.level}</span>
                </div>
              </div>

              <div className="mt-4 h-[320px]">
                <Line data={chartData} options={chartOptions} />
              </div>

              <div className="mt-4 grid gap-3 md:grid-cols-2">
                <div className="rounded-xl bg-slate-50 p-4 ring-1 ring-slate-200">
                  <div className="text-sm font-medium text-slate-900">Como usar no TechGuard</div>
                  <p className="mt-1 text-sm text-slate-800">
                    O painel representa a etapa de visualização/decisão do setup: recebe dados (sensores + UniMesh),
                    processa (regras + modelo) e entrega alerta acionável.
                  </p>
                </div>
                <div className="rounded-xl bg-slate-50 p-4 ring-1 ring-slate-200">
                  <div className="text-sm font-medium text-slate-900">Boas práticas</div>
                  <p className="mt-1 text-sm text-slate-800">
                    Em implementação real, a fórmula deve ser calibrada com histórico, validação de campo e integração
                    com dados meteorológicos e geoespaciais.
                  </p>
                </div>
              </div>
            </div>

            <footer className="text-xs text-slate-600">
              Protótipo criado para demonstrar tomada de decisão e visualização em um sistema preventivo
              (monitoramento + transmissão + processamento + alerta).
            </footer>
          </div>
        </section>
      </div>
    </main>
  );
}
