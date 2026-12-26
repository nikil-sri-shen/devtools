import { createBrowserRouter, RouterProvider } from 'react-router'
import { routes } from './router'
import './app.css'

const router = createBrowserRouter(routes)

export function App() {
  return <RouterProvider router={router} />
}
