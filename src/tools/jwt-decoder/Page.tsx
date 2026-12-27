import { useEffect, useMemo, useState } from 'react'
import { CopyButton } from '../../shared/CopyButton'
import { MarkedTextarea } from '../../shared/MarkedTextarea'
import { useToolState } from '../../shared/toolState'
import {
  decodeJwt,
  keyKind,
  timeStatus,
  verifyJwt,
  type DecodedJwt,
  type TimeClaim,
  type TimeStatus,
  type Verification,
} from './logic'

const SAMPLE_SECRET = 'sample-secret-for-this-demo-only'
const SAMPLE_TOKEN =
  'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJzdWIiOiIxMjM0NSIsIm5hbWUiOiJBbGljZSIsImlhdCI6MTc2NzIyNTYwMCwibmJmIjoxNzY3MjI1NjAwLCJleHAiOjQxMDI0NDQ4MDB9.kqYWhh5P54ziN5NZfMKECQENjIcbTeDuzgVCLdS4GL0'

const claimLabels: Record<TimeClaim['name'], string> = {
  iat: 'Issued at (iat)',
  nbf: 'Not valid before (nbf)',
  exp: 'Expires at (exp)',
}

const timeLabels: Record<TimeStatus, string> = {
  valid: 'Valid now',
  expired: 'Expired',
  'not yet valid': 'Not yet valid',
  'no time limits': 'No expiry or start time',
  unreadable: 'Unknown, because exp or nbf is not a valid time',
}

const stateLabels: Record<Verification['state'], string> = {
  valid: 'Signature valid',
  invalid: 'Signature invalid',
  unverified: 'Decoded, not verified',
}

export default function JwtDecoderPage() {
  const [token, setToken] = useToolState('jwt-decoder:token', '')
  const [secret, setSecret] = useToolState('jwt-decoder:secret', '')
  const [publicKey, setPublicKey] = useToolState('jwt-decoder:public-key', '')

  const decoded = useMemo(() => (token.trim() === '' ? undefined : decodeJwt(token)), [token])
  const algorithm = decoded?.ok ? decoded.algorithm : undefined
  const kind = keyKind(algorithm)
  const key = kind === 'secret' ? secret : kind === 'public' ? publicKey : ''
  const verification = useVerification(decoded?.ok ? decoded : undefined, key)
  const problem = verification.state === 'unverified' ? verification.message : undefined
  // With "crit" the token cannot be checked here, whatever the key is.
  const keyError = problem && decoded?.ok && !decoded.hasCritical ? { message: problem } : undefined

  return (
    <div className="jwt-decoder">
      <div className="toolbar">
        <button
          type="button"
          onClick={() => {
            setToken(SAMPLE_TOKEN)
            setSecret(SAMPLE_SECRET)
          }}
        >
          Load sample
        </button>
        <button
          type="button"
          onClick={() => {
            setToken('')
            setSecret('')
            setPublicKey('')
          }}
        >
          Clear
        </button>
      </div>

      <div className="field">
        <label htmlFor="jwt-token">Token</label>
        <MarkedTextarea
          id="jwt-token"
          rows={5}
          error={decoded?.ok === false ? decoded : undefined}
          value={token}
          onChange={(event) => setToken(event.target.value)}
        />
      </div>

      {decoded?.ok && (
        <>
          {kind === 'secret' && (
            <div className="field">
              <label htmlFor="jwt-secret">Secret for {algorithm}</label>
              <input
                id="jwt-secret"
                type="text"
                className={keyError && 'invalid'}
                aria-invalid={keyError !== undefined}
                title={keyError?.message}
                autoComplete="off"
                spellCheck={false}
                value={secret}
                onChange={(event) => setSecret(event.target.value)}
              />
            </div>
          )}
          {kind === 'public' && (
            <div className="field">
              <label htmlFor="jwt-public-key">Public key for {algorithm} (PEM or JWK)</label>
              <MarkedTextarea
                id="jwt-public-key"
                rows={5}
                error={keyError}
                value={publicKey}
                onChange={(event) => setPublicKey(event.target.value)}
              />
            </div>
          )}

          <p className={`message signature-${verification.state}`} role="status">
            <strong>{stateLabels[verification.state]}</strong>
            {kind === undefined && <> {cannotVerify(algorithm)}</>}
            {!keyError && problem && <> {problem}</>}
          </p>

          <Times claims={decoded.claims} />

          <div className="panes">
            {[
              { name: 'Header', text: decoded.header },
              { name: 'Payload', text: decoded.payload },
            ].map(({ name, text }) => (
              <section key={name} aria-label={name}>
                <div className="pane-header">
                  <h2>{name}</h2>
                  <CopyButton text={text} />
                </div>
                <pre>{text}</pre>
              </section>
            ))}
          </div>
        </>
      )}
    </div>
  )
}

function cannotVerify(algorithm: string | undefined): string {
  if (algorithm === undefined) return 'The header does not name an algorithm.'
  if (algorithm.toLowerCase() === 'none') {
    return 'This token has no signature (alg: none), so anyone could have written it.'
  }
  return `Verifying ${algorithm} is not supported.`
}

/** Unverified until the check of exactly this token and key is done. */
function useVerification(decoded: DecodedJwt | undefined, key: string): Verification {
  const [checked, setChecked] = useState<{
    decoded: DecodedJwt
    key: string
    result: Verification
  }>()

  useEffect(() => {
    if (!decoded) return
    let current = true
    void verifyJwt(decoded, key).then((result) => {
      if (current) setChecked({ decoded, key, result })
    })
    return () => {
      current = false
    }
  }, [decoded, key])

  return checked && checked.decoded === decoded && checked.key === key
    ? checked.result
    : { state: 'unverified' }
}

function Times({ claims }: { claims: TimeClaim[] }) {
  const [now, setNow] = useState(() => Date.now())
  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 1000)
    return () => clearInterval(timer)
  }, [])

  return (
    <section aria-label="Times">
      <h2>Times: {timeLabels[timeStatus(claims, now / 1000)]}</h2>
      {claims.length > 0 && (
        <div className="table-scroll">
          <table>
            <thead>
              <tr>
                <th scope="col">Claim</th>
                <th scope="col">Value</th>
                <th scope="col">Local time</th>
                <th scope="col">UTC</th>
              </tr>
            </thead>
            <tbody>
              {claims.map(({ name, value, seconds }) => (
                <tr key={name}>
                  <th scope="row">{claimLabels[name]}</th>
                  <td>{JSON.stringify(value)}</td>
                  <td>{seconds === undefined ? 'Not a valid time' : formatTime(seconds)}</td>
                  <td>{seconds === undefined ? 'Not a valid time' : formatTime(seconds, 'UTC')}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  )
}

function formatTime(seconds: number, timeZone?: string): string {
  return new Date(seconds * 1000).toLocaleString(undefined, {
    dateStyle: 'medium',
    timeStyle: 'long',
    timeZone,
  })
}
