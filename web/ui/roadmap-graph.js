(function (root) {
  'use strict';
  if (!root) return;

  const document = root.document;
  const NS = 'http://www.w3.org/2000/svg';
  let nextGraph = 0;

  function svg(tag, attrs) {
    const element = document.createElementNS(NS, tag);
    for (const [key, value] of Object.entries(attrs)) element.setAttribute(key, value);
    return element;
  }

  function html(className, text, tag = 'div') {
    const element = document.createElement(tag);
    element.className = className;
    if (text !== undefined) element.textContent = text;
    return element;
  }

  function mount(container, { nodes, label, onOpen }) {
    const markerId = `roadmap-arrow-${++nextGraph}`;
    const graph = html('roadmap-graph');
    graph.setAttribute('role', 'group');
    graph.setAttribute('aria-label', label);
    graph.style.setProperty('--graph-columns', Math.max(1, ...nodes.map(node =>
      nodes.filter(other => other.tier === node.tier).length)));
    const canvas = svg('svg', { class: 'graph-connections', 'aria-hidden': 'true', focusable: 'false' });
    const defs = svg('defs', {});
    for (const [suffix, className] of [['', ''], ['-highlight', 'is-highlighted']]) {
      const marker = svg('marker', { id: markerId + suffix, markerWidth: 8, markerHeight: 8,
        refX: 7, refY: 4, orient: 'auto', markerUnits: 'userSpaceOnUse', viewBox: '0 0 8 8' });
      marker.append(svg('path', { class: `graph-arrow ${className}`, d: 'M0 0 L8 4 L0 8 Z' }));
      defs.append(marker);
    }
    canvas.append(defs);
    graph.append(canvas);
    const elements = new Map();
    const tierMap = new Map();
    let hovered = null;
    let focused = null;
    const edges = [];

    function highlight() {
      const id = hovered ?? focused;
      graph.classList.toggle('is-inspecting', id !== null);
      for (const { from, to, path } of edges) {
        const linked = from === id || to === id;
        path.classList.toggle('is-highlighted', linked);
        path.setAttribute('marker-end', `url(#${markerId}${linked ? '-highlight' : ''})`);
      }
    }

    for (const tier of [...new Set(nodes.map(node => node.tier))].sort((a, b) => a - b)) {
      const row = html('graph-tier');
      tierMap.set(tier, row);
      graph.append(row);
    }
    const byId = new Map(nodes.map(node => [node.id, node]));
    for (const node of nodes) {
      const card = document.createElement('button');
      card.type = 'button';
      card.className = `graph-node is-${node.status}`;
      const locked = node.status === 'coming-soon';
      if (locked) card.setAttribute('aria-disabled', 'true');
      else card.addEventListener('click', () => onOpen(node.id));
      const dot = html('graph-dot', undefined, 'span');
      dot.setAttribute('aria-hidden', 'true');
      const title = document.createElement('strong');
      title.textContent = node.title;
      const heading = html('graph-node-heading', undefined, 'span');
      heading.append(dot, title);
      card.append(heading, html('graph-node-subtitle', node.subtitle, 'span'));
      const prerequisites = node.prerequisites.map(id => byId.get(id)?.title).filter(Boolean);
      if (prerequisites.length) card.append(html('sr-only', `Prerequisites: ${prerequisites.join(', ')}.`, 'span'));
      const percent = node.best ?? 0;
      const meter = html('graph-meter', undefined, 'span');
      meter.setAttribute('aria-hidden', 'true');
      const fill = html('graph-fill', undefined, 'span');
      fill.style.width = `${percent}%`;
      meter.append(fill);
      card.append(meter, html('graph-node-badge', node.best != null ? `Best ${percent}%` : locked ? 'Coming soon' : 'Ready to practice', 'span'));
      tierMap.get(node.tier).append(card);
      elements.set(node.id, card);
      card.addEventListener('pointerenter', () => { hovered = node.id; highlight(); });
      card.addEventListener('pointerleave', () => { hovered = null; highlight(); });
      card.addEventListener('focus', () => { focused = node.id; highlight(); });
      card.addEventListener('blur', () => { focused = null; highlight(); });
    }
    for (const node of nodes) {
      for (const from of node.prerequisites) {
        if (!elements.has(from)) continue;
        const path = svg('path', { class: 'graph-edge', 'marker-end': `url(#${markerId})` });
        canvas.append(path);
        edges.push({ from, to: node.id, path });
      }
    }
    container.append(graph);

    let frame = null;
    function schedule() {
      if (frame !== null) return;
      frame = root.requestAnimationFrame(() => {
        frame = null;
        const area = graph.getBoundingClientRect();
        const bounds = new Map([...elements].map(([id, card]) => [id, card.getBoundingClientRect()]));
        for (const { from, to, path } of edges) {
          const start = bounds.get(from);
          const end = bounds.get(to);
          const x1 = start.left + start.width / 2 - area.left;
          const y1 = start.bottom - area.top + 2;
          const x2 = end.left + end.width / 2 - area.left;
          const y2 = end.top - area.top - 3;
          const mid = (y1 + y2) / 2;
          path.setAttribute('d', `M${x1},${y1} C${x1},${mid} ${x2},${mid} ${x2},${y2}`);
        }
      });
    }
    const observer = typeof root.ResizeObserver === 'function' ? new root.ResizeObserver(schedule) : null;
    if (observer) {
      observer.observe(graph);
      for (const card of elements.values()) observer.observe(card);
    } else root.addEventListener('resize', schedule);
    schedule();
    return { destroy() {
      if (frame !== null) root.cancelAnimationFrame(frame);
      if (observer) observer.disconnect();
      else root.removeEventListener('resize', schedule);
      graph.remove();
    } };
  }

  root.RoadmapGraph = { mount };
})(typeof window !== 'undefined' ? window : null);
