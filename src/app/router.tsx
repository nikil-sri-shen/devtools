import { Suspense } from 'react'
import type { RouteObject } from 'react-router'
import { tools } from '../tools/registry'
import { ErrorPage } from './ErrorPage'
import { Home } from './Home'
import { Layout } from './Layout'
import { NotFound } from './NotFound'

export const routes: RouteObject[] = [
  {
    element: <Layout />,
    errorElement: <ErrorPage />,
    children: [
      {
        // A crash in a page is caught here, so the sidebar stays usable.
        errorElement: <ErrorPage />,
        children: [
          { index: true, element: <Home /> },
          ...tools.map(({ path, name, page: Page }) => ({
            path,
            element: (
              <>
                <h1>{name}</h1>
                <Suspense fallback={<p>Loading...</p>}>
                  <Page />
                </Suspense>
              </>
            ),
          })),
          { path: '*', element: <NotFound /> },
        ],
      },
    ],
  },
]
