import { cleanup, render, screen, within } from '@testing-library/react'
import { createMemoryRouter, RouterProvider } from 'react-router'
import { afterEach, expect, test, vi } from 'vitest'
import { tools } from '../tools/registry'
import { ErrorPage } from './ErrorPage'
import { Layout } from './Layout'
import { routes } from './router'

afterEach(() => {
  cleanup()
  vi.restoreAllMocks()
  localStorage.clear()
})

test('the sidebar links to every tool and marks the current one', () => {
  render(<RouterProvider router={createMemoryRouter(routes, { initialEntries: ['/uuid'] })} />)
  const links = within(screen.getByRole('navigation', { name: 'Tools' })).getAllByRole('link')
  expect(links.map((link) => link.getAttribute('href')).sort()).toEqual(
    tools.map((tool) => tool.path).sort(),
  )
  const current = links.filter((link) => link.getAttribute('aria-current') === 'page')
  expect(current.map((link) => link.textContent)).toEqual(['UUID generator'])
})

test('a crashing page shows a message and keeps the sidebar', () => {
  vi.spyOn(console, 'error').mockImplementation(() => {})
  function Broken(): never {
    throw new Error('broken')
  }
  const router = createMemoryRouter([
    {
      element: <Layout />,
      children: [{ errorElement: <ErrorPage />, children: [{ index: true, element: <Broken /> }] }],
    },
  ])
  render(<RouterProvider router={router} />)
  expect(screen.getByRole('alert').textContent).toContain('Something went wrong')
  expect(screen.getByRole('navigation', { name: 'Tools' })).toBeTruthy()
})
