import catalog from './campus_catalog.json'
import type { Input, Pending } from '@/api/webAgent'

export type Fields = Record<string, unknown>
type ComponentName = keyof typeof catalog.components
export type Node = { id: string; name: ComponentName; props: Fields; children: string[] }
export type Surface = { id: string; nodes: Map<string, Node>; data: Fields }
export type Edits = Map<string, unknown>

const identifier = /^[A-Za-z0-9_-]{1,80}$/
const unsafeKeys = new Set([...Object.getOwnPropertyNames(Object.prototype), 'prototype'])
const validId = (value: unknown): value is string => typeof value === 'string' && identifier.test(value) && !unsafeKeys.has(value)
export const object = (value: unknown): value is Fields => !!value && typeof value === 'object' && !Array.isArray(value)
export const positive = (value: unknown): value is number => typeof value === 'number' && Number.isSafeInteger(value) && value > 0
export const records = (value: unknown) => Array.isArray(value) ? value.filter(object) : []
export const text = (value: unknown) => typeof value === 'string' || typeof value === 'number' ? String(value) : ''

function requireValid(condition: unknown): asserts condition {
  if (!condition) throw new Error('无法展示这张卡片，请以业务详情为准')
}

function tokens(path: unknown) {
  requireValid(typeof path === 'string' && path.length <= 300 && /^(?:\/(?:[^~]|~[01])*)?$/.test(path))
  return path.split('/').slice(1).map(part => {
    const key = part.replace(/~1/g, '/').replace(/~0/g, '~')
    requireValid(!unsafeKeys.has(key))
    return key
  })
}

function read(data: unknown, key: string): unknown {
  requireValid((Array.isArray(data) || object(data)) && Object.hasOwn(data, key))
  return (data as Fields)[key]
}

function setPath(data: Fields, path: unknown, value: unknown): Fields {
  const keys = tokens(path)
  if (!keys.length) {
    requireValid(object(value))
    return value
  }
  function replace(parent: unknown, index: number): unknown {
    const key = keys[index]
    requireValid(object(parent) || Array.isArray(parent))
    const next = index === keys.length - 1 ? value : replace(read(parent, key), index + 1)
    if (Array.isArray(parent)) {
      requireValid(/^(0|[1-9]\d*)$/.test(key) && Number(key) < parent.length)
      const clone = parent.slice()
      clone[Number(key)] = next
      return clone
    }
    return { ...parent, [key]: next }
  }
  return replace(data, 0) as Fields
}

export function binding(value: unknown) {
  return object(value) && typeof value.path === 'string' ? value.path : undefined
}

export function resolve(value: unknown, surface: Surface, edits?: Edits): unknown {
  const path = binding(value)
  if (path === undefined) return value
  if (edits?.has(path)) return edits.get(path)
  return tokens(path).reduce<unknown>(read, surface.data)
}

function component(raw: unknown, surface: Surface): Node {
  requireValid(object(raw) && validId(raw.id) && validId(raw.component) && Object.hasOwn(catalog.components, raw.component))
  const name = raw.component as ComponentName
  const schema: { properties: string[]; required?: string[]; types?: Record<string, string> } = catalog.components[name]
  const id = raw.id
  const props = Object.fromEntries(Object.entries(raw).filter(([key]) => key !== 'id' && key !== 'component'))
  for (const key of schema.required ?? []) requireValid(Object.hasOwn(props, key) && resolve(props[key], surface) != null)
  for (const [key, value] of Object.entries(props)) {
    requireValid(schema.properties.includes(key))
    const bound = resolve(value, surface)
    const kind = schema.types?.[key]
    if (bound != null && kind) {
      const valid = kind === 'array' ? Array.isArray(bound)
        : kind === 'integer' ? Number.isSafeInteger(bound)
          : kind === 'object' ? object(bound) : typeof bound === kind
      requireValid(valid)
    }
  }
  const children = 'child' in props ? [props.child] : props.children ?? []
  requireValid(Array.isArray(children) && children.every(validId))
  if (name === 'ApprovalConfirmPanel') requireValid(id === 'root' && surface.id.startsWith('panel_'))
  if (name === 'Button') {
    const action = props.action
    requireValid(object(action) && Object.keys(action).length === 1)
    if (object(action.event)) {
      requireValid(validId(action.event.name) && object(action.event.context ?? {}))
    } else {
      const local = action.functionCall
      requireValid(object(local) && (local.call === 'toggle' || local.call === 'navigateNative') && object(local.args ?? {}))
      if (local.call === 'navigateNative') {
        requireValid(object(local.args) && catalog.functions.navigateNative.pages.includes(text(local.args.page)))
      }
    }
  }
  return { id, name, props, children }
}

/** Both historical records and live ACTIVITY_SNAPSHOT events use the same v0.9 catalog. */
export function parseSurface(id: string, operations: unknown[], previous?: Surface): Surface | null {
  requireValid(validId(id) && operations.length > 0 && operations.length <= 100)
  let surface = previous?.id === id ? { ...previous } : undefined
  let components: unknown[] | undefined
  for (const operation of operations) {
    requireValid(object(operation) && operation.version === 'v0.9')
    const keys = Object.keys(operation).filter(k => k !== 'version')
    const value = operation[keys[0]]
    requireValid(keys.length === 1 && object(value) && value.surfaceId === id)
    if (keys[0] === 'deleteSurface') {
      requireValid(operations.length === 1)
      return null
    }
    if (keys[0] === 'createSurface') {
      requireValid(value.catalogId === catalog.catalogId)
      surface = { id, nodes: new Map(), data: {} }
      components = undefined
    } else if (keys[0] === 'updateComponents') {
      requireValid(surface && Array.isArray(value.components) && value.components.length <= 50)
      components = value.components
    } else {
      requireValid(surface && keys[0] === 'updateDataModel' && 'value' in value)
      surface.data = setPath(surface.data, value.path, value.value)
    }
  }
  requireValid(surface)
  const entries = components ?? Array.from(surface.nodes.values(), n => ({ id: n.id, component: n.name, ...n.props }))
  const nodes = new Map<string, Node>()
  for (const item of entries) {
    const node = component(item, surface)
    requireValid(!nodes.has(node.id))
    nodes.set(node.id, node)
  }
  // Bound expansion as well as depth. An acyclic graph can still repeat a subtree many times.
  const visited = new Set<string>()
  let count = 0
  function visit(key: string, parents: string[]) {
    const node = nodes.get(key)
    requireValid(node && !parents.includes(key) && ++count <= 100)
    visited.add(key)
    for (const child of node.children) visit(child, [...parents, key])
  }
  visit('root', [])
  requireValid(visited.size === nodes.size)
  return { ...surface, nodes }
}

export function buttonInput(surface: Surface, source: Node, edits: Edits, pending?: Pending | null): Input {
  const action = source.props.action
  requireValid(source.name === 'Button' && object(action) && object(action.event))
  const { name, context = {} } = action.event
  requireValid(validId(name) && object(context))
  const fields = Object.fromEntries(Object.entries(context).map(([key, value]) => {
    requireValid(!unsafeKeys.has(key))
    return [key, resolve(value, surface, edits)]
  }))
  if (pending) {
    requireValid(pending.reason === 'ask_user' && pending.surfaceId === surface.id)
    const payload = Object.keys(fields).length ? fields : formValues(surface, edits)
    return { kind: 'answer', interruptId: pending.interruptId, payload: Object.keys(payload).length ? payload : name }
  }
  return { kind: 'action', name, sourceComponentId: source.id, surfaceId: surface.id, context: fields }
}

export function formValues(surface: Surface, edits: Edits) {
  const fields: [string, unknown][] = []
  for (const node of surface.nodes.values()) {
    if (!['TextField', 'CheckBox', 'ChoicePicker', 'DateTimeInput', 'Slider'].includes(node.name)) continue
    const path = binding(node.props.value)
    const key = path && tokens(path).at(-1) || node.id
    requireValid(!unsafeKeys.has(key))
    const editKey = path ?? node.id
    fields.push([key, edits.has(editKey) ? edits.get(editKey) : resolve(node.props.value, surface) ?? ''])
  }
  return Object.fromEntries(fields)
}
