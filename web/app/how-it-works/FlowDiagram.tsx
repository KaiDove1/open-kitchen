import { FLOW_EDGES, FLOW_NODES, type FlowNode } from "./content";
import styles from "./how.module.css";

const HALF_W = 60;

function nodeById(id: string): FlowNode {
  const node = FLOW_NODES.find((n) => n.id === id);
  if (!node) throw new Error(`unknown flow node ${id}`);
  return node;
}

function edgePath(fromId: string, toId: string): string {
  const a = nodeById(fromId);
  const b = nodeById(toId);
  if (a.x === b.x) return `M ${a.x} ${a.y + 30} L ${b.x} ${b.y - 30}`;
  const x1 = a.x + HALF_W;
  const x2 = b.x - HALF_W;
  const mid = (x1 + x2) / 2;
  return `M ${x1} ${a.y} C ${mid} ${a.y}, ${mid} ${b.y}, ${x2} ${b.y}`;
}

export default function FlowDiagram() {
  const drafter = nodeById("drafter");
  const checker = nodeById("checker");
  return (
    <div className={styles.flowScroll} role="group" aria-label="Mission flow diagram, scrolls sideways" tabIndex={0}>
      <svg
        className={styles.flow}
        viewBox="0 0 1160 500"
        role="img"
        aria-label="A mission flows from the manager to three scouts, then the analyst, pricer, forecaster, drafter and checker, and ends at the owner's approval gate. A draft with a paragraph problem goes back to the drafter."
        data-testid="how-flow"
      >
        {FLOW_EDGES.map((edge) => (
          <path key={`${edge.from}-${edge.to}`} d={edgePath(edge.from, edge.to)} className={styles.edge} />
        ))}
        <path
          d={`M ${checker.x - 20} ${checker.y - 30} C ${checker.x - 40} ${checker.y - 110}, ${drafter.x + 40} ${drafter.y - 110}, ${drafter.x + 20} ${drafter.y - 30}`}
          className={styles.retry}
        />
        <text x={checker.x + 60} y={checker.y - 100} className={styles.edgeNote} textAnchor="end">
          paragraph problem: back to the drafter (3 drafts at most)
        </text>
        <text x={checker.x + 14} y={checker.y + 98} className={styles.edgeNote}>
          passed
        </text>
        {FLOW_NODES.map((node, index) => (
          <g
            key={node.id}
            className={styles.node}
            style={{ animationDelay: `${index * 0.35}s` }}
            transform={`translate(${node.x - HALF_W} ${node.y - 30})`}
          >
            <rect
              width={HALF_W * 2}
              height={60}
              rx={node.gate ? 30 : 12}
              fill={node.colour}
              className={node.gate ? styles.gateBox : undefined}
            />
            <text x={HALF_W} y={node.sub ? 27 : 36} textAnchor="middle" className={styles.nodeLabel}>
              {node.label}
            </text>
            {node.sub ? (
              <text x={HALF_W} y={46} textAnchor="middle" className={styles.nodeSub}>
                {node.sub}
              </text>
            ) : null}
          </g>
        ))}
      </svg>
    </div>
  );
}
