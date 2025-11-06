'use client';

import dynamic from 'next/dynamic';
import { FormEvent, useMemo, useState } from 'react';
import { nanoid } from 'nanoid';
import clsx from 'classnames';
import { INITIAL_LINKS, INITIAL_NODES } from '@/data/initialGraph';
import { ORCHESTRATOR, SWARM_AGENTS } from '@/data/swarm';
import {
  KnowledgeLink,
  KnowledgeNode,
  KnowledgeNodeKind,
  OrchestratorResponse,
} from '@/types';

type GraphDatum = KnowledgeNode & {
  x?: number;
  y?: number;
};

type GraphLink = KnowledgeLink & {
  source: string | GraphDatum;
  target: string | GraphDatum;
};

const ForceGraph2D = dynamic(() => import('react-force-graph-2d'), {
  ssr: false,
});

const KIND_LABELS: Record<KnowledgeNodeKind, string> = {
  character: 'Character',
  concept: 'Concept',
  dialogue: 'Dialogue',
  location: 'Location',
  artifact: 'Artifact',
  theme: 'Theme',
  myth: 'Myth',
  event: 'Event',
};

const KIND_COLORS: Record<KnowledgeNodeKind, string> = {
  character: '#f97316',
  concept: '#6366f1',
  dialogue: '#06b6d4',
  location: '#22c55e',
  artifact: '#d946ef',
  theme: '#facc15',
  myth: '#94a3b8',
  event: '#ef4444',
};

const KIND_ORDER: KnowledgeNodeKind[] = [
  'concept',
  'character',
  'theme',
  'dialogue',
  'location',
  'artifact',
  'event',
  'myth',
];

const relationshipPhrases = [
  'harmonizes with',
  'amplifies',
  'translates',
  'anchors',
  'distills',
  'illuminates',
  'reverberates through',
  'threads into',
  'cascades across',
  'maps toward',
];

const extractKeywords = (text: string) =>
  text
    .toLowerCase()
    .replace(/[^a-z0-9\s-]/g, ' ')
    .split(/\s+/)
    .filter(Boolean);

const shuffle = <T,>(items: T[]): T[] =>
  [...items].sort(() => Math.random() - 0.5);

export default function Home() {
  const [nodes, setNodes] = useState<KnowledgeNode[]>(INITIAL_NODES);
  const [links, setLinks] = useState<KnowledgeLink[]>(INITIAL_LINKS);
  const [selectedNodeId, setSelectedNodeId] = useState<string | null>('nexus');
  const [filterKinds, setFilterKinds] = useState<KnowledgeNodeKind[]>([]);
  const [query, setQuery] = useState('');
  const [response, setResponse] = useState<OrchestratorResponse | null>(null);

  const filteredNodes = useMemo(() => {
    if (!filterKinds.length) return nodes;
    return nodes.filter((node) => filterKinds.includes(node.kind));
  }, [nodes, filterKinds]);

  const filteredLinks = useMemo(() => {
    if (!filterKinds.length) return links;
    const allowedIds = new Set(filteredNodes.map((node) => node.id));
    return links.filter(
      (link) => allowedIds.has(link.source) && allowedIds.has(link.target)
    );
  }, [filteredNodes, links, filterKinds]);

  const metrics = useMemo(() => {
    const totalNodes = nodes.length;
    const totalLinks = links.length;
    const averageResonance =
      nodes.reduce((acc, node) => acc + node.resonance, 0) /
      (nodes.length || 1);
    const averageSignificance =
      links.reduce((acc, link) => acc + link.significance, 0) /
      (links.length || 1);
    const motifs = new Set(nodes.flatMap((node) => node.motifs));
    return {
      totalNodes,
      totalLinks,
      averageResonance,
      averageSignificance,
      motifs: motifs.size,
    };
  }, [nodes, links]);

  const handleAddNode = (payload: {
    name: string;
    kind: KnowledgeNodeKind;
    summary: string;
    motifs: string[];
  }) => {
    const id = `${payload.kind}-${nanoid(8)}`;
    const newNode: KnowledgeNode = {
      id,
      name: payload.name,
      kind: payload.kind,
      summary: payload.summary,
      motifs: payload.motifs,
      createdAt: new Date().toISOString(),
      resonance: 0.6 + Math.random() * 0.35,
    };
    setNodes((prev) => [...prev, newNode]);

    const anchorId = payload.kind === 'concept' ? 'theme-reclamation' : 'nexus';
    if (nodes.some((node) => node.id === anchorId)) {
      const bridge: KnowledgeLink = {
        id: `link-${anchorId}-${id}`,
        source: anchorId,
        target: id,
        relationship:
          relationshipPhrases[
            Math.floor(Math.random() * relationshipPhrases.length)
          ],
        significance: 0.55 + Math.random() * 0.35,
      };
      setLinks((prev) => [...prev, bridge]);
    }
    setSelectedNodeId(id);
  };

  const handleAddLink = (payload: {
    source: string;
    target: string;
    relationship: string;
    significance: number;
  }) => {
    const id = `link-${payload.source}-${payload.target}-${nanoid(4)}`;
    const newLink: KnowledgeLink = {
      id,
      ...payload,
    };
    setLinks((prev) => [...prev, newLink]);
  };

  const handleToggleKind = (kind: KnowledgeNodeKind) => {
    setFilterKinds((prev) =>
      prev.includes(kind)
        ? prev.filter((value) => value !== kind)
        : [...prev, kind]
    );
  };

  const orchestrate = (input: string) => {
    if (!input.trim()) return;

    const keywords = extractKeywords(input);
    const nodeRankings = nodes
      .map((node) => {
        const corpus = [
          node.name,
          node.summary,
          node.motifs.join(' '),
          node.kind,
        ]
          .join(' ')
          .toLowerCase();
        const score = keywords.reduce(
          (acc, keyword) =>
            corpus.includes(keyword) ? acc + 1 : acc + 0.05 * node.resonance,
          0
        );
        return { node, score };
      })
      .sort((a, b) => b.score - a.score);

    const highlightedNodes = nodeRankings
      .slice(0, Math.max(4, Math.ceil(keywords.length / 2)))
      .filter((entry) => entry.score > 0.1)
      .map((entry) => entry.node);

    const fieldHints = new Set<string>();
    highlightedNodes.forEach((node) => {
      fieldHints.add(node.kind);
      node.motifs.forEach((motif) => fieldHints.add(motif.toLowerCase()));
    });

    const hintList = fieldHints.size
      ? Array.from(fieldHints)
      : ['resonance', 'narrative', 'motif'];

    const agents = SWARM_AGENTS.filter((agent) =>
      hintList.some((hint) => {
        const normalizedHint = hint.toLowerCase();
        return (
          agent.focus.toLowerCase().includes(normalizedHint) ||
          agent.domain.toLowerCase().includes(normalizedHint) ||
          agent.method.toLowerCase().includes(normalizedHint)
        );
      })
    );

    const fallbackAgents = SWARM_AGENTS.filter(
      (agent) => !agents.includes(agent)
    );

    const selectedAgents = [
      ...shuffle(agents).slice(0, 8),
      ...shuffle(fallbackAgents).slice(0, 4),
    ];

    const summarySegments = highlightedNodes.map((node) => {
      const sampleAgents = selectedAgents
        .filter((agent) =>
          agent.focus.toLowerCase().includes(node.kind.substring(0, 4))
        )
        .slice(0, 2);
      const agentCodenames = sampleAgents
        .map((agent) => agent.codename)
        .join(' & ');
      return `${node.name} (${KIND_LABELS[node.kind]}) is amplified by ${agentCodenames || 'cross-field harmonizers'}, guiding the query toward ${node.motifs.slice(0, 2).join(', ') || 'novel motifs'}.`;
    });

    const nextSteps = [
      `Weave ${highlightedNodes
        .slice(0, 2)
        .map((node) => node.name)
        .join(' + ')} into a resonant vignette.`,
      `Invoke ${selectedAgents
        .slice(0, 3)
        .map((agent) => agent.codename)
        .join(', ')} for iterative refinement.`,
      `Extend the Living Archive with a new ${
        highlightedNodes[0]?.kind ?? 'concept'
      } exploring "${keywords.slice(0, 3).join(' ')}".`,
    ];

    const summary =
      summarySegments.join(' ') ||
      'The swarm is primed, awaiting the first harmonic intent.';

    const orchestratorResponse: OrchestratorResponse = {
      orchestrator: ORCHESTRATOR,
      selectedAgents,
      highlightedNodes,
      summary,
      nextSteps,
    };

    setResponse(orchestratorResponse);
  };

  const selectedNode =
    nodes.find((node) => node.id === selectedNodeId) ?? nodes[0] ?? null;

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-950 via-indigo-950 to-slate-900 text-slate-100">
      <div className="mx-auto flex max-w-7xl flex-col gap-6 px-6 pb-16 pt-12 lg:flex-row">
        <div className="flex-1 space-y-6">
          <header className="rounded-3xl border border-white/10 bg-white/5 p-6 shadow-xl shadow-indigo-500/20 backdrop-blur">
            <h1 className="text-3xl font-semibold tracking-tight text-white sm:text-4xl">
              Project: The Living Archive
            </h1>
            <p className="mt-3 max-w-2xl text-sm leading-6 text-slate-200/80">
              A decentralized creative consciousness lattice. Grow knowledge
              nodes, weave relationships, and orchestrate a swarm of specialized
              minds to co-create emergent narratives.
            </p>
            <dl className="mt-6 grid grid-cols-2 gap-4 text-xs sm:grid-cols-5">
              <Metric label="Nodes" value={metrics.totalNodes} />
              <Metric label="Relations" value={metrics.totalLinks} />
              <Metric
                label="Avg Resonance"
                value={metrics.averageResonance}
                format="percent"
              />
              <Metric
                label="Avg Significance"
                value={metrics.averageSignificance}
                format="percent"
              />
              <Metric label="Active Motifs" value={metrics.motifs} />
            </dl>
          </header>

          <section className="rounded-3xl border border-white/10 bg-white/5 p-6 backdrop-blur">
            <h2 className="text-lg font-semibold text-white">
              Knowledge Forge
            </h2>
            <p className="mt-2 text-sm text-slate-200/70">
              Seed new nodes and bind their relationships to expand the creative
              field.
            </p>
            <div className="mt-5 grid gap-6 lg:grid-cols-2">
              <NodeForm onCreate={handleAddNode} />
              <LinkForm
                nodes={nodes}
                onCreate={handleAddLink}
                relationshipPhrases={relationshipPhrases}
              />
            </div>
          </section>

          <section className="rounded-3xl border border-white/10 bg-white/5 p-6 backdrop-blur">
            <header className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="text-lg font-semibold text-white">
                  Knowledge Nodes
                </h2>
                <p className="text-sm text-slate-200/70">
                  Filter by archetype to focus the graph lattice.
                </p>
              </div>
              <div className="flex flex-wrap gap-2">
                {KIND_ORDER.map((kind) => (
                  <button
                    key={kind}
                    onClick={() => handleToggleKind(kind)}
                    className={clsx(
                      'rounded-full px-3 py-1 text-xs font-medium transition',
                      filterKinds.includes(kind)
                        ? 'bg-white text-slate-900'
                        : 'bg-white/10 text-white/80 hover:bg-white/15'
                    )}
                  >
                    {KIND_LABELS[kind]}
                  </button>
                ))}
              </div>
            </header>
            <div className="mt-5 grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
              {filteredNodes.map((node) => (
                <article
                  key={node.id}
                  className={clsx(
                    'cursor-pointer rounded-2xl border border-white/10 bg-slate-900/60 p-4 transition hover:border-indigo-400/60',
                    selectedNodeId === node.id && 'border-indigo-400/80'
                  )}
                  onClick={() => setSelectedNodeId(node.id)}
                >
                  <div className="flex items-center justify-between">
                    <span
                      className="text-xs font-semibold uppercase tracking-wide"
                      style={{ color: KIND_COLORS[node.kind] }}
                    >
                      {KIND_LABELS[node.kind]}
                    </span>
                    <span className="text-[10px] text-white/60">
                      {(node.resonance * 100).toFixed(0)}% resonance
                    </span>
                  </div>
                  <h3 className="mt-2 text-sm font-semibold text-white">
                    {node.name}
                  </h3>
                  <p className="mt-2 text-xs text-slate-200/70 line-clamp-3">
                    {node.summary}
                  </p>
                  <div className="mt-3 flex flex-wrap gap-1">
                    {node.motifs.slice(0, 4).map((motif) => (
                      <span
                        key={motif}
                        className="rounded-full bg-white/10 px-2 py-0.5 text-[10px] uppercase tracking-wide text-white/70"
                      >
                        {motif}
                      </span>
                    ))}
                  </div>
                </article>
              ))}
            </div>
          </section>

          <section className="rounded-3xl border border-white/10 bg-white/5 p-6 backdrop-blur">
            <header className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
              <div>
                <h2 className="text-lg font-semibold text-white">
                  Swarm Consciousness
                </h2>
                <p className="text-sm text-slate-200/70">
                  120 specialized LLM nodes tuned for emergent collaboration.
                </p>
              </div>
              <span className="rounded-full bg-white/10 px-3 py-1 text-xs font-medium text-white/70">
                {SWARM_AGENTS.length} Agents Active
              </span>
            </header>
            <div className="mt-5 grid max-h-80 gap-3 overflow-y-auto rounded-2xl border border-white/5 bg-slate-900/50 p-4 sm:grid-cols-2">
              {SWARM_AGENTS.map((agent) => (
                <div
                  key={agent.id}
                  className="rounded-xl border border-white/10 bg-white/5 p-4 text-xs text-white/80"
                >
                  <div className="flex items-center justify-between">
                    <h3 className="text-sm font-semibold text-white">
                      {agent.codename}
                    </h3>
                    <span className="font-mono text-[10px] text-emerald-300/80">
                      {agent.cryptoKey.slice(0, 10)}…
                    </span>
                  </div>
                  <p className="mt-2 text-white/70">{agent.focus}</p>
                  <p className="mt-2 text-[10px] uppercase tracking-wide text-indigo-300/70">
                    {agent.domain}
                  </p>
                  <p className="mt-2 text-[10px] text-slate-200/60">
                    Method: {agent.method}
                  </p>
                </div>
              ))}
            </div>
          </section>
        </div>

        <aside className="flex w-full max-w-3xl flex-1 flex-col gap-6">
          <section className="flex h-[420px] flex-1 flex-col rounded-3xl border border-white/10 bg-slate-900/60 p-4 backdrop-blur">
            <header className="flex items-center justify-between">
              <div>
                <h2 className="text-lg font-semibold text-white">
                  Distributed Cosmic Web
                </h2>
                <p className="text-xs text-slate-200/70">
                  Explore the bi-directional relationships between knowledge
                  nodes.
                </p>
              </div>
              <span className="rounded-full bg-white/10 px-3 py-1 text-xs font-medium text-white/70">
                ∫(Nᵢ ↔ Nⱼ) dσ
              </span>
            </header>
            <div className="mt-4 flex-1 overflow-hidden rounded-2xl border border-white/5 bg-slate-950/60">
              <ForceGraph2D
                graphData={{
                  nodes: filteredNodes,
                  links: filteredLinks as unknown as GraphLink[],
                }}
                nodeRelSize={6}
                linkDirectionalParticles={2}
                linkDirectionalParticleSpeed={(link) =>
                  (link as KnowledgeLink).significance * 0.002 + 0.0005
                }
                linkColor={() => 'rgba(148, 163, 184, 0.45)'}
                nodeCanvasObject={(node, ctx, globalScale) => {
                  const datum = node as GraphDatum;
                  const label = datum.name;
                  const fontSize = 10 / globalScale;
                  const color = KIND_COLORS[datum.kind] ?? '#94a3b8';
                  ctx.beginPath();
                  ctx.fillStyle =
                    selectedNodeId === datum.id
                      ? '#ffffff'
                      : color + 'cc'.slice(0, 4);
                  ctx.strokeStyle =
                    selectedNodeId === datum.id ? '#ffffffaa' : color + '88';
                  ctx.lineWidth = selectedNodeId === datum.id ? 2 : 1;
                  ctx.arc(datum.x!, datum.y!, 6, 0, 2 * Math.PI, false);
                  ctx.fill();
                  ctx.stroke();
                  ctx.font = `${fontSize}px var(--font-sans, sans-serif)`;
                  ctx.fillStyle = 'rgba(226, 232, 240, 0.9)';
                  ctx.fillText(label, datum.x! + 8, datum.y! + 3);
                }}
                onNodeClick={(node) => setSelectedNodeId((node as GraphDatum).id)}
                backgroundColor="rgba(2,6,23,0.8)"
              />
            </div>
            {selectedNode && (
              <div className="mt-4 rounded-2xl border border-white/10 bg-white/5 p-4 text-xs text-slate-200/80">
                <header className="flex items-center justify-between gap-3">
                  <div>
                    <span
                      className="text-[10px] uppercase tracking-wide"
                      style={{ color: KIND_COLORS[selectedNode.kind] }}
                    >
                      {KIND_LABELS[selectedNode.kind]}
                    </span>
                    <h3 className="mt-1 text-base font-semibold text-white">
                      {selectedNode.name}
                    </h3>
                  </div>
                  <span className="font-mono text-[10px] text-white/60">
                    {(selectedNode.resonance * 100).toFixed(1)}%
                  </span>
                </header>
                <p className="mt-2 text-sm text-white/75">
                  {selectedNode.summary}
                </p>
                <div className="mt-3 flex flex-wrap gap-2">
                  {selectedNode.motifs.map((motif) => (
                    <span
                      key={motif}
                      className="rounded-full bg-white/10 px-2 py-0.5 text-[10px] uppercase tracking-wide text-white/70"
                    >
                      {motif}
                    </span>
                  ))}
                </div>
              </div>
            )}
          </section>

          <section className="rounded-3xl border border-white/10 bg-white/5 p-6 backdrop-blur">
            <header className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
              <div>
                <h2 className="text-lg font-semibold text-white">
                  Atlas-Orchestrator Console
                </h2>
                <p className="text-sm text-slate-200/70">
                  Decompose intent, route tasks, and summon swarm synthesis.
                </p>
              </div>
              <span className="font-mono text-xs text-emerald-300/80">
                {ORCHESTRATOR.cryptoKey}
              </span>
            </header>
            <div className="mt-4 space-y-4">
              <textarea
                value={query}
                onChange={(event) => setQuery(event.target.value)}
                placeholder="Describe the creative impulse or query you want the swarm to explore…"
                className="min-h-[120px] w-full rounded-2xl border border-white/10 bg-slate-950/70 p-4 text-sm text-white placeholder:text-white/40 focus:border-indigo-500 focus:outline-none"
              />
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="text-xs text-white/70">
                  Swarm can auto-select up to 12 concurrent agents.
                </div>
                <button
                  onClick={() => {
                    orchestrate(query);
                    setQuery('');
                  }}
                  className="inline-flex items-center justify-center rounded-full bg-indigo-500 px-5 py-2 text-sm font-semibold text-white transition hover:bg-indigo-400"
                >
                  Invoke Swarm
                </button>
              </div>
            </div>
            {response && (
              <div className="mt-6 space-y-6">
                <div className="rounded-2xl border border-white/10 bg-slate-900/60 p-4 text-sm text-white/80">
                  <h3 className="text-sm font-semibold text-white">
                    Swarm Field Report
                  </h3>
                  <p className="mt-2 text-sm">{response.summary}</p>
                </div>
                <div>
                  <h4 className="text-xs uppercase tracking-wide text-white/60">
                    Highlighted Nodes
                  </h4>
                  <div className="mt-2 flex flex-wrap gap-2">
                    {response.highlightedNodes.map((node) => (
                      <span
                        key={node.id}
                        className="rounded-full bg-white/10 px-3 py-1 text-xs text-white/70"
                      >
                        {node.name}
                      </span>
                    ))}
                  </div>
                </div>
                <div>
                  <h4 className="text-xs uppercase tracking-wide text-white/60">
                    Activated Agents
                  </h4>
                  <div className="mt-2 grid gap-3 rounded-2xl border border-white/10 bg-slate-900/40 p-4 sm:grid-cols-2">
                    {response.selectedAgents.map((agent) => (
                      <div key={agent.id} className="space-y-1">
                        <div className="flex items-center justify-between">
                          <span className="text-sm font-semibold text-white">
                            {agent.codename}
                          </span>
                          <span className="font-mono text-[10px] text-emerald-300/80">
                            {agent.cryptoKey.slice(0, 12)}…
                          </span>
                        </div>
                        <p className="text-xs text-white/70">{agent.focus}</p>
                        <p className="text-[10px] uppercase tracking-wide text-indigo-300/70">
                          {agent.domain}
                        </p>
                        <p className="text-[10px] text-slate-200/60">
                          Method: {agent.method}
                        </p>
                      </div>
                    ))}
                  </div>
                </div>
                <div>
                  <h4 className="text-xs uppercase tracking-wide text-white/60">
                    Proposed Next Motions
                  </h4>
                  <ol className="mt-2 space-y-2 text-sm text-white/80">
                    {response.nextSteps.map((step, index) => (
                      <li key={index} className="flex gap-2">
                        <span className="mt-0.5 h-6 w-6 rounded-full bg-indigo-500/60 text-center text-xs font-semibold leading-6 text-white">
                          {index + 1}
                        </span>
                        <span>{step}</span>
                      </li>
                    ))}
                  </ol>
                </div>
              </div>
            )}
          </section>
        </aside>
      </div>
    </div>
  );
}

function Metric({
  label,
  value,
  format,
}: {
  label: string;
  value: number;
  format?: 'percent';
}) {
  const display =
    format === 'percent'
      ? `${Math.round(value * 100)}%`
      : new Intl.NumberFormat().format(value);
  return (
    <div className="rounded-2xl border border-white/10 bg-slate-900/50 p-3 text-center">
      <dt className="text-[10px] uppercase tracking-wide text-white/60">
        {label}
      </dt>
      <dd className="mt-1 text-lg font-semibold text-white">{display}</dd>
    </div>
  );
}

function NodeForm({
  onCreate,
}: {
  onCreate: (payload: {
    name: string;
    kind: KnowledgeNodeKind;
    summary: string;
    motifs: string[];
  }) => void;
}) {
  const [name, setName] = useState('');
  const [kind, setKind] = useState<KnowledgeNodeKind>('concept');
  const [summary, setSummary] = useState('');
  const [motifs, setMotifs] = useState('');

  return (
    <form
      onSubmit={(event) => {
        event.preventDefault();
        if (!name.trim() || !summary.trim()) return;
        onCreate({
          name: name.trim(),
          kind,
          summary: summary.trim(),
          motifs: motifs
            .split(',')
            .map((motif) => motif.trim())
            .filter(Boolean),
        });
        setName('');
        setSummary('');
        setMotifs('');
      }}
      className="flex flex-col gap-4 rounded-2xl border border-white/10 bg-slate-900/60 p-4"
    >
      <h3 className="text-sm font-semibold text-white">
        Seed Knowledge Node
      </h3>
      <div className="space-y-2">
        <label className="text-xs text-white/60">Name</label>
        <input
          value={name}
          onChange={(event) => setName(event.target.value)}
          className="w-full rounded-xl border border-white/10 bg-slate-950/60 px-3 py-2 text-sm text-white placeholder:text-white/40 focus:border-indigo-400 focus:outline-none"
          placeholder="Aurora Threshold"
        />
      </div>
      <div className="space-y-2">
        <label className="text-xs text-white/60">Archetype</label>
        <select
          value={kind}
          onChange={(event) =>
            setKind(event.target.value as KnowledgeNodeKind)
          }
          className="w-full rounded-xl border border-white/10 bg-slate-950/60 px-3 py-2 text-sm text-white focus:border-indigo-400 focus:outline-none"
        >
          {KIND_ORDER.map((option) => (
            <option key={option} value={option}>
              {KIND_LABELS[option]}
            </option>
          ))}
        </select>
      </div>
      <div className="space-y-2">
        <label className="text-xs text-white/60">Summary</label>
        <textarea
          value={summary}
          onChange={(event) => setSummary(event.target.value)}
          className="min-h-[100px] w-full rounded-xl border border-white/10 bg-slate-950/60 px-3 py-2 text-sm text-white placeholder:text-white/40 focus:border-indigo-400 focus:outline-none"
          placeholder="Describe the narrative function and energetic signature…"
        />
      </div>
      <div className="space-y-2">
        <label className="text-xs text-white/60">Motifs (comma separated)</label>
        <input
          value={motifs}
          onChange={(event) => setMotifs(event.target.value)}
          className="w-full rounded-xl border border-white/10 bg-slate-950/60 px-3 py-2 text-sm text-white placeholder:text-white/40 focus:border-indigo-400 focus:outline-none"
          placeholder="Luminous, Tidal, Echo"
        />
      </div>
      <button
        type="submit"
        className="mt-2 inline-flex items-center justify-center rounded-full bg-indigo-500 px-4 py-2 text-sm font-semibold text-white transition hover:bg-indigo-400"
      >
        Anchor Node
      </button>
    </form>
  );
}

function LinkForm({
  nodes,
  onCreate,
  relationshipPhrases,
}: {
  nodes: KnowledgeNode[];
  onCreate: (payload: {
    source: string;
    target: string;
    relationship: string;
    significance: number;
  }) => void;
  relationshipPhrases: string[];
}) {
  const [source, setSource] = useState<string>('');
  const [target, setTarget] = useState<string>('');
  const [relationship, setRelationship] = useState<string>(
    relationshipPhrases[0] ?? 'intertwines with'
  );
  const [significance, setSignificance] = useState<number>(0.7);

  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!source || !target || source === target) return;
    onCreate({
      source,
      target,
      relationship,
      significance,
    });
    setRelationship(
      relationshipPhrases[
        (relationshipPhrases.indexOf(relationship) + 1) %
          relationshipPhrases.length
      ]
    );
  };

  return (
    <form
      onSubmit={handleSubmit}
      className="flex flex-col gap-4 rounded-2xl border border-white/10 bg-slate-900/60 p-4"
    >
      <h3 className="text-sm font-semibold text-white">Forge Relationship</h3>
      <div className="space-y-2">
        <label className="text-xs text-white/60">Source Node</label>
        <select
          value={source}
          onChange={(event) => setSource(event.target.value)}
          className="w-full rounded-xl border border-white/10 bg-slate-950/60 px-3 py-2 text-sm text-white focus:border-indigo-400 focus:outline-none"
        >
          <option value="">Select source</option>
          {nodes.map((node) => (
            <option key={node.id} value={node.id}>
              {node.name}
            </option>
          ))}
        </select>
      </div>
      <div className="space-y-2">
        <label className="text-xs text-white/60">Target Node</label>
        <select
          value={target}
          onChange={(event) => setTarget(event.target.value)}
          className="w-full rounded-xl border border-white/10 bg-slate-950/60 px-3 py-2 text-sm text-white focus:border-indigo-400 focus:outline-none"
        >
          <option value="">Select target</option>
          {nodes
            .filter((node) => node.id !== source)
            .map((node) => (
            <option key={node.id} value={node.id}>
              {node.name}
            </option>
            ))}
        </select>
      </div>
      <div className="space-y-2">
        <label className="text-xs text-white/60">
          Relationship Description
        </label>
        <input
          value={relationship}
          onChange={(event) => setRelationship(event.target.value)}
          className="w-full rounded-xl border border-white/10 bg-slate-950/60 px-3 py-2 text-sm text-white placeholder:text-white/40 focus:border-indigo-400 focus:outline-none"
        />
      </div>
      <div className="space-y-2">
        <label className="text-xs text-white/60">
          Significance {Math.round(significance * 100)}%
        </label>
        <input
          type="range"
          min={0.1}
          max={1}
          step={0.01}
          value={significance}
          onChange={(event) => setSignificance(parseFloat(event.target.value))}
          className="w-full accent-indigo-400"
        />
      </div>
      <button
        type="submit"
        className="mt-2 inline-flex items-center justify-center rounded-full bg-emerald-500 px-4 py-2 text-sm font-semibold text-white transition hover:bg-emerald-400"
      >
        Link Nodes
      </button>
    </form>
  );
}
