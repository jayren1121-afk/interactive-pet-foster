import { t } from "../i18n";
import { modelWeights, scoreUrgency } from "../ml/urgency";
import { markovWeights, initialMind } from "../pet/behavior";
import type { FosterSession, ShelterPet } from "../types";

interface Props {
  pet: ShelterPet | null;
  session: FosterSession | null;
}

export default function TransparencyTab({ pet, session }: Props) {
  const urgency = pet ? scoreUrgency(pet) : null;
  const markov = pet && session ? markovWeights(pet, session, initialMind()) : null;
  const metrics = modelWeights.metrics;

  return (
    <section className="card">
      <h2>{t("labTitle")}</h2>
      <p className="lead">{t("labLead")}</p>
      <p>{t("loopExplain")}</p>
      <p className="meta">{t("costUsers")}</p>
      <div className="lab-grid">
        <div className="stat"><span>{t("costLlm")}</span><b>$0</b></div>
        <div className="stat"><span>{t("costGpu")}</span><b>$0</b></div>
        <div className="stat"><span>{t("costHost")}</span><b>$0–$1</b></div>
        <div className="stat"><span>{t("costTotal")}</span><b>~$1</b></div>
        <div className="stat"><span>{t("costRaise")}</span><b>~$324</b></div>
      </div>
      <p className="meta">{t("costNote")}</p>

      <h3>{t("liveWeights")}</h3>
      <p className="meta">{t("trainedOn")}: {modelWeights.trained_on} · n={modelWeights.n_samples}</p>
      <p className="meta">
        {t("aucLr")}: {metrics.tuned_logistic_auc.toFixed(3)} · {t("aucGb")}: {metrics.gradient_boosting_auc.toFixed(3)} · {t("hitAt3")}: {metrics.compatibility_hit_at_3.toFixed(3)}
      </p>
      <p className="meta">{t("modelNote")}</p>

      {!pet || !urgency ? (
        <p>{t("noPetLab")}</p>
      ) : (
        <div className="split">
          <div>
            <h3>{t("features")} · {pet.name}</h3>
            <p>
              {t("urgencyPreview")}: <strong>{(urgency.blended * 100).toFixed(1)}%</strong>
              {" "}(model {(urgency.probability * 100).toFixed(1)}% · wait {pet.daysWaiting}d)
            </p>
            {session && (
              <p className="meta">
                Stay: Day {session.day} / {session.maxDays} · cans gifted {session.cansGifted}
              </p>
            )}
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
            <h3>{t("coefficients")}</h3>
            <table className="weights">
              <tbody>
                {modelWeights.coefficients_ranked.slice(0, 8).map((row) => (
                  <tr key={row.feature}><td>{row.feature}</td><td>{row.weight.toFixed(3)}</td></tr>
                ))}
              </tbody>
            </table>
            {markov && (
              <>
                <h3>{t("markov")}</h3>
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

      <h3>{t("antiAbuse")}</h3>
      <p>{t("antiAbuseBody")}</p>
    </section>
  );
}
