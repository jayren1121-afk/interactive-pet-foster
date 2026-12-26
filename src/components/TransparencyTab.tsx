import { t } from "../i18n";
import { modelWeights, scoreUrgency } from "../ml/urgency";
import { markovWeights, initialMind } from "../pet/behavior";
import type { FosterSession, Lang, ShelterPet } from "../types";

interface Props {
  lang: Lang;
  pet: ShelterPet | null;
  session: FosterSession | null;
}

export default function TransparencyTab({ lang, pet, session }: Props) {
  const urgency = pet ? scoreUrgency(pet) : null;
  const markov = pet && session ? markovWeights(pet, session, initialMind()) : null;
  const metrics = modelWeights.metrics;

  return (
    <section className="card">
      <h2>{t(lang, "labTitle")}</h2>
      <p className="lead">{t(lang, "labLead")}</p>
      <p className="meta">{t(lang, "costUsers")}</p>
      <div className="lab-grid">
        <div className="stat"><span>{t(lang, "costLlm")}</span><b>$0</b></div>
        <div className="stat"><span>{t(lang, "costGpu")}</span><b>$0</b></div>
        <div className="stat"><span>{t(lang, "costHost")}</span><b>$0–$1</b></div>
        <div className="stat"><span>{t(lang, "costTotal")}</span><b>~$1</b></div>
        <div className="stat"><span>{t(lang, "costRaise")}</span><b>~$240</b></div>
      </div>
      <p className="meta">{t(lang, "costNote")}</p>

      <h3>{t(lang, "liveWeights")}</h3>
      <p className="meta">{t(lang, "trainedOn")}: {modelWeights.trained_on} · n={modelWeights.n_samples}</p>
      <p className="meta">
        {t(lang, "aucLr")}: {metrics.tuned_logistic_auc.toFixed(3)} · {t(lang, "aucGb")}: {metrics.gradient_boosting_auc.toFixed(3)} · {t(lang, "hitAt3")}: {metrics.compatibility_hit_at_3.toFixed(3)}
      </p>
      <p className="meta">{t(lang, "modelNote")}</p>

      {!pet || !urgency ? (
        <p>{t(lang, "noPetLab")}</p>
      ) : (
        <div className="split">
          <div>
            <h3>{t(lang, "features")} · {lang === "zh" ? pet.nameZh : pet.name}</h3>
            <p>
              {t(lang, "urgencyPreview")}: <strong>{(urgency.blended * 100).toFixed(1)}%</strong>
              {" "}(model {(urgency.probability * 100).toFixed(1)}% · wait {pet.daysWaiting}d)
            </p>
            <table className="weights">
              <thead><tr><th>feature</th><th>value</th><th>contrib</th></tr></thead>
              <tbody>
                {urgency.contributions.slice(0, 10).map((row) => (
                  <tr key={row.feature}>
                    <td>{row.feature}</td>
                    <td>{row.value.toFixed(2)}</td>
                    <td>{row.contribution.toFixed(3)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <div>
            <h3>{t(lang, "coefficients")}</h3>
            <table className="weights">
              <tbody>
                {modelWeights.coefficients_ranked.slice(0, 8).map((row) => (
                  <tr key={row.feature}><td>{row.feature}</td><td>{row.weight.toFixed(3)}</td></tr>
                ))}
              </tbody>
            </table>
            {markov && (
              <>
                <h3>{t(lang, "markov")}</h3>
                <table className="weights">
                  <tbody>
                    {Object.entries(markov).map(([k, v]) => (
                      <tr key={k}><td>{k}</td><td>{v.toFixed(2)}</td></tr>
                    ))}
                  </tbody>
                </table>
              </>
            )}
          </div>
        </div>
      )}

      <h3>{t(lang, "antiAbuse")}</h3>
      <p>{t(lang, "antiAbuseBody")}</p>
    </section>
  );
}
