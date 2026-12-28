import { useEffect, useRef, useState } from 'react'
import { Link } from 'react-router'
import { Icon } from '../shared/Icon'
import { categories, tools, type Tool } from '../tools/registry'
import { Logo } from './Logo'
import { readRecentTools } from './recentTools'
import { SearchBox } from './SearchBox'

export function Home() {
  const search = useRef<HTMLInputElement>(null)
  const [query, setQuery] = useState('')
  const [recent] = useState(() => readRecentTools(tools))

  useEffect(() => {
    // On a phone this would open the keyboard over the tools.
    if (window.matchMedia('(hover: hover)').matches) search.current?.focus()
  }, [])

  return (
    <div className="home">
      <Logo size={56} />
      <h1>What do you want to do?</h1>
      <p className="home-note">Everything runs in your browser. What you paste is never sent.</p>
      <SearchBox ref={search} query={query} onQueryChange={setQuery} hideWhenEmpty />
      {query.trim() === '' && (
        <>
          {recent.length > 0 && (
            <section aria-label="Recently used">
              <h2>Recently used</h2>
              <ul className="recent">
                {recent.map((tool) => (
                  <li key={tool.id}>
                    <Link to={tool.path}>
                      <Icon name={tool.icon} />
                      {tool.name}
                    </Link>
                  </li>
                ))}
              </ul>
            </section>
          )}
          {categories.map((category) => (
            <section key={category} aria-label={category}>
              <h2>{category}</h2>
              <ul className="cards">
                {tools
                  .filter((tool) => tool.category === category)
                  .map((tool) => (
                    <Card key={tool.id} tool={tool} />
                  ))}
              </ul>
            </section>
          ))}
        </>
      )}
    </div>
  )
}

function Card({ tool }: { tool: Tool }) {
  return (
    <li>
      <Link to={tool.path} className="card">
        <span className="card-icon">
          <Icon name={tool.icon} />
        </span>
        <span>
          <strong>{tool.name}</strong>
          <span className="card-text">{tool.description}</span>
        </span>
      </Link>
    </li>
  )
}
