import { ActionButton } from '../../shared/ActionButton'
import { useEffect, useMemo, useState } from 'react'
import { CopyButton } from '../../shared/CopyButton'
import { MarkedTextarea } from '../../shared/MarkedTextarea'
import { useToolState } from '../../shared/toolState'
import {
  decodeJwt,
  keyKind,
  tokenParts,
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

const timeBadges: Record<TimeStatus, string> = {
  valid: 'good',
  expired: 'bad',
  'not yet valid': 'bad',
  'no time limits': '',
  unreadable: 'bad',
}

const stateBadges: Record<Verification['state'], string> = {
  valid: 'good',
  invalid: 'bad',
  unverified: '',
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
    <div className="stack">
      <section aria-label="Encoded token" className="panel">
        <div className="panel-bar">
          <h2>
            <label htmlFor="jwt-token">Token</label>
          </h2>
          <div className="file-actions">
            <ActionButton
              icon="file"
              onClick={() => {
                setToken(SAMPLE_TOKEN)
                setSecret(SAMPLE_SECRET)
              }}
            >
              Sample
            </ActionButton>
            <ActionButton
              icon="clear"
              onClick={() => {
                setToken('')
                setSecret('')
                setPublicKey('')
              }}
            >
              Clear
            </ActionButton>
          </div>
        </div>
        <MarkedTextarea
          id="jwt-token"
          rows={5}
          placeholder="Paste a token, with or without Bearer"
          error={decoded?.ok === false ? decoded : undefined}
          parts={decoded?.ok ? tokenParts(token) : undefined}
          value={token}
          onChange={(event) => setToken(event.target.value)}
        />
      </section>

      {decoded?.ok && (
        <>
          <section aria-label="Signature" className="panel">
            <div className="panel-bar">
              <h2 className="part-title part-signature">Signature</h2>
              <p className="signature" role="status">
                <span className={`badge ${stateBadges[verification.state]}`}>
                  {stateLabels[verification.state]}
                </span>
                {kind === undefined && <> {cannotVerify(algorithm)}</>}
                {!keyError && problem && <> {problem}</>}
              </p>
            </div>
            {kind && (
              <div className="panel-body">
                {kind === 'secret' ? (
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
                ) : (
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
              </div>
            )}
          </section>

          <Times claims={decoded.claims} />

          <div className="panes">
            {[
              { name: 'Header', text: decoded.header, part: 'part-header' },
              { name: 'Payload', text: decoded.payload, part: 'part-payload' },
            ].map(({ name, text, part }) => (
              <section key={name} aria-label={name} className="panel">
                <div className="panel-bar">
                  <h2 className={`part-title ${part}`}>{name}</h2>
                  <div className="file-actions">
                    <CopyButton className="quiet" text={text} />
                  </div>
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
  const status = timeStatus(claims, now / 1000)

  return (
    <section aria-label="Times" className="panel">
      <div className="panel-bar">
        <h2>
          Times <span className={`badge ${timeBadges[status]}`}>{timeLabels[status]}</span>
        </h2>
      </div>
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
