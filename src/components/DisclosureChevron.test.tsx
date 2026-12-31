// @vitest-environment node
import { afterEach, describe, expect, it, vi } from 'vitest'
import { createElement, type ReactElement, type ReactNode } from 'react'

const hooks = vi.hoisted(() => ({
  values: [] as unknown[],
  cursor: 0,
  context: null as unknown,
}))

vi.mock('react', async (importOriginal) => {
  const actual = await importOriginal<typeof import('react')>()
  return {
    ...actual,
    useState: (initial: unknown) => {
      const index = hooks.cursor++
      if (!(index in hooks.values)) hooks.values[index] = initial
      return [hooks.values[index], (next: unknown) => {
        const previous = hooks.values[index]
        hooks.values[index] = typeof next === 'function' ? (next as (value: unknown) => unknown)(previous) : next
      }]
    },
    useId: () => 'test-disclosure',
    useContext: () => hooks.context,
  }
})

import { Disclosure, DisclosureChevron, DisclosureSummary } from './DisclosureChevron'

type Node = ReactElement<Record<string, unknown> & { children?: ReactNode }>

function renderTree(): Node {
  hooks.cursor = 0
  const provider = Disclosure({
    children: [
      createElement(DisclosureSummary, { key: 'summary' }, 'Section'),
      createElement('p', { key: 'content' }, 'Content'),
    ],
  }) as Node
  hooks.context = provider.props.value
  return provider.props.children as Node
}

function elements(value: unknown, out: Node[] = []): Node[] {
  if (Array.isArray(value)) {
    value.forEach(item => elements(item, out))
  } else if (value && typeof value === 'object' && 'props' in value) {
    const node = value as Node
    out.push(node)
    elements(node.props.children, out)
  }
  return out
}

afterEach(() => {
  hooks.values = []
  hooks.cursor = 0
  hooks.context = null
})

describe('disclosure chevrons', () => {
  it('toggles aria-expanded and reverses the chevron class when opened and closed', () => {
    function check(open: boolean) {
      const tree = renderTree()
      const all = elements(tree)
      const summary = all.find(node => node.type === DisclosureSummary)!
      const button = DisclosureSummary(summary.props as Parameters<typeof DisclosureSummary>[0]) as Node
      expect(button.type).toBe('button')
      expect(button.props.type).toBe('button')
      expect(button.props['aria-expanded']).toBe(open)

      const panel = all.find(node => node.props.id === 'test-disclosure')!
      expect(button.props['aria-controls']).toBe(panel.props.id)
      expect(panel.props.hidden).toBe(!open)

      const indicator = elements(button).find(node => node.type === DisclosureChevron)!
      const icon = DisclosureChevron(indicator.props as { open: boolean }) as Node
      const classes = String(icon.props.className).split(' ')
      expect(classes).toContain('romrx-disclosure-chevron')
      expect(classes.includes('is-open')).toBe(open)
      expect(icon.props.size).toBe(16)
      expect(icon.props.color).toBe('currentColor')
      expect(icon.props['aria-hidden']).toBe('true')
      return button
    }

    let button = check(false)
    ;(button.props.onClick as () => void)()
    button = check(true)
    ;(button.props.onClick as () => void)()
    check(false)
  })
})
