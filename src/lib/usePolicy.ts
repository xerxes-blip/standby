import { useEffect, useState } from 'react'
import type { ScanResult } from '../engine'
import { evaluatePolicy, type PolicyOutcome } from '../tapeout'

/** Runs the TapeOut policy for a result (on-chain eval when configured, local gate simulation otherwise). */
export function usePolicy(result: ScanResult) {
  const [state, setState] = useState<{ for: ScanResult; outcome: PolicyOutcome } | null>(null)
  useEffect(() => {
    let live = true
    evaluatePolicy(result).then((outcome) => { if (live) setState({ for: result, outcome }) })
    return () => { live = false }
  }, [result])
  return state && state.for === result ? state.outcome : null
}

