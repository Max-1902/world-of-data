import type { Step } from '../../utils/exposure'
import { EvidenceTag, SourceLine } from '../DataLabels'

/** The steps from a shock to an outcome, each labelled observed, statistical or assumption, with its source. */
export function PathSteps({ steps }: { steps: Step[] }) {
  return (
    <ol className="ex-path">
      {steps.map((s, i) => (
        <li key={i}>
          <EvidenceTag kind={s.kind} />
          <div>
            <div>{s.text}</div>
            {s.source && <SourceLine source={s.source} asOf={s.year} />}
          </div>
        </li>
      ))}
    </ol>
  )
}
