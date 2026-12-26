import { NavLink } from 'react-router'
import { tools } from '../tools/registry'

const categories = [...new Set(tools.map((tool) => tool.category))]

export function Sidebar() {
  return (
    <nav aria-label="Tools">
      {categories.map((category) => (
        <section key={category}>
          <h2>{category}</h2>
          <ul>
            {tools
              .filter((tool) => tool.category === category)
              .map((tool) => (
                <li key={tool.id}>
                  <NavLink to={tool.path}>{tool.name}</NavLink>
                </li>
              ))}
          </ul>
        </section>
      ))}
    </nav>
  )
}
