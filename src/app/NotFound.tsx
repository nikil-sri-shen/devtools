import { Link } from 'react-router'

export function NotFound() {
  return (
    <>
      <h1>404:) Page not found</h1>
      <p>
        There is no tool at this address. Pick one from the sidebar, or go to the{' '}
        <Link to="/">home page</Link>.
      </p>
    </>
  )
}
