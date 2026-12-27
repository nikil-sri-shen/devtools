import { NavLink } from 'react-router'
import { Icon } from '../shared/Icon'
import { categories, tools } from '../tools/registry'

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
                  <NavLink to={tool.path} title={tool.name}>
                    <Icon name={tool.icon} />
                    <span className="label">{tool.name}</span>
                  </NavLink>
                </li>
              ))}
          </ul>
        </section>
      ))}
    </nav>
  )
}
