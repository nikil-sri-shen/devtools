import { Suspense } from 'react'
import { Navigate, type RouteObject } from 'react-router'
import { tools } from '../tools/registry'
import { ErrorPage } from './ErrorPage'
import { getStartTool } from './lastTool'
import { Layout } from './Layout'
import { NotFound } from './NotFound'

function Home() {
  const tool = getStartTool(tools)
  return tool ? <Navigate to={tool.path} replace /> : <NotFound />
}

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
