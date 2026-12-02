// This script runs in the diagram's opaque-origin sandbox, with no network access
// after loading Mermaid. Only serialized graphics and measurements leave it.
const engine = window.mermaid
engine.initialize({
  startOnLoad: false,
  securityLevel: 'strict',
  suppressErrorRendering: true,
  htmlLabels: false,
  maxTextSize: 16000,
  maxEdges: 150,
  theme: 'base',
  themeVariables: {
    fontFamily: 'system-ui, sans-serif', fontSize: '14px',
    primaryColor: '#fcfbff', primaryTextColor: '#292436', primaryBorderColor: '#9486aa',
    lineColor: '#766986', secondaryColor: '#f5f1fa', tertiaryColor: '#f8f6fb',
    clusterBkg: '#f7f5fa', clusterBorder: '#c8c2d1',
  },
})
let revision = 0

async function render(request) {
  const { source, direction, id } = request
  try {
    if (!source.trim() || source.length > 16000) throw new Error('Enter a diagram of up to 16,000 characters.')
    if (/^\s*---|%%\s*\{/m.test(source)) throw new Error('Use diagram syntax without document-level configuration.')
    const flowHeader = /^(\s*(?:flowchart|graph)\s+)(?:TD|TB|BT|LR|RL)\b/m
    const input = direction === 'source' ? source : source.replace(flowHeader, (_, prefix) => prefix + (direction === 'horizontal' ? 'LR' : 'TD'))
    const { diagramType } = await engine.parse(input)
    const result = await engine.render('fieldwork-diagram', input, document.querySelector('main'))
    if (revision !== id) return
    const doc = new DOMParser().parseFromString(result.svg, 'image/svg+xml')
    const svg = doc.documentElement
    if (svg.localName !== 'svg') throw new Error('Could not read the diagram output.')
    // Strip navigation and active content from standalone downloads as well.
    for (const element of svg.querySelectorAll('script, iframe, object, embed')) element.remove()
    for (const element of [svg, ...svg.querySelectorAll('*')]) {
      for (const attribute of [...element.attributes]) {
        if (/^on/i.test(attribute.name) || (['href', 'src'].includes(attribute.localName) && !attribute.value.startsWith('#'))) {
          element.removeAttributeNode(attribute)
        }
      }
    }
    const [, , width, height] = svg.getAttribute('viewBox').trim().split(/[ ,]+/).map(Number)
    if (!(width > 0 && height > 0)) throw new Error('The diagram has no visible size.')
    svg.setAttribute('width', String(Math.ceil(width)))
    svg.setAttribute('height', String(Math.ceil(height)))
    svg.removeAttribute('style')
    parent.postMessage({ type: 'rendered', id, svg: new XMLSerializer().serializeToString(svg), width, height, diagramType,
      flow: flowHeader.test(source), nodes: svg.querySelectorAll('g.node').length, edges: svg.querySelectorAll('path.flowchart-link').length }, '*')
  } catch (error) {
    if (revision === id) parent.postMessage({ type: 'error', id, message: String(error.message || error).slice(0, 800) }, '*')
  }
}

let queue = Promise.resolve()
window.addEventListener('message', event => {
  if (event.source !== parent || event.data?.type !== 'render' || typeof event.data.source !== 'string') return
  revision = event.data.id
  const request = event.data
  queue = queue.then(() => revision === request.id ? render(request) : undefined)
})
parent.postMessage({ type: 'ready' }, '*')
